import { randomBytes } from "node:crypto";
import ExcelJS from "exceljs";
import type { Pool } from "pg";

export type ImportSummary = {
  inserted: number;
  updated: number;
  errors: string[];
  credentials: { ci: string; password: string }[];
};

type Entry = {
  ci: string; name: string; department: string; province: string;
  municipality: string; locality: string; precinct: string;
};

function key(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function parseEntry(value: unknown): Entry {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Fila no válida");
  const fields = Object.fromEntries(Object.entries(value).map(([k, v]) => [key(k), String(v ?? "").trim()]));
  const entry = {
    ci: fields.ci || "",
    name: fields.nombre || fields.full_name || "",
    department: fields.departamento || "",
    province: fields.provincia || "",
    municipality: fields.municipio || "",
    locality: fields.localidad || "",
    precinct: fields.recinto || fields.recinto_electoral || "",
  };
  if (!/^[a-zA-Z0-9-]{3,20}$/.test(entry.ci) || !entry.name || !entry.department ||
      !entry.municipality || !entry.locality || !entry.precinct || entry.name.length > 100 ||
      entry.locality.length > 120 || entry.precinct.length > 150) {
    throw new Error("CI, nombre, departamento, municipio, localidad y recinto son obligatorios y deben tener un tamaño válido");
  }
  return entry;
}

export async function parsePadron(file: File): Promise<unknown[]> {
  if (file.size > 5 * 1024 * 1024 || file.size === 0) throw new Error("Archivo vacío o mayor a 5 MB");
  const buffer = Buffer.from(await file.arrayBuffer());
  let data: unknown;
  if (file.name.toLowerCase().endsWith(".json")) {
    data = JSON.parse(buffer.toString("utf8"));
  } else if (file.name.toLowerCase().endsWith(".xlsx")) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as never);
    const sheet = workbook.worksheets[0];
    if (!sheet) throw new Error("El Excel no tiene hojas");
    const headers = (sheet.getRow(1).values as ExcelJS.CellValue[]).slice(1).map(v => String(v ?? ""));
    const rows: Record<string, unknown>[] = [];
    sheet.eachRow((row, number) => {
      if (number === 1) return;
      const record: Record<string, unknown> = {};
      headers.forEach((header, i) => { record[header] = row.getCell(i + 1).text; });
      rows.push(record);
    });
    data = rows;
  } else {
    throw new Error("Usa un archivo .json o .xlsx");
  }
  const rows = Array.isArray(data) ? data : (data && typeof data === "object" && "electores" in data ? data.electores : null);
  if (!Array.isArray(rows) || !rows.length || rows.length > 5000) throw new Error("El archivo debe contener entre 1 y 5000 electores");
  return rows;
}

export async function importPadron(pool: Pool, rows: unknown[]): Promise<ImportSummary> {
  const summary: ImportSummary = { inserted: 0, updated: 0, errors: [], credentials: [] };
  const municipalityRows = await pool.query<{ id: number; name: string; department: string; province: string }>(
    `SELECT m.id, m.name, d.name AS department, p.name AS province FROM municipalities m
     JOIN provinces p ON p.id = m.province_id JOIN departments d ON d.id = p.department_id`
  );
  const entries: { entry: Entry; municipalityId: number; line: number }[] = [];
  const seen = new Set<string>();
  rows.forEach((raw, index) => {
    const line = index + 2;
    try {
      const entry = parseEntry(raw);
      if (seen.has(entry.ci)) throw new Error("CI duplicado en el archivo");
      seen.add(entry.ci);
      const matches = municipalityRows.rows.filter(m => key(m.name) === key(entry.municipality) &&
        key(m.department) === key(entry.department) && (!entry.province || key(m.province) === key(entry.province)));
      if (matches.length !== 1) throw new Error(matches.length ? "Municipio ambiguo; indica provincia" : "Municipio o departamento inexistente");
      entries.push({ entry, municipalityId: matches[0].id, line });
    } catch (error) {
      summary.errors.push(`Fila ${line}: ${error instanceof Error ? error.message : "Dato inválido"}`);
    }
  });
  if (!entries.length) return summary;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const voterRole = await client.query<{ id: number }>("SELECT id FROM role WHERE name = 'voter'");
    if (!voterRole.rows.length) throw new Error("No existe el rol voter en la base de datos");
    const known = await client.query<{ ci: string }>("SELECT ci FROM mock_citizens WHERE ci = ANY($1::text[])", [entries.map(e => e.entry.ci)]);
    const existing = new Set(known.rows.map(row => row.ci));
    const localities = new Map<string, number>();
    const precincts = new Map<string, number>();
    const users: { ci: string; name: string; municipality_id: number; precinct_id: number; password: string }[] = [];

    for (const { entry, municipalityId, line } of entries) {
      try {
        const localKey = `${municipalityId}:${key(entry.locality)}`;
        let localityId = localities.get(localKey);
        if (!localityId) {
          const found = await client.query<{ id: number }>(
            `INSERT INTO localities (municipality_id, name) VALUES ($1, $2)
             ON CONFLICT (municipality_id, name) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
            [municipalityId, entry.locality]);
          localityId = found.rows[0].id;
          localities.set(localKey, localityId);
        }
        const precinctKey = `${localityId}:${key(entry.precinct)}`;
        let precinctId = precincts.get(precinctKey);
        if (!precinctId) {
          const found = await client.query<{ id: number }>(
            `INSERT INTO electoral_precincts (locality_id, name) VALUES ($1, $2)
             ON CONFLICT (locality_id, name) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
            [localityId, entry.precinct]);
          precinctId = found.rows[0].id;
          precincts.set(precinctKey, precinctId);
        }
        const password = randomBytes(15).toString("base64url");
        users.push({ ci: entry.ci, name: entry.name, municipality_id: municipalityId, precinct_id: precinctId, password });
        if (!existing.has(entry.ci)) summary.credentials.push({ ci: entry.ci, password });
      } catch (error) {
        // Un conflicto de BD invalida la transacción completa; informar la fila para corregir el archivo.
        throw new Error(`Fila ${line}: ${error instanceof Error ? error.message : "Error de base de datos"}`);
      }
    }

    await client.query(
      `INSERT INTO mock_citizens (ci, full_name, municipality_id, precinct_id, password_hash, role_id)
       SELECT x.ci, x.name, x.municipality_id, x.precinct_id, x.password, $2
       FROM jsonb_to_recordset($1::jsonb) AS x(ci text, name text, municipality_id int, precinct_id int, password text)
       ON CONFLICT (ci) DO UPDATE SET full_name = EXCLUDED.full_name,
          municipality_id = EXCLUDED.municipality_id, precinct_id = EXCLUDED.precinct_id`,
      [JSON.stringify(users), voterRole.rows[0].id]);
    await client.query("COMMIT");
    summary.inserted = summary.credentials.length;
    summary.updated = users.length - summary.inserted;
    return summary;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
