"use client";

import { useEffect, useState } from "react";

export type DepartmentVotes = { department: string; candidates: { id: string; votes: number }[] };
type Shape = { name: string; path: string };
type Candidate = { candidate_id: string; candidate_name: string; party: string };
const COLORS = ["#2563eb", "#dc2626", "#16a34a", "#d97706", "#9333ea", "#0891b2", "#db2777", "#854d0e"];

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export default function DepartmentMap({ data, candidates, nationalTotal }: {
  data: DepartmentVotes[]; candidates: Candidate[]; nationalTotal: number;
}) {
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/bolivia-map").then(response => {
      if (!response.ok) throw new Error("Mapa no disponible");
      return response.json() as Promise<Shape[]>;
    }).then(setShapes).catch(() => setError(true));
  }, []);
  const byDepartment = new Map(data.map(row => [normalize(row.department), row]));
  const knownTotal = data.reduce((sum, row) => sum + row.candidates.reduce((n, c) => n + c.votes, 0), 0);
  const chosen = selected ? byDepartment.get(normalize(selected)) : undefined;
  const sorted = [...(chosen?.candidates ?? [])].sort((a, b) => b.votes - a.votes);
  const highest = sorted[0]?.votes ?? 0;
  const leaders = sorted.filter(row => row.votes === highest && highest > 0);
  const title = (id: string) => candidates.find(c => c.candidate_id === id)?.candidate_name || id;
  const color = (id: string) => COLORS[Math.max(0, candidates.findIndex(c => c.candidate_id === id)) % COLORS.length];
  const winner = (department: string) => {
    const votes = byDepartment.get(normalize(department))?.candidates ?? [];
    const max = Math.max(0, ...votes.map(row => row.votes));
    const first = votes.filter(row => row.votes === max && max > 0);
    return first.length === 1 ? color(first[0].id) : first.length ? "#a1a1aa" : "#e4e4e7";
  };

  return <div>
    <p className="text-sm text-zinc-500 mb-4">Selecciona un departamento para ver el candidato que lidera y sus totales. Se actualiza automáticamente cada 15 segundos.</p>
    <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(220px,0.8fr)] gap-6 items-start">
      <div>
        {error ? <p role="alert">No se pudo cargar la geometría del mapa.</p> : !shapes.length ? <p>Cargando mapa…</p> :
        <svg viewBox="0 0 800 900" role="img" aria-label="Mapa interactivo de los nueve departamentos de Bolivia" className="w-full max-h-[560px]">
          {shapes.map(shape => <path key={shape.name} d={shape.path} fill={winner(shape.name)} fillRule="evenodd"
            stroke={normalize(selected || "") === normalize(shape.name) ? "#18181b" : "#fff"}
            strokeWidth={normalize(selected || "") === normalize(shape.name) ? 4 : 2}
            className="cursor-pointer transition-colors hover:opacity-75 focus:outline-none focus:opacity-75"
            tabIndex={0} role="button" aria-label={`Ver resultados de ${shape.name}`}
            onClick={() => setSelected(shape.name)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected(shape.name); } }}>
            <title>{shape.name}</title>
          </path>)}
        </svg>}
        <div className="flex flex-wrap gap-2 mt-3">{(shapes.length ? shapes : data.map(row => ({ name: row.department, path: "" }))).map(shape =>
          <button type="button" key={shape.name} onClick={() => setSelected(shape.name)}
            className={`px-2 py-1 text-xs rounded border ${normalize(selected || "") === normalize(shape.name) ? "border-zinc-900 dark:border-white" : "border-zinc-300 dark:border-zinc-700"}`}>
            {shape.name}
          </button>)}</div>
      </div>
      <div className="border border-zinc-200 dark:border-zinc-800 rounded p-4 min-h-40">
        <h3 className="font-semibold text-lg">{selected || "Bolivia"}</h3>
        {!selected ? <p className="text-sm text-zinc-500 mt-3">Selecciona una región del mapa.</p> : !sorted.length ?
          <p className="text-sm text-zinc-500 mt-3">Sin votos nuevos atribuidos a este departamento.</p> : <>
          <p className="text-sm mt-2">{leaders.length > 1 ? "Empate: " : "Lidera: "}<strong>{leaders.map(row => title(row.id)).join(" / ")}</strong></p>
          <ul className="space-y-2 mt-4">{sorted.map(row => <li key={row.id} className="flex items-center gap-2 text-sm">
            <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: color(row.id) }} />
            <span>{title(row.id)}</span><b className="ml-auto">{row.votes.toLocaleString()}</b>
          </li>)}</ul>
        </>}
      </div>
    </div>
    <p className="text-xs text-zinc-500 mt-5">Votos con departamento fijado al emitir: {knownTotal.toLocaleString()} de {nationalTotal.toLocaleString()} nacionales.
      {nationalTotal > knownTotal && ` ${Math.max(0, nationalTotal - knownTotal).toLocaleString()} votos anteriores o sin ubicación atribuible se muestran solo en el total nacional.`}</p>
    <p className="text-xs text-zinc-400 mt-1">Límites departamentales: GeoBolivia / geoBoundaries (dominio público).</p>
  </div>;
}
