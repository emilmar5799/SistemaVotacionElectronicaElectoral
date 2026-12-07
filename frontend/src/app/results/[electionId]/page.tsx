import { notFound } from "next/navigation";
import Link from "next/link";
import { getResults } from "@/lib/grpc-client";
import { getDb } from "@/lib/db";
import OepLogo from "@/components/OepLogo";
import {
  VoteBars,
  DonutChart,
  ParticipationTimeline,
  ParticipationHeatmap,
} from "./charts";
import type { TimelinePoint, HeatCell } from "./charts";
import DepartmentMap from "./DepartmentMap";
import type { DepartmentVotes } from "./DepartmentMap";
import LiveRefresh from "./LiveRefresh";

export const dynamic = "force-dynamic";

type Stat = { label: string; value: string; accent: string };

function Card({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xs p-6 sm:p-7 flex flex-col">
      <div className="mb-6">
        <h2 className="text-lg font-bold text-zinc-900 dark:text-white">{title}</h2>
        {subtitle && <p className="text-xs text-zinc-500 mt-0.5">{subtitle}</p>}
      </div>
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
    pool.query("SELECT count(*)::int AS c FROM mock_citizens"),
    pool.query("SELECT count(*)::int AS c FROM citizen_votes WHERE election_id = $1", [id]),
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
      [id, process.env.CONTRACT_ADDRESS?.toLowerCase() || ""]
    ),
  ]);

  const totalVotes = results.reduce((acc, r) => acc + Number(r.vote_count), 0);
  const grouped = new Map<string, DepartmentVotes>();
  for (const row of departmentRes.rows) {
    if (!grouped.has(row.department)) {
      grouped.set(row.department, { department: row.department, candidates: [] });
    }
    grouped.get(row.department)!.candidates.push({ id: row.candidate_id, votes: row.votes });
  }
  const blankVotes =
    results.find((r) => /blanco/i.test(r.candidate_name || ""))?.vote_count ?? 0;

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
    {
      label: "Votos verificados on-chain",
      value: totalVotes.toLocaleString(),
      accent: "bg-brand",
    },
    {
      label: "Electores en padrón",
      value: registered.toLocaleString(),
      accent: "bg-[#D52B1E]",
    },
    {
      label: "Participación ciudadana",
      value: `${voted.toLocaleString()} (${turnout}%)`,
      accent: "bg-[#007934]",
    },
    {
      label: "Votos en blanco",
      value: Number(blankVotes).toLocaleString(),
      accent: "bg-[#FCD116]",
    },
  ];

  const title = election.name || `Elección #${election.id}`;

  return (
    <main className="flex-1 flex flex-col">
      <LiveRefresh />

      <header className="sticky top-0 z-30 bg-[#0d1f3c] dark:bg-zinc-900/95 backdrop-blur border-b border-slate-800 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <Link href="/results">
            <OepLogo compact lightText />
          </Link>
          <Link
            href="/results"
            className="px-4 py-2 rounded-xl border border-white/25 text-slate-100 text-xs sm:text-sm font-semibold hover:bg-white/10 transition-colors"
          >
            ← Volver a Resultados Generales
          </Link>
        </div>
      </header>

      <section className="bg-andean-grid border-b border-zinc-300 dark:border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <span className="text-xs font-bold uppercase tracking-widest text-brand dark:text-blue-400">
            Reporte Estadístico en Vivo · Proceso #{election.id}
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white mt-1">
            {title}
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400 text-sm mt-1.5">
            Periodo habilitado: {new Date(election.start_time).toLocaleString()} →{" "}
            {new Date(election.end_time).toLocaleString()}
          </p>
        </div>
      </section>

      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((s) => (
            <div
              key={s.label}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-xs"
            >
              <div className={`h-1.5 w-full ${s.accent}`} />
              <div className="p-5">
                <p className="text-2xl sm:text-3xl font-extrabold font-mono text-zinc-900 dark:text-white">
                  {s.value}
                </p>
                <p className="text-xs sm:text-sm font-medium text-zinc-500 mt-1">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {totalVotes === 0 ? (
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-10 text-center text-zinc-500">
            Aún no se han registrado votos en la cadena de bloques para esta elección.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card
              title="Comparativa de votos por candidatura"
              subtitle="Conteo directo desde el contrato inteligente en Polygon"
            >
              <VoteBars results={results} total={totalVotes} />
            </Card>
            <Card
              title="Proporción porcentual del escrutinio"
              subtitle="Participación relativa sobre el total de votos emitidos"
            >
              <DonutChart results={results} total={totalVotes} />
            </Card>
          </div>
        )}

        <Card
          title="Distribución territorial por departamento"
          subtitle="Instantánea geográfica capturada al momento de sufragar"
        >
          <DepartmentMap
            data={[...grouped.values()]}
            candidates={results}
            nationalTotal={totalVotes}
          />
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card
            title="Evolución acumulada de participación"
            subtitle="Flujo horario de sufragios emitidos"
          >
            <ParticipationTimeline points={timeline} />
          </Card>

          <Card
            title="Densidad horaria de votación"
            subtitle="Concentración de actividad electoral por fecha y hora"
          >
            <ParticipationHeatmap cells={cells} />
          </Card>
        </div>
      </div>
    </main>
  );
}
