"use client";

import { useState } from "react";
import Link from "next/link";
import {
  createElection,
  setElectionActive,
  deleteElection,
  linkCandidate,
  unlinkCandidate,
  fetchElections,
  fetchElectionCandidates,
} from "./actions";

type Election = {
  id: number;
  name: string;
  start_time: string;
  end_time: string;
  is_active: boolean;
};

type CandidateListItem = {
  id: string;
  name: string;
  citizen_ci?: string | null;
  image_url?: string | null;
};
type ElectionCandidate = {
  id: string;
  name: string;
  party: string;
  citizen_ci?: string | null;
  image_url?: string | null;
};

function formatPeriod(p: Election) {
  return `${new Date(p.start_time).toLocaleString()} → ${new Date(p.end_time).toLocaleString()}`;
}

export default function ElectionAdmin({
  initialElections,
  initialCandidates,
}: {
  initialElections: Election[];
  initialCandidates: CandidateListItem[];
}) {
  const [elections, setElections] = useState<Election[]>(initialElections);
  const [candidatesPool] = useState<CandidateListItem[]>(initialCandidates);
  const [message, setMessage] = useState({ text: "", type: "" });

  const [newName, setNewName] = useState("");
  const [newStart, setNewStart] = useState("");
  const [newEnd, setNewEnd] = useState("");

  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [electionCandidates, setElectionCandidates] = useState<Record<number, ElectionCandidate[]>>(
    {}
  );
  const [linkCandidateId, setLinkCandidateId] = useState("");
  const [linkParty, setLinkParty] = useState("");

  const showMsg = (text: string, type: string) =>
    setMessage({ text, type: type === "error" ? "error" : "success" });

  const refreshElections = async () => {
    setElections(await fetchElections());
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createElection(newName, newStart, newEnd);
    showMsg(res.message, res.success ? "success" : "error");
    if (res.success) {
      setNewName("");
      setNewStart("");
      setNewEnd("");
      await refreshElections();
    }
  };

  const handleToggleActive = async (election: Election) => {
    const res = await setElectionActive(election.id, !election.is_active);
    showMsg(res.message, res.success ? "success" : "error");
    if (res.success) await refreshElections();
  };

  const handleDelete = async (election: Election) => {
    if (!confirm(`¿Eliminar la elección "${election.name || election.id}"?`)) return;
    const res = await deleteElection(election.id);
    showMsg(res.message, res.success ? "success" : "error");
    if (res.success) {
      setElections(elections.filter((e) => e.id !== election.id));
      if (expandedId === election.id) setExpandedId(null);
    }
  };

  const toggleExpand = async (electionId: number) => {
    if (expandedId === electionId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(electionId);
    const cands = await fetchElectionCandidates(electionId);
    setElectionCandidates((prev) => ({ ...prev, [electionId]: cands }));
  };

  const handleLink = async (electionId: number) => {
    if (!linkCandidateId) {
      showMsg("Selecciona un candidato de la lista", "error");
      return;
    }
    const res = await linkCandidate(electionId, linkCandidateId, linkParty);
    showMsg(res.message, res.success ? "success" : "error");
    if (res.success) {
      setLinkCandidateId("");
      setLinkParty("");
      const cands = await fetchElectionCandidates(electionId);
      setElectionCandidates((prev) => ({ ...prev, [electionId]: cands }));
    }
  };

  const handleUnlink = async (electionId: number, candidateId: string) => {
    const res = await unlinkCandidate(electionId, candidateId);
    showMsg(res.message, res.success ? "success" : "error");
    if (res.success) {
      const cands = await fetchElectionCandidates(electionId);
      setElectionCandidates((prev) => ({ ...prev, [electionId]: cands }));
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
        <h2 className="text-2xl font-medium mb-6">Crear Elección</h2>
        <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300">
              Nombre de la elección
            </label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              required
              className="w-full p-3 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent"
              placeholder="Ej: Elección Presidencial 2027"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300">
              Inicio
            </label>
            <input
              type="datetime-local"
              value={newStart}
              onChange={(e) => setNewStart(e.target.value)}
              required
              className="w-full p-3 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300">
              Fin
            </label>
            <input
              type="datetime-local"
              value={newEnd}
              onChange={(e) => setNewEnd(e.target.value)}
              required
              className="w-full p-3 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              className="px-6 py-3 bg-brand dark:bg-zinc-100 text-white dark:text-zinc-900 font-medium rounded hover:bg-brand-hover dark:hover:bg-zinc-200 transition-colors"
            >
              Crear Elección
            </button>
          </div>
        </form>
        <div className="mt-6 p-4 bg-zinc-50 dark:bg-zinc-800/50 rounded text-sm text-zinc-600 dark:text-zinc-400">
          Las elecciones se crean <b>inactivas</b>: actívalas cuando quieras abrir la votación.
          Pueden haber varias elecciones activas a la vez.
        </div>
      </section>

      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded p-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-medium">Elecciones Registradas</h2>
          <Link
            href="/dashboard/admin/candidates"
            className="text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
          >
            Gestionar candidatos →
          </Link>
        </div>

        {elections.length === 0 ? (
          <p className="text-zinc-500">No hay elecciones registradas.</p>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {elections.map((election) => (
              <li key={election.id} className="py-4">
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div>
                    <p className="font-medium">
                      {election.name || `Elección #${election.id}`}
                    </p>
                    <p className="text-sm text-zinc-500">{formatPeriod(election)}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={() => handleToggleActive(election)}
                      className={`px-3 py-1.5 rounded text-sm font-medium transition-colors border ${
                        election.is_active
                          ? "bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800"
                          : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                      }`}
                    >
                      {election.is_active ? "Activa · Desactivar" : "Inactiva · Activar"}
                    </button>
                    <button
                      onClick={() => toggleExpand(election.id)}
                      className="px-3 py-1.5 border border-zinc-300 dark:border-zinc-700 rounded text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
                    >
                      {expandedId === election.id ? "Ocultar candidatos" : "Asignar candidatos"}
                    </button>
                    <button
                      onClick={() => handleDelete(election)}
                      className="px-3 py-1.5 border border-red-300 dark:border-red-800 rounded text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>

                {expandedId === election.id && (
                  <div className="mt-4 p-4 bg-zinc-50 dark:bg-zinc-800/50 rounded space-y-4">
                    <div>
                      <h4 className="text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300">
                        Candidatos asignados
                      </h4>
                      {(electionCandidates[election.id] ?? []).length === 0 ? (
                        <p className="text-sm text-zinc-500">
                          Esta elección aún no tiene candidatos asignados.
                        </p>
                      ) : (
                        <ul className="divide-y divide-zinc-200 dark:divide-zinc-700">
                          {(electionCandidates[election.id] ?? []).map((c) => (
                            <li
                              key={c.id}
                              className="py-2 flex items-center justify-between gap-4"
                            >
                              <div className="flex items-center gap-3">
                                {c.image_url ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={c.image_url}
                                    alt={c.name}
                                    className="w-9 h-9 rounded-full object-cover border border-zinc-200 dark:border-zinc-700"
                                  />
                                ) : (
                                  <div className="w-9 h-9 rounded-full bg-zinc-200 dark:bg-zinc-700 flex items-center justify-center text-xs font-medium">
                                    {c.name.charAt(0)}
                                  </div>
                                )}
                                <div>
                                  <p className="text-sm font-medium">
                                    {c.name}
                                    {c.citizen_ci ? (
                                      <span className="ml-2 text-xs font-mono text-zinc-500">
                                        (CI: {c.citizen_ci})
                                      </span>
                                    ) : null}
                                  </p>
                                  <p className="text-xs text-zinc-500">{c.party || "Sin partido"}</p>
                                </div>
                              </div>
                              <button
                                onClick={() => handleUnlink(election.id, c.id)}
                                className="px-2.5 py-1 text-xs border border-red-300 dark:border-red-800 rounded text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                              >
                                Quitar
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 items-end">
                      <div>
                        <label className="block text-xs font-medium mb-1 text-zinc-500">
                          Candidato
                        </label>
                        <select
                          value={linkCandidateId}
                          onChange={(e) => setLinkCandidateId(e.target.value)}
                          className="w-full p-2 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent text-sm"
                        >
                          <option value="">Seleccionar...</option>
                          {candidatesPool.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                              {c.citizen_ci ? ` (CI: ${c.citizen_ci})` : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1 text-zinc-500">
                          Partido / Agrupación
                        </label>
                        <input
                          type="text"
                          value={linkParty}
                          onChange={(e) => setLinkParty(e.target.value)}
                          className="w-full p-2 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent text-sm"
                          placeholder="Ej: Unidad Nacional"
                        />
                      </div>
                      <button
                        onClick={() => handleLink(election.id)}
                        className="px-4 py-2 bg-brand dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium rounded hover:bg-brand-hover dark:hover:bg-zinc-200 transition-colors"
                      >
                        Asignar
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}