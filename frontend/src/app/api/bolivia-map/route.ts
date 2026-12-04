// geoBoundaries gbOpen BOL ADM1 (GeoBolivia), dominio público.
// Se transforma en el servidor y se cachea; el cliente solo recibe trazados SVG compactos.
const SOURCE = "https://www.geoboundaries.org/data/snapshots/1c423398df24ddf6e730b116567d2181c9782778d0459c3f3b76ca2f9f12b6bc/gbOpen/BOL/ADM1/geoBoundaries-BOL-ADM1_simplified.geojson";

type Point = [number, number];
type Feature = {
  properties: { shapeName: string };
  geometry: { type: "Polygon" | "MultiPolygon"; coordinates: Point[][] | Point[][][] };
};

function simplify(points: Point[], tolerance = 0.014): Point[] {
  if (points.length < 4) return points;
  const kept = new Set([0, points.length - 1]);
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [start, end] = stack.pop()!;
    const [ax, ay] = points[start], [bx, by] = points[end];
    let max = 0, index = -1;
    for (let i = start + 1; i < end; i++) {
      const [px, py] = points[i];
      const fraction = ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1);
      const t = Math.max(0, Math.min(1, fraction));
      const distance = (px - ax - t * (bx - ax)) ** 2 + (py - ay - t * (by - ay)) ** 2;
      if (distance > max) { max = distance; index = i; }
    }
    if (index !== -1 && max > tolerance * tolerance) {
      kept.add(index);
      stack.push([start, index], [index, end]);
    }
  }
  return [...kept].sort((a, b) => a - b).map(i => points[i]);
}

let cached: Promise<{ name: string; path: string }[]> | undefined;

async function getShapes() {
  const response = await fetch(SOURCE, { next: { revalidate: 604800 } });
  if (!response.ok) throw new Error("No se pudo obtener el mapa de Bolivia");
  const json = await response.json() as { features: Feature[] };
  if (json.features.length !== 9) throw new Error("Geometría departamental incompleta");
  const project = ([lon, lat]: Point) => `${((lon + 70.8) * 59).toFixed(1)},${((lat + 23.5) * -59 + 890).toFixed(1)}`;
  return json.features.map(feature => {
    const polygons = feature.geometry.type === "Polygon"
      ? [feature.geometry.coordinates as Point[][]]
      : feature.geometry.coordinates as Point[][][];
    const path = polygons.flatMap(polygon => polygon.map(ring => {
      const points = simplify(ring);
      return `M${points.map(project).join("L")}Z`;
    })).join("");
    return { name: feature.properties.shapeName, path };
  });
}

export async function GET() {
  try {
    cached ??= getShapes().catch(error => { cached = undefined; throw error; });
    return Response.json(await cached, { headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" } });
  } catch {
    return Response.json({ error: "Mapa temporalmente no disponible" }, { status: 503 });
  }
}
