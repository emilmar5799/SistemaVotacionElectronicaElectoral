"use client";

import { useState } from "react";
import DepartmentMap from "./[electionId]/DepartmentMap";
import type { DepartmentVotes } from "./[electionId]/DepartmentMap";

type ElectionMap = {
  id: number;
  name: string;
  candidates: { candidate_id: string; candidate_name: string; party: string; vote_count: number }[];
  departments: DepartmentVotes[];
};

export default function ResultsOverviewMap({ elections }: { elections: ElectionMap[] }) {
  const [id, setId] = useState(elections[0]?.id);
  const election = elections.find(e => e.id === id) || elections[0];
  if (!election) return null;
  return <section className="border border-zinc-200 dark:border-zinc-800 rounded-lg p-6 mb-12">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
      <h2 className="text-xl font-semibold">Mapa departamental en vivo</h2>
      <label className="text-sm">Elección
        <select value={election.id} onChange={event => setId(Number(event.target.value))}
          className="ml-2 p-2 border border-zinc-300 dark:border-zinc-700 rounded bg-white dark:bg-zinc-900">
          {elections.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
    </div>
    <DepartmentMap data={election.departments} candidates={election.candidates}
      nationalTotal={election.candidates.reduce((sum, c) => sum + Number(c.vote_count), 0)} />
  </section>;
}
