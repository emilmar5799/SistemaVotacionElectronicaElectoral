"use client";

import { useState } from "react";
import { registerCandidate, deleteCandidate, fetchCandidates } from "./actions";
import type { Candidate } from "./actions";

export default function CandidatesAdmin({
  initialCandidates,
}: {
  initialCandidates: Candidate[];
}) {
  const [candidates, setCandidates] = useState<Candidate[]>(initialCandidates);
  const [message, setMessage] = useState({ text: "", type: "" });

  const [candName, setCandName] = useState("");
  const [candDesc, setCandDesc] = useState("");

  const showMsg = (text: string, type: string) =>
    setMessage({ text, type: type === "error" ? "error" : "success" });

  const refresh = async () => {
    setCandidates(await fetchCandidates());
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await registerCandidate(candName, candDesc);
    showMsg(res.message, res.success ? "success" : "error");
    if (res.success) {
      setCandName("");
      setCandDesc("");
      await refresh();
    }
  };

  const handleDelete = async (id: string) => {
    const res = await deleteCandidate(id);
    showMsg(res.message, res.success ? "success" : "error");
    if (res.success) {
      setCandidates(candidates.filter((c) => c.id !== id));
    }
  };

  return (
    <div className="space-y-8">
      {message.text && (
        <div
          className={`p-4 rounded border ${
            message.type === "error"
              ? "bg-red-50 text-red-700 border-red-200"
              : "bg-green-50 text-green-700 border-green-200"
          }`}
        >
          {message.text}
        </div>
      )}

      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded p-8">
        <h2 className="text-2xl font-medium mb-6">Registrar Candidato</h2>
        <form onSubmit={handleRegister} className="grid grid-cols-1 gap-4">
          <div>
            <label className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300">
              Nombre completo
            </label>
            <input
              type="text"
              value={candName}
              onChange={(e) => setCandName(e.target.value)}
              required
              className="w-full p-3 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent"
              placeholder="Ej: María García"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300">
              Descripción
            </label>
            <textarea
              value={candDesc}
              onChange={(e) => setCandDesc(e.target.value)}
              rows={3}
              className="w-full p-3 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent resize-y"
              placeholder="Propuesta / semblanza del candidato (opcional)"
            />
          </div>
          <div>
            <button
              type="submit"
              className="px-6 py-3 bg-brand dark:bg-zinc-100 text-white dark:text-zinc-900 font-medium rounded hover:bg-brand-hover dark:hover:bg-zinc-200 transition-colors"
            >
              Registrar Candidato
            </button>
          </div>
        </form>
      </section>

      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded p-8">
        <h2 className="text-2xl font-medium mb-2">Candidatos Registrados</h2>
        <p className="text-sm text-zinc-500 mb-6">
          El partido/agrupación se asigna por elección desde{" "}
          <span className="font-medium">Administración Electoral</span>.
        </p>
        {candidates.length === 0 ? (
          <p className="text-zinc-500">No hay candidatos registrados.</p>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {candidates.map((c) => (
              <li key={c.id} className="py-4 flex items-center justify-between gap-4">
                <div>
                  <p className="font-medium">{c.name}</p>
                  {c.description && (
                    <p className="text-sm text-zinc-400 mt-1">{c.description}</p>
                  )}
                </div>
                <button
                  onClick={() => handleDelete(c.id)}
                  className="px-3 py-1.5 border border-red-300 dark:border-red-800 rounded text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                >
                  Eliminar
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}