"use client";

import { useState } from "react";
import DepartmentMap from "./[electionId]/DepartmentMap";
import type { DepartmentVotes } from "./[electionId]/DepartmentMap";

type ElectionMap = {
  id: number;
  name: string;
  candidates: {
    candidate_id: string;
    candidate_name: string;
    party: string;
    vote_count: number;
  }[];
  departments: DepartmentVotes[];
};

export default function ResultsOverviewMap({ elections }: { elections: ElectionMap[] }) {
  const [id, setId] = useState(elections[0]?.id);
  const election = elections.find((e) => e.id === id) || elections[0];
  if (!election) return null;

  return (
    <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xs p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-6 border-b border-zinc-100 dark:border-zinc-800">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-brand dark:text-blue-400">
            Cartografía Electoral · GeoBolivia
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
            Mapa Departamental de Resultados en Vivo
          </h2>
        </div>

        <label className="flex items-center gap-2.5 text-sm font-semibold text-zinc-700 dark:text-zinc-200">
          <span>Convocatoria:</span>
          <select
            value={election.id}
            onChange={(event) => setId(Number(event.target.value))}
            className="px-3.5 py-2 border border-zinc-300 dark:border-zinc-700 rounded-xl bg-zinc-50 dark:bg-zinc-800 text-sm font-medium"
          >
            {elections.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <DepartmentMap
        data={election.departments}
        candidates={election.candidates}
        nationalTotal={election.candidates.reduce((sum, c) => sum + Number(c.vote_count), 0)}
      />
    </section>
  );
}
