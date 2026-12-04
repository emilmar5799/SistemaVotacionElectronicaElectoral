"use client";

import { useState, useEffect, useCallback } from "react";
import { searchVoters } from "./actions";
import type { VoterRow } from "./actions";

type Status = { text: string; type: string };

export default function JuryLookup({ electionId }: { electionId: number }) {
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<VoterRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<Status>({ text: "", type: "" });

  const showMsg = (text: string, type: string) => setStatus({ text, type });

  const runSearch = useCallback(
    async (q: string) => {
      setLoading(true);
      setStatus({ text: "", type: "" });
      try {
        const results = await searchVoters(electionId, q);
        setRows(results);
        if (results.length === 0) {
          showMsg("Sin resultados. Verifica el CI o el nombre.", "error");
        }
      } catch (error) {
        console.error(error);
        showMsg("Error al buscar electores", "error");
      } finally {
        setLoading(false);
      }
    },
    [electionId]
  );

  useEffect(() => {
    const timer = setTimeout(() => runSearch(""), 0);
    return () => clearTimeout(timer);
  }, [runSearch]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(query);
  };

  const votedCount = rows.filter((r) => r.has_voted).length;

  return (
    <div>
      <form onSubmit={handleSearch} className="mb-6 flex gap-4">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por CI o nombre del elector..."
          className="flex-1 p-3 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent"
        />
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-3 bg-brand dark:bg-zinc-100 text-white dark:text-zinc-900 font-medium rounded hover:bg-brand-hover dark:hover:bg-zinc-200 disabled:opacity-50 transition-colors"
        >
          {loading ? "Buscando..." : "Buscar"}
        </button>
      </form>

      {status.text && (
        <div
          className={`p-4 mb-6 rounded border ${
            status.type === "error"
              ? "bg-red-50 text-red-700 border-red-200"
              : "bg-green-50 text-green-700 border-green-200"
          }`}
        >
          {status.text}
        </div>
      )}

      <div className="mb-4 flex items-center gap-6 text-sm">
        <span className="text-zinc-500">
          Electores encontrados: <b>{rows.length}</b>
        </span>
        <span className="text-zinc-500">
          Ya votaron:{" "}
          <b className={votedCount > 0 ? "text-green-600 dark:text-green-400" : ""}>{votedCount}</b>
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-200 dark:border-zinc-800">
              <th className="py-3 px-4 font-medium text-zinc-500">CI</th>
              <th className="py-3 px-4 font-medium text-zinc-500">Nombre</th>
              <th className="py-3 px-4 font-medium text-zinc-500">Ubicación</th>
              <th className="py-3 px-4 font-medium text-zinc-500">Estado</th>
              <th className="py-3 px-4 font-medium text-zinc-500">Votó el</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.ci}
                className="border-b border-zinc-100 dark:border-zinc-800/50 hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
              >
                <td className="py-3 px-4">{r.ci}</td>
                <td className="py-3 px-4 font-medium">{r.full_name}</td>
                <td className="py-3 px-4 text-zinc-500">
                  {r.precinct ? `${r.precinct} · ` : ""}
                  {r.locality ? `${r.locality} · ` : ""}
                  {r.municipality || "-"}
                  {r.province ? `, ${r.province}` : ""}
                  {r.department ? ` · ${r.department}` : ""}
                  {r.country ? ` · ${r.country}` : ""}
                </td>
                <td className="py-3 px-4">
                  {r.has_voted ? (
                    <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800">
                      Ya votó
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                      No votó
                    </span>
                  )}
                </td>
                <td className="py-3 px-4 text-zinc-500">
                  {r.voted_at ? new Date(r.voted_at).toLocaleString() : "-"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
