import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getUserInfo } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { getPeriodStatus } from '@/lib/election';
import type { ElectionPeriod } from '@/lib/election';
import JuryLookup from '../JuryLookup';

export const dynamic = 'force-dynamic';

export default async function JuryPanelDetail({
  params,
}: {
  params: Promise<{ electionId: string }>;
}) {
  const user = await getUserInfo();
  if (!user || (user.role !== 'electoralJury' && user.role !== 'admin')) {
    notFound();
  }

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

  const summaryRes = await pool.query(
    `SELECT
       (SELECT count(*)::int FROM mock_citizens) AS registered,
       (SELECT count(*)::int FROM citizen_votes WHERE election_id = $1) AS voted`,
    [id]
  );
  const registered = summaryRes.rows[0].registered;
  const voted = summaryRes.rows[0].voted;
  const turnout = registered > 0 ? Math.round((voted / registered) * 100) : 0;

  const geographicRes = await pool.query<{
    department: string | null; locality: string | null; precinct: string | null;
    registered: number; voted: number;
  }>(`SELECT d.name AS department, l.name AS locality, ep.name AS precinct,
       count(*)::int AS registered, count(cv.ci)::int AS voted
      FROM mock_citizens c
      LEFT JOIN municipalities m ON m.id = c.municipality_id
      LEFT JOIN provinces p ON p.id = m.province_id
      LEFT JOIN departments d ON d.id = p.department_id
      LEFT JOIN electoral_precincts ep ON ep.id = c.precinct_id
      LEFT JOIN localities l ON l.id = ep.locality_id
      LEFT JOIN citizen_votes cv ON cv.ci = c.ci AND cv.election_id = $1
      GROUP BY d.id, d.name, l.id, l.name, ep.id, ep.name
      ORDER BY d.name NULLS LAST, l.name NULLS LAST, ep.name NULLS LAST`, [id]);

  const status = getPeriodStatus(election);
  const statusLabel = !election.is_active
    ? 'Inactiva'
    : status === 'open'
    ? 'Abierta'
    : status === 'upcoming'
    ? 'Próximamente'
    : 'Finalizada';

  const title = election.name || `Elección #${election.id}`;

  return (
    <div>
      <Link
        href="/dashboard/jury/panel"
        className="text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
      >
        &larr; Volver al panel de jurado
      </Link>

      <div className="mt-4 mb-8 border-b border-zinc-200 dark:border-zinc-800 pb-6">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h2 className="text-2xl font-medium">{title}</h2>
          <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800">
            {statusLabel}
          </span>
        </div>
        <p className="text-zinc-600 dark:text-zinc-400 text-sm mt-2">
          {new Date(election.start_time).toLocaleString()} → {new Date(election.end_time).toLocaleString()}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4">
          <p className="text-2xl font-semibold">{registered.toLocaleString()}</p>
          <p className="text-sm text-zinc-500 mt-1">Electores registrados</p>
        </div>
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4">
          <p className="text-2xl font-semibold">{voted.toLocaleString()}</p>
          <p className="text-sm text-zinc-500 mt-1">Ya votaron</p>
        </div>
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4">
          <p className="text-2xl font-semibold">{turnout}%</p>
          <p className="text-sm text-zinc-500 mt-1">Participación</p>
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded p-6">
        <JuryLookup electionId={election.id} />
      </div>

      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded p-6 mt-6">
        <h3 className="text-lg font-medium mb-2">Participación por departamento, localidad y recinto</h3>
        <p className="text-sm text-zinc-500 mb-4">Agrupada según la ubicación actual del padrón; no revela el sentido del voto.</p>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <thead><tr className="border-b border-zinc-200 dark:border-zinc-800">
            <th className="p-2">Departamento</th><th className="p-2">Localidad</th>
            <th className="p-2">Recinto</th><th className="p-2">Electores</th><th className="p-2">Votaron</th>
          </tr></thead>
          <tbody>{geographicRes.rows.map((row, index) => <tr key={index} className="border-b border-zinc-100 dark:border-zinc-800">
            <td className="p-2">{row.department || 'Sin asignar'}</td>
            <td className="p-2">{row.locality || 'Sin asignar'}</td>
            <td className="p-2">{row.precinct || 'Sin asignar'}</td>
            <td className="p-2">{row.registered}</td><td className="p-2">{row.voted}</td>
          </tr>)}</tbody>
        </table></div>
      </section>
    </div>
  );
}
