import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { getResults } from '@/lib/grpc-client';
import { getDb } from '@/lib/db';
import {
  VoteBars,
  DonutChart,
  ParticipationTimeline,
  ParticipationHeatmap,
} from './charts';
import type { TimelinePoint, HeatCell } from './charts';
import DepartmentMap from './DepartmentMap';
import type { DepartmentVotes } from './DepartmentMap';
import LiveRefresh from './LiveRefresh';

export const dynamic = 'force-dynamic';

type Stat = { label: string; value: string };

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-6 flex flex-col">
      <h2 className="text-lg font-medium mb-6">{title}</h2>
      {children}
    </section>
  );
}

export default async function ResultsDetail({
  params,
}: {
  params: Promise<{ electionId: string }>;
}) {
  const { electionId } = await params;
  const id = Number(electionId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const data = await getResults(id);
  const entry = data.elections[0];
  if (!entry) notFound();
  const { election, results } = entry;

  const pool = getDb();
  const [registeredRes, votedRes, hourlyRes, departmentRes] = await Promise.all([
    pool.query('SELECT count(*)::int AS c FROM mock_citizens'),
    pool.query(
    'SELECT count(*)::int AS c FROM citizen_votes WHERE election_id = $1',
    [id]
  ),
    pool.query(
    `SELECT date_trunc('hour', voted_at) AS hour, count(*)::int AS n
     FROM citizen_votes
     WHERE election_id = $1
     GROUP BY 1
     ORDER BY 1`,
    [id]
  ),
    pool.query<{ department: string; candidate_id: string; votes: number }>(
      `SELECT d.name AS department, vg.candidate_id, count(*)::int AS votes
       FROM vote_geography vg JOIN departments d ON d.id = vg.department_id
       WHERE vg.election_id = $1 AND vg.contract_address = $2
       GROUP BY d.id, d.name, vg.candidate_id`,
      [id, process.env.CONTRACT_ADDRESS?.toLowerCase() || '']
    ),
  ]);

  const totalVotes = results.reduce((acc, r) => acc + Number(r.vote_count), 0);
  const grouped = new Map<string, DepartmentVotes>();
  for (const row of departmentRes.rows) {
    if (!grouped.has(row.department)) grouped.set(row.department, { department: row.department, candidates: [] });
    grouped.get(row.department)!.candidates.push({ id: row.candidate_id, votes: row.votes });
  }
  const blankVotes = results.find((r) => /blanco/i.test(r.candidate_name || ''))?.vote_count ?? 0;

  const registered = registeredRes.rows[0].c;
  const voted = votedRes.rows[0].c;
  const turnout = registered > 0 ? Math.round((voted / registered) * 100) : 0;

  type HourRow = { hour: unknown; n: number };
  const hourlyRows = hourlyRes.rows as HourRow[];
  const toMillis = (v: unknown) =>
    v instanceof Date ? v.getTime() : new Date(String(v)).getTime();
  const toDate = (v: unknown) => (v instanceof Date ? v : new Date(String(v)));

  const timeline = hourlyRows.reduce<TimelinePoint[]>((acc, r) => {
    const prev = acc.length > 0 ? acc[acc.length - 1].cumulative : 0;
    acc.push({ t: toMillis(r.hour), cumulative: prev + r.n });
    return acc;
  }, []);

  const cells: HeatCell[] = hourlyRows.map((r) => {
    const d = toDate(r.hour);
    return { date: d.toISOString().slice(0, 10), hour: d.getHours(), n: r.n };
  });

  const stats: Stat[] = [
    { label: 'Votos totales', value: totalVotes.toLocaleString() },
    { label: 'Electores registrados', value: registered.toLocaleString() },
    { label: 'Participación (est.)', value: `${voted.toLocaleString()} (${turnout}%)` },
    { label: 'Voto en blanco', value: Number(blankVotes).toLocaleString() },
  ];

  const title = election.name || `Elección #${election.id}`;

  return (
    <main className="min-h-screen bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 p-8 transition-colors duration-300">
      <LiveRefresh />
      <div className="max-w-5xl mx-auto pt-8">
        <Link
          href="/results"
          className="text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
        >
          &larr; Volver a resultados
        </Link>

        <div className="mt-6 mb-8 border-b border-zinc-200 dark:border-zinc-800 pb-8">
          <div className="flex items-center gap-4"><Image src="/oep.svg" alt="OEP" width={800} height={350} className="w-28 h-auto" /><h1 className="text-3xl font-semibold">{title}</h1></div>
          <p className="text-zinc-600 dark:text-zinc-400 text-sm mt-2">
            Panel de análisis · {new Date(election.start_time).toLocaleString()} →{' '}
            {new Date(election.end_time).toLocaleString()}
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {stats.map((s) => (
            <div
              key={s.label}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4"
            >
              <p className="text-2xl font-semibold">{s.value}</p>
              <p className="text-sm text-zinc-500 mt-1">{s.label}</p>
            </div>
          ))}
        </div>

        {totalVotes === 0 ? (
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-8 text-center text-zinc-500">
            Aún no hay votos registrados on-chain para esta elección.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            <Card title="Votos por candidato">
              <VoteBars results={results} total={totalVotes} />
            </Card>
            <Card title="Distribución del voto">
              <DonutChart results={results} total={totalVotes} />
            </Card>
          </div>
        )}

        <div className="mb-8">
          <Card title="Resultados en vivo por departamento">
            <DepartmentMap data={[...grouped.values()]} candidates={results} nationalTotal={totalVotes} />
          </Card>
        </div>

        <div className="mb-8">
          <Card title="Línea de tiempo · participación">
            <ParticipationTimeline points={timeline} />
          </Card>
        </div>

        <div className="mb-8">
          <Card title="Mapa de calor · participación por hora y día">
            <ParticipationHeatmap cells={cells} />
          </Card>
        </div>
      </div>
    </main>
  );
}
