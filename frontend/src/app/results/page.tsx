import Link from "next/link";
import { getResults } from "@/lib/grpc-client";
import { getUserInfo } from "@/lib/auth";
import { getDb } from "@/lib/db";
import OepLogo from "@/components/OepLogo";
import type { DepartmentVotes } from "./[electionId]/DepartmentMap";
import LiveRefresh from "./[electionId]/LiveRefresh";
import ResultsOverviewMap from "./ResultsOverviewMap";

export const dynamic = "force-dynamic";

const BAR_COLORS = [
  "#163e7a",
  "#D52B1E",
  "#007934",
  "#d97706",
  "#7c3aed",
  "#0891b2",
  "#be185d",
];

export default async function Results() {
  const [data, user] = await Promise.all([getResults(), getUserInfo()]);
  const ids = data.elections.map((e) => e.election.id);
  const geography = ids.length
    ? (
        await getDb().query<{
          election_id: number;
          department: string;
          candidate_id: string;
          votes: number;
        }>(
          `SELECT vg.election_id, d.name AS department, vg.candidate_id, count(*)::int AS votes
           FROM vote_geography vg JOIN departments d ON d.id = vg.department_id
           WHERE vg.election_id = ANY($1::integer[]) AND vg.contract_address = $2
           GROUP BY vg.election_id, d.id, d.name, vg.candidate_id`,
          [ids, process.env.CONTRACT_ADDRESS?.toLowerCase() || ""]
        )
      ).rows
    : [];
  const homeHref = user ? "/dashboard" : "/";
  const maps = data.elections.map(({ election, results }) => {
    const grouped = new Map<string, DepartmentVotes>();
    for (const row of geography.filter((g) => g.election_id === election.id)) {
      if (!grouped.has(row.department)) {
        grouped.set(row.department, { department: row.department, candidates: [] });
      }
      grouped.get(row.department)!.candidates.push({ id: row.candidate_id, votes: row.votes });
    }
    return {
      id: election.id,
      name: election.name || `Elección #${election.id}`,
      candidates: results,
      departments: [...grouped.values()],
    };
  });

  return (
    <main className="flex-1 flex flex-col">
      <LiveRefresh />

      {/* Cabecera de Resultados en Vivo */}
      <header className="sticky top-0 z-30 bg-[#0d1f3c] dark:bg-zinc-900/95 backdrop-blur border-b border-slate-800 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <Link href={homeHref}>
            <OepLogo compact lightText />
          </Link>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Transmisión en Vivo · 15s
            </span>
            <Link
              href={homeHref}
              className="px-4 py-2 rounded-xl border border-white/25 text-slate-100 text-xs sm:text-sm font-semibold hover:bg-white/10 transition-colors"
            >
              {user ? "← Panel Electoral" : "← Inicio del Portal"}
            </Link>
          </div>
        </div>
      </header>

      {/* Franja Hero del Panel de Escrutinio */}
      <section className="bg-andean-grid border-b border-zinc-300 dark:border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <span className="text-xs font-bold uppercase tracking-widest text-[#D52B1E] dark:text-red-400">
            Monitoreo Criptográfico de Resultados
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white mt-1">
            Resultados Electorales en Tiempo Real
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400 text-sm sm:text-base mt-2 max-w-2xl">
            Conteo público e inmutable verificado directamente contra los contratos inteligentes
            desplegados en la red Polygon.
          </p>
        </div>
      </section>

      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
        <ResultsOverviewMap elections={maps} />

        {data.elections.length === 0 ? (
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-10 text-center text-zinc-500">
            No hay elecciones activas con resultados publicados en este momento.
          </div>
        ) : (
          <div className="space-y-10">
            {data.elections.map(({ election, results }) => {
              const totalVotes = results.reduce((acc, r) => acc + Number(r.vote_count), 0);
              const title = election.name || `Elección #${election.id}`;

              return (
                <section
                  key={election.id}
                  className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xs overflow-hidden"
                >
                  <div className="h-1.5 w-full grid grid-cols-3">
                    <div className="bg-[#D52B1E]" />
                    <div className="bg-[#FCD116]" />
                    <div className="bg-[#007934]" />
                  </div>

                  <div className="p-6 sm:p-8">
                    <div className="flex flex-wrap items-start justify-between gap-4 pb-6 mb-6 border-b border-zinc-100 dark:border-zinc-800">
                      <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">
                            {title}
                          </h2>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              election.is_active
                                ? "bg-emerald-50 dark:bg-emerald-950 text-[#007934] dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                                : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
                            }`}
                          >
                            {election.is_active ? "En cómputo activo" : "Proceso cerrado"}
                          </span>
                        </div>
                        <p className="text-sm text-zinc-500 mt-1">
                          Total nacional consolidado:{" "}
                          <strong className="font-mono text-zinc-900 dark:text-white">
                            {totalVotes.toLocaleString()}
                          </strong>{" "}
                          votos verificados
                        </p>
                      </div>

                      <Link
                        href={`/results/${election.id}`}
                        className="shrink-0 px-4 py-2.5 bg-brand hover:bg-brand-hover text-white rounded-xl text-sm font-semibold transition-colors shadow-xs"
                      >
                        Estadísticas y Actas →
                      </Link>
                    </div>

                    {results.length === 0 ? (
                      <p className="text-zinc-500">Sin candidaturas registradas en esta elección.</p>
                    ) : (
                      <div className="space-y-5">
                        {results.map((result, idx) => {
                          const votes = Number(result.vote_count);
                          const percentage =
                            totalVotes === 0 ? 0 : Math.round((votes / totalVotes) * 100);
                          const displayName = result.candidate_name || result.candidate_id;
                          const color = BAR_COLORS[idx % BAR_COLORS.length];

                          return (
                            <div
                              key={result.candidate_id}
                              className="p-4 rounded-xl bg-zinc-50/70 dark:bg-zinc-800/40 border border-zinc-200/70 dark:border-zinc-800"
                            >
                              <div className="flex justify-between mb-3 items-center gap-4 flex-wrap">
                                <div className="flex items-center gap-3.5">
                                  {result.image_url ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={result.image_url}
                                      alt={displayName}
                                      className="w-11 h-11 rounded-full object-cover border-2 border-white dark:border-zinc-700 shadow-xs shrink-0"
                                    />
                                  ) : (
                                    <div
                                      className="w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold text-white shrink-0 shadow-xs"
                                      style={{ backgroundColor: color }}
                                    >
                                      {displayName.charAt(0)}
                                    </div>
                                  )}
                                  <div>
                                    <p className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white leading-tight">
                                      {displayName}
                                    </p>
                                    <p className="text-xs font-medium text-zinc-500">
                                      {result.party || "Sin agrupación asignada"}
                                    </p>
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  <span className="text-lg font-extrabold font-mono text-zinc-900 dark:text-white">
                                    {percentage}%
                                  </span>
                                  <span className="block text-xs font-mono text-zinc-500">
                                    {votes.toLocaleString()} votos
                                  </span>
                                </div>
                              </div>
                              <div className="w-full h-3 bg-zinc-200/80 dark:bg-zinc-900 rounded-full overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all duration-700 ease-out"
                                  style={{ width: `${percentage}%`, backgroundColor: color }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
