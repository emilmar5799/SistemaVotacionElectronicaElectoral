import { notFound } from "next/navigation";
import Link from "next/link";
import { getCandidates } from "@/lib/grpc-client";
import { getDb } from "@/lib/db";
import { getPeriodStatus } from "@/lib/election";
import type { ElectionPeriod } from "@/lib/election";
import VoteButton from "../../VoteButton";
import PeriodBanner from "../../PeriodBanner";

export const dynamic = "force-dynamic";

const PARTY_ACCENTS = [
  "bg-[#163e7a]",
  "bg-[#D52B1E]",
  "bg-[#007934]",
  "bg-[#d97706]",
  "bg-[#7c3aed]",
  "bg-[#0891b2]",
];

export default async function ElectionVotePage({
  params,
}: {
  params: Promise<{ electionId: string }>;
}) {
  const { electionId } = await params;
  const id = Number(electionId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const pool = getDb();
  const res = await pool.query(
    `SELECT id, name, start_time, end_time, is_active
     FROM elections WHERE id = $1`,
    [id]
  );
  if (res.rows.length === 0) notFound();

  const row = res.rows[0];
  const election: ElectionPeriod = {
    id: row.id,
    name: row.name,
    start_time:
      row.start_time instanceof Date ? row.start_time.toISOString() : String(row.start_time),
    end_time: row.end_time instanceof Date ? row.end_time.toISOString() : String(row.end_time),
    is_active: row.is_active,
  };

  const votingOpen = election.is_active && getPeriodStatus(election) === "open";
  const { candidates } = await getCandidates(election.id);
  const title = election.name || `Elección #${election.id}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-brand dark:hover:text-white transition-colors"
        >
          ← Volver a convocatorias electorales
        </Link>
        <span className="text-xs font-mono text-zinc-600 dark:text-zinc-400">
          Papeleta Electrónica · Proceso #{election.id}
        </span>
      </div>

      {/* Cabecera de Papeleta Electrónica */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-xs">
        <div className="h-1.5 w-full grid grid-cols-3">
          <div className="bg-[#D52B1E]" />
          <div className="bg-[#FCD116]" />
          <div className="bg-[#007934]" />
        </div>
        <div className="p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-brand dark:text-blue-400">
              Papeleta Digital · Sufragio Secreto en Blockchain
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-white mt-1">
              {title}
            </h2>
            <p className="text-zinc-600 dark:text-zinc-400 text-sm mt-1">
              Selecciona una única candidatura en la papeleta para emitir tu voto cifrado en
              blockchain.
            </p>
          </div>
          <div className="shrink-0 px-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-600 dark:text-zinc-300">
            <p className="font-semibold text-zinc-900 dark:text-white">Seguridad Activa</p>
            <p className="font-mono text-[11px] mt-0.5">AES-256-GCM · Polygon Amoy</p>
          </div>
        </div>
      </div>

      <PeriodBanner period={election} />

      {candidates.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-10 text-center text-zinc-500">
          Esta convocatoria aún no cuenta con candidaturas habilitadas en papeleta.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {candidates.map((candidate, index) => {
            const isBlank = /blanco/i.test(candidate.name);
            const bandColor = isBlank
              ? "bg-zinc-400 dark:bg-zinc-600"
              : PARTY_ACCENTS[index % PARTY_ACCENTS.length];

            return (
              <div
                key={candidate.id}
                className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xs hover:shadow-lg flex flex-col overflow-hidden transition-all"
              >
                {/* Franja superior estilo papeleta electoral */}
                <div className={`h-2.5 w-full ${bandColor}`} />

                <div className="p-6 flex-1 flex flex-col items-center text-center">
                  <div className="mb-4">
                    {candidate.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={candidate.image_url}
                        alt={candidate.name}
                        className="w-24 h-24 rounded-full object-cover border-4 border-zinc-100 dark:border-zinc-800 shadow-sm bg-zinc-100 dark:bg-zinc-800"
                      />
                    ) : (
                      <div className="w-24 h-24 bg-zinc-100 dark:bg-zinc-800 border-4 border-zinc-50 dark:border-zinc-700 rounded-full flex items-center justify-center text-3xl font-bold text-zinc-700 dark:text-zinc-200 shadow-inner">
                        {isBlank ? "∅" : candidate.name.charAt(0)}
                      </div>
                    )}
                  </div>

                  <span className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 mb-2">
                    {isBlank ? "Opción Legal" : candidate.party || "Agrupación Ciudadana"}
                  </span>

                  <h3 className="text-xl font-bold text-zinc-900 dark:text-white mb-2">
                    {candidate.name}
                  </h3>

                  <p className="text-zinc-500 dark:text-zinc-400 text-sm mb-6 flex-1 leading-relaxed">
                    {candidate.description ||
                      (isBlank
                        ? "Opción de voto en blanco."
                        : "Candidatura registrada en el padrón del sistema electoral.")}
                  </p>

                  <div className="w-full pt-4 border-t border-zinc-100 dark:border-zinc-800">
                    <VoteButton
                      electionId={election.id}
                      candidateId={candidate.id}
                      disabled={!votingOpen}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
