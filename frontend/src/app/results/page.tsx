import Link from 'next/link';
import Image from 'next/image';
import { getResults } from '@/lib/grpc-client';
import { getUserInfo } from '@/lib/auth';
import { getDb } from '@/lib/db';
import type { DepartmentVotes } from './[electionId]/DepartmentMap';
import LiveRefresh from './[electionId]/LiveRefresh';
import ResultsOverviewMap from './ResultsOverviewMap';

export const dynamic = 'force-dynamic';

export default async function Results() {
  const [data, user] = await Promise.all([getResults(), getUserInfo()]);
  const ids = data.elections.map(e => e.election.id);
  const geography = ids.length ? (await getDb().query<{
    election_id: number; department: string; candidate_id: string; votes: number;
  }>(`SELECT vg.election_id, d.name AS department, vg.candidate_id, count(*)::int AS votes
      FROM vote_geography vg JOIN departments d ON d.id = vg.department_id
      WHERE vg.election_id = ANY($1::integer[]) AND vg.contract_address = $2
      GROUP BY vg.election_id, d.id, d.name, vg.candidate_id`,
    [ids, process.env.CONTRACT_ADDRESS?.toLowerCase() || ''])).rows : [];
  const homeHref = user ? '/dashboard' : '/';
  const maps = data.elections.map(({ election, results }) => {
    const grouped = new Map<string, DepartmentVotes>();
    for (const row of geography.filter(g => g.election_id === election.id)) {
      if (!grouped.has(row.department)) grouped.set(row.department, { department: row.department, candidates: [] });
      grouped.get(row.department)!.candidates.push({ id: row.candidate_id, votes: row.votes });
    }
    return { id: election.id, name: election.name || `Elección #${election.id}`, candidates: results, departments: [...grouped.values()] };
  });

  return (
    <main className="min-h-screen bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 p-8 transition-colors duration-300">
      <LiveRefresh />
      <div className="max-w-6xl mx-auto pt-10">
        <div className="mb-12 border-b border-zinc-200 dark:border-zinc-800 pb-8">
          <Image src="/oep.svg" alt="OEP" width={800} height={350} className="w-36 h-auto mb-4" />
          <h1 className="text-3xl font-semibold mb-2">
            Resultados del Escrutinio
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400 text-sm">Registro inmutable validado por la red Polygon</p>
        </div>

        <ResultsOverviewMap elections={maps} />

        {data.elections.length === 0 ? (
          <p className="text-zinc-500">No hay elecciones activas con resultados disponibles.</p>
        ) : (
          <div className="space-y-16">
            {data.elections.map(({ election, results }) => {
              const totalVotes = results.reduce((acc, r) => acc + Number(r.vote_count), 0);
              const title = election.name || `Elección #${election.id}`;

              return (
                <section key={election.id}>
                  <div className="flex items-start justify-between gap-4 mb-1">
                    <h2 className="text-xl font-medium">{title}</h2>
                    <Link
                      href={`/results/${election.id}`}
                      className="shrink-0 px-3 py-1.5 border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-900 rounded text-sm font-medium transition-colors"
                    >
                      Panel detallado →
                    </Link>
                  </div>
                  <p className="text-sm text-zinc-500 mb-8">
                    {election.is_active ? 'Elección activa' : 'Elección cerrada'}
                  </p>

                  {results.length === 0 ? (
                    <p className="text-zinc-500">Sin candidatos con resultados.</p>
                  ) : (
                    <div className="space-y-8">
                      {results.map((result) => {
                        const votes = Number(result.vote_count);
                        const percentage = totalVotes === 0 ? 0 : Math.round((votes / totalVotes) * 100);
                        const displayName = result.candidate_name || result.candidate_id;

                        return (
                          <div key={result.candidate_id} className="relative">
                            <div className="flex justify-between mb-3 items-center gap-4">
                              <div className="flex items-center gap-3">
                                {result.image_url ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={result.image_url}
                                    alt={displayName}
                                    className="w-10 h-10 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                                  />
                                ) : (
                                  <div className="w-10 h-10 rounded-full bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-sm font-medium shrink-0">
                                    {displayName.charAt(0)}
                                  </div>
                                )}
                                <span className="text-lg font-medium">
                                  {displayName}
                                  {result.party && (
                                    <span className="text-sm text-zinc-500"> · {result.party}</span>
                                  )}
                                </span>
                              </div>
                              <span className="text-sm font-mono text-zinc-600 dark:text-zinc-400 shrink-0">
                                {votes.toLocaleString()} votos ({percentage}%)
                              </span>
                            </div>
                            <div className="w-full h-2 bg-zinc-100 dark:bg-zinc-900 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-brand dark:bg-zinc-100 rounded-full transition-all duration-1000 ease-out"
                                style={{ width: `${percentage}%` }}
                              ></div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}

        <div className="mt-16 border-t border-zinc-200 dark:border-zinc-800 pt-8">
          <Link href={homeHref} className="text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">
            {user ? '← Ir al panel' : '← Volver al inicio'}
          </Link>
        </div>
      </div>
    </main>
  );
}
