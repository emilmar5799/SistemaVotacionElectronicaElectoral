import Link from 'next/link';
import { getElections, getPeriodStatus } from '@/lib/election';
import type { ElectionPeriod } from '@/lib/election';
import { getDb } from '@/lib/db';
import { getUserInfo } from '@/lib/auth';

export const dynamic = 'force-dynamic';

function statusBadge(p: ElectionPeriod) {
  if (!p.is_active) {
    return (
      <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
        Inactiva
      </span>
    );
  }

  const status = getPeriodStatus(p);
  if (status === 'open') {
    return (
      <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800">
        Abierta
      </span>
    );
  }
  if (status === 'upcoming') {
    return (
      <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
        Próximamente
      </span>
    );
  }
  return (
    <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800">
      Finalizada
    </span>
  );
}

export default async function Dashboard() {
  const [elections, user] = await Promise.all([getElections(), getUserInfo()]);
  const location = user ? (await getDb().query<{
    country: string | null; department: string | null; municipality: string | null;
    locality: string | null; precinct: string | null;
  }>(`SELECT co.name AS country, d.name AS department, m.name AS municipality,
        l.name AS locality, ep.name AS precinct
      FROM mock_citizens c
      LEFT JOIN municipalities m ON m.id = c.municipality_id
      LEFT JOIN provinces p ON p.id = m.province_id
      LEFT JOIN departments d ON d.id = p.department_id
      LEFT JOIN countries co ON co.id = d.country_id
      LEFT JOIN electoral_precincts ep ON ep.id = c.precinct_id
      LEFT JOIN localities l ON l.id = ep.locality_id
      WHERE c.ci = $1`, [user.ci])).rows[0] : null;

  return (
    <div>
      {location && <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded p-6 mb-8">
        <h2 className="text-lg font-semibold mb-4">Mi registro electoral</h2>
        <dl className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          {([['País', location.country], ['Departamento', location.department],
            ['Localidad', location.locality], ['Recinto electoral', location.precinct]] as const).map(([label, value]) =>
            <div key={label}><dt className="font-medium text-zinc-500">{label}</dt><dd className="mt-1 font-semibold">{value || 'Sin asignar'}</dd></div>
          )}
        </dl>
      </section>}
      <h2 className="text-2xl font-medium mb-6">Elecciones</h2>

      {elections.length === 0 ? (
        <p className="text-zinc-500">Aún no hay elecciones configuradas.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {elections.map((e) => {
            const open = e.is_active && getPeriodStatus(e) === 'open';
            const title = e.name || `Elección #${e.id}`;
            return (
              <div
                key={e.id}
                className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded shadow-sm p-6 flex flex-col transition-colors"
              >
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="w-12 h-12 bg-zinc-100 dark:bg-zinc-800 rounded-full flex items-center justify-center text-lg font-medium text-zinc-900 dark:text-zinc-100">
                    {title.charAt(0)}
                  </div>
                  {statusBadge(e)}
                </div>
                <h3 className="text-xl font-medium mb-1">{title}</h3>
                <p className="text-zinc-600 dark:text-zinc-400 text-sm mb-8">
                  {new Date(e.start_time).toLocaleString()} → {new Date(e.end_time).toLocaleString()}
                </p>

                {open ? (
                  <Link
                    href={`/dashboard/elections/${e.id}`}
                    className="mt-auto w-full py-2 rounded font-medium text-center transition-colors text-sm bg-brand dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-brand-hover dark:hover:bg-zinc-200"
                  >
                    Votar aquí
                  </Link>
                ) : (
                  <span className="mt-auto w-full py-2 rounded font-medium text-center text-sm bg-zinc-200 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 cursor-not-allowed">
                    {!e.is_active
                      ? 'Elección inactiva'
                      : getPeriodStatus(e) === 'upcoming'
                      ? 'Votación no iniciada'
                      : 'Votación cerrada'}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
