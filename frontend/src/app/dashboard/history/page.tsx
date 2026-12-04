import { redirect } from "next/navigation";
import { getCandidates, getVoteHistory } from "@/lib/grpc-client";
import type { VoteHistoryEntry } from "@/lib/grpc-client";
import { getUserInfo } from "@/lib/auth";

export const dynamic = "force-dynamic";

const EXPLORER_TX = "https://amoy.polygonscan.com/tx/";

function maskCI(ci: string): string {
  if (ci.length <= 4) return "****";
  return ci.slice(0, 2) + "****" + ci.slice(-1);
}

function shortHash(hash: string): string {
  if (hash.length <= 16) return hash;
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`;
}

function formatTimestamp(ts: string): string {
  const seconds = Number(ts);
  if (!Number.isFinite(seconds) || seconds <= 0) return "—";
  return new Date(seconds * 1000).toLocaleString();
}

export default async function VoteHistoryPage() {
  const user = await getUserInfo();
  if (!user) redirect("/login");

  const canSeeAll = user.role === "admin" || user.role === "electoralJury";

  let entries: VoteHistoryEntry[] = [];
  let loadError: string | null = null;
  try {
    const history = await getVoteHistory();
    entries = history.entries ?? [];
  } catch (err) {
    loadError =
      err instanceof Error ? err.message : "No se pudo cargar el historial";
  }

  const nameById = new Map<string, string>();
  try {
    const { candidates } = await getCandidates(0);
    for (const candidate of candidates) {
      nameById.set(candidate.id, candidate.name);
    }
  } catch {
    // Si falla, mostramos el id del candidato.
  }

  const maskedSelf = maskCI(user.ci);
  const visible = (
    canSeeAll
      ? entries
      : entries.filter(
          (e) => e.citizen_ci_masked && e.citizen_ci_masked === maskedSelf
        )
  ).sort((a, b) => Number(b.vote_id) - Number(a.vote_id));

  return (
    <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded p-8">
      <h2 className="text-2xl font-medium mb-2">Historial de Votos</h2>
      <p className="text-zinc-600 dark:text-zinc-400 text-sm mb-6">
        Cada voto queda registrado on-chain en Polygon Amoy. El candidato se
        descifra solo en el backend autorizado; aquí puedes verificar la
        transacción en el explorador público.
      </p>

      {loadError ? (
        <div className="p-4 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded text-red-700 dark:text-red-300 text-sm">
          No se pudo cargar el historial: {loadError}
        </div>
      ) : entries.length === 0 ? (
        <p className="text-zinc-500">Aún no hay votos registrados on-chain.</p>
      ) : visible.length === 0 ? (
        <p className="text-zinc-500">
          No encontramos votos asociados a tu carnet de identidad.
        </p>
      ) : (
        <>
          <p className="text-sm text-zinc-500 mb-4">
            {visible.length.toLocaleString()}{" "}
            {visible.length === 1 ? "voto" : "votos"}
            {canSeeAll ? "" : " tuyos"} · ordenados del más reciente al más antiguo
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800">
                  <th className="py-3 px-4 font-medium text-zinc-500">Voto</th>
                  <th className="py-3 px-4 font-medium text-zinc-500">CI</th>
                  <th className="py-3 px-4 font-medium text-zinc-500">
                    Candidato
                  </th>
                  <th className="py-3 px-4 font-medium text-zinc-500">Fecha</th>
                  <th className="py-3 px-4 font-medium text-zinc-500">
                    Transacción
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((entry) => {
                  const candidateName =
                    nameById.get(entry.candidate_id) ||
                    (entry.candidate_id
                      ? `Candidato ${entry.candidate_id}`
                      : "—");

                  return (
                    <tr
                      key={entry.vote_id}
                      className="border-b border-zinc-100 dark:border-zinc-800/50 hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                    >
                      <td className="py-3 px-4 font-mono text-zinc-500">
                        #{entry.vote_id}
                      </td>
                      <td className="py-3 px-4 font-mono">
                        {entry.citizen_ci_masked || "—"}
                      </td>
                      <td className="py-3 px-4">{candidateName}</td>
                      <td className="py-3 px-4 text-zinc-500">
                        {formatTimestamp(entry.block_timestamp)}
                      </td>
                      <td className="py-3 px-4">
                        {entry.transaction_hash ? (
                          <a
                            href={`${EXPLORER_TX}${entry.transaction_hash}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={entry.transaction_hash}
                            className="font-mono text-brand dark:text-blue-400 hover:underline"
                          >
                            {shortHash(entry.transaction_hash)} ↗
                          </a>
                        ) : (
                          <span className="text-zinc-400">No indexada</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
