"use client";

import { useEffect, useState } from "react";

export type DepartmentVotes = {
  department: string;
  candidates: { id: string; votes: number }[];
};
type Shape = { name: string; path: string };
type Candidate = { candidate_id: string; candidate_name: string; party: string };

const COLORS = [
  "#163e7a",
  "#D52B1E",
  "#007934",
  "#d97706",
  "#7c3aed",
  "#0891b2",
  "#be185d",
  "#854d0e",
];

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export default function DepartmentMap({
  data,
  candidates,
  nationalTotal,
}: {
  data: DepartmentVotes[];
  candidates: Candidate[];
  nationalTotal: number;
}) {
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/bolivia-map")
      .then((response) => {
        if (!response.ok) throw new Error("Mapa no disponible");
        return response.json() as Promise<Shape[]>;
      })
      .then(setShapes)
      .catch(() => setError(true));
  }, []);

  const byDepartment = new Map(data.map((row) => [normalize(row.department), row]));
  const knownTotal = data.reduce(
    (sum, row) => sum + row.candidates.reduce((n, c) => n + c.votes, 0),
    0
  );
  const chosen = selected ? byDepartment.get(normalize(selected)) : undefined;
  const sorted = [...(chosen?.candidates ?? [])].sort((a, b) => b.votes - a.votes);
  const deptTotal = sorted.reduce((sum, r) => sum + r.votes, 0);
  const highest = sorted[0]?.votes ?? 0;
  const leaders = sorted.filter((row) => row.votes === highest && highest > 0);
  const title = (id: string) =>
    candidates.find((c) => c.candidate_id === id)?.candidate_name || id;
  const color = (id: string) =>
    COLORS[Math.max(0, candidates.findIndex((c) => c.candidate_id === id)) % COLORS.length];

  const winner = (department: string) => {
    const votes = byDepartment.get(normalize(department))?.candidates ?? [];
    const max = Math.max(0, ...votes.map((row) => row.votes));
    const first = votes.filter((row) => row.votes === max && max > 0);
    return first.length === 1 ? color(first[0].id) : first.length ? "#94a3b8" : "#dce4f0";
  };

  return (
    <div>
      <p className="text-sm text-zinc-500 mb-5">
        Haz clic sobre cualquiera de los nueve departamentos para inspeccionar el conteo regional y
        la candidatura que lidera.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-zinc-50/80 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-4 sm:p-6">
          {error ? (
            <p role="alert" className="text-sm text-red-600 p-6 text-center">
              No se pudo cargar la cartografía departamental.
            </p>
          ) : !shapes.length ? (
            <p className="text-sm text-zinc-500 p-10 text-center">Cargando cartografía de Bolivia…</p>
          ) : (
            <svg
              viewBox="0 0 800 900"
              role="img"
              aria-label="Mapa interactivo de los nueve departamentos de Bolivia"
              className="w-full max-h-[500px] drop-shadow-sm"
            >
              {shapes.map((shape) => {
                const isSelected = normalize(selected || "") === normalize(shape.name);
                return (
                  <path
                    key={shape.name}
                    d={shape.path}
                    fill={winner(shape.name)}
                    fillRule="evenodd"
                    stroke={isSelected ? "#0f172a" : "#ffffff"}
                    strokeWidth={isSelected ? 5 : 2.2}
                    className="cursor-pointer transition-all hover:opacity-80 focus:outline-none"
                    tabIndex={0}
                    role="button"
                    aria-label={`Ver resultados de ${shape.name}`}
                    onClick={() => setSelected(shape.name)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelected(shape.name);
                      }
                    }}
                  >
                    <title>{shape.name}</title>
                  </path>
                );
              })}
            </svg>
          )}

          <div className="flex flex-wrap gap-1.5 mt-4 justify-center">
            {(shapes.length
              ? shapes
              : data.map((row) => ({ name: row.department, path: "" }))
            ).map((shape) => {
              const active = normalize(selected || "") === normalize(shape.name);
              return (
                <button
                  type="button"
                  key={shape.name}
                  onClick={() => setSelected(shape.name)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? "bg-brand text-white border-brand"
                      : "bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  }`}
                >
                  {shape.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Ficha Departamental */}
        <div className="lg:col-span-5 space-y-4">
          <div className="border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/40 rounded-2xl p-6">
            <span className="text-[11px] font-bold uppercase tracking-widest text-brand dark:text-blue-400">
              Circunscripción Departamental
            </span>
            <h3 className="font-extrabold text-2xl text-zinc-900 dark:text-white mt-0.5">
              {selected || "Resumen Territorial"}
            </h3>

            {!selected ? (
              <p className="text-sm text-zinc-500 mt-3 leading-relaxed">
                Selecciona un departamento en el mapa o en los botones inferiores para consultar su
                acta agregada en vivo.
              </p>
            ) : !sorted.length ? (
              <p className="text-sm text-zinc-500 mt-3">
                Aún no se registran votos atribuidos a <strong>{selected}</strong> en esta elección.
              </p>
            ) : (
              <>
                <div className="mt-4 p-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm">
                  <span className="text-xs text-zinc-500 block">
                    {leaders.length > 1 ? "Empate técnico en primer lugar" : "Candidatura líder"}
                  </span>
                  <strong className="text-base font-bold text-zinc-900 dark:text-white">
                    {leaders.map((row) => title(row.id)).join(" / ")}
                  </strong>
                </div>

                <ul className="space-y-2.5 mt-4">
                  {sorted.map((row) => {
                    const pct = deptTotal > 0 ? Math.round((row.votes / deptTotal) * 100) : 0;
                    return (
                      <li
                        key={row.id}
                        className="p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800"
                      >
                        <div className="flex items-center gap-2.5 text-sm">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: color(row.id) }}
                          />
                          <span className="font-semibold truncate">{title(row.id)}</span>
                          <span className="ml-auto font-mono font-bold">
                            {row.votes.toLocaleString()}{" "}
                            <span className="text-xs font-normal text-zinc-500">({pct}%)</span>
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>

          {/* Leyenda de candidaturas */}
          {candidates.length > 0 && (
            <div className="border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2.5">
                Leyenda cromática de candidaturas
              </p>
              <div className="flex flex-wrap gap-2">
                {candidates.map((c) => (
                  <span
                    key={c.candidate_id}
                    className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: color(c.candidate_id) }}
                    />
                    {c.candidate_name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <p className="text-xs text-zinc-500 mt-5">
        Votos con circunscripción departamental fijada al sufragar:{" "}
        <strong className="font-mono">{knownTotal.toLocaleString()}</strong> de{" "}
        <strong className="font-mono">{nationalTotal.toLocaleString()}</strong> nacionales.
        {nationalTotal > knownTotal &&
          ` (${Math.max(0, nationalTotal - knownTotal).toLocaleString()} votos previos sin departamento atribuido figuran únicamente en el cómputo nacional).`}
      </p>
      <p className="text-xs text-zinc-500 mt-1">
        Fuente cartográfica: Límites departamentales de dominio público GeoBolivia / geoBoundaries.
      </p>
    </div>
  );
}
