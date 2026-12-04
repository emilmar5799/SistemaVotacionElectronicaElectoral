import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getCandidates } from '@/lib/grpc-client';
import { getDb } from '@/lib/db';
import { getPeriodStatus } from '@/lib/election';
import type { ElectionPeriod } from '@/lib/election';
import VoteButton from '../../VoteButton';
import PeriodBanner from '../../PeriodBanner';

export const dynamic = 'force-dynamic';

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
    end_time:
      row.end_time instanceof Date ? row.end_time.toISOString() : String(row.end_time),
    is_active: row.is_active,
  };

  const votingOpen = election.is_active && getPeriodStatus(election) === 'open';
  const { candidates } = await getCandidates(election.id);
  const title = election.name || `Elección #${election.id}`;

  return (
    <div>
      <Link
        href="/dashboard"
        className="text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
      >
        &larr; Volver a elecciones
      </Link>

      <div className="mt-4">
        <PeriodBanner period={election} />
      </div>

      <h2 className="text-2xl font-medium mb-1">{title}</h2>
      <p className="text-zinc-600 dark:text-zinc-400 text-sm mb-8">
        Elige a un candidato para emitir tu voto.
      </p>

      {candidates.length === 0 ? (
        <p className="text-zinc-500">Esta elección aún no tiene candidatos asignados.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {candidates.map((candidate) => (
            <div
              key={candidate.id}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded shadow-sm p-6 flex flex-col transition-colors"
            >
              {candidate.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={candidate.image_url}
                  alt={candidate.name}
                  className="w-20 h-20 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 mb-6 bg-zinc-100 dark:bg-zinc-800"
                />
              ) : (
                <div className="w-20 h-20 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-full mb-6 flex items-center justify-center text-2xl font-medium text-zinc-900 dark:text-zinc-100">
                  {candidate.name.charAt(0)}
                </div>
              )}
              <h3 className="text-xl font-medium mb-1">{candidate.name}</h3>
              <p className="text-zinc-600 dark:text-zinc-400 text-sm mb-4">
                {candidate.party || 'Sin partido'}
              </p>
              <p className="text-zinc-500 dark:text-zinc-500 text-sm mb-8 flex-1 leading-relaxed">
                {candidate.description}
              </p>

              <VoteButton
                electionId={election.id}
                candidateId={candidate.id}
                disabled={!votingOpen}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}