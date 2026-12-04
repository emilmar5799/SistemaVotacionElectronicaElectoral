import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getUserInfo } from '@/lib/auth';
import { getElections, getPeriodStatus } from '@/lib/election';
import type { ElectionPeriod } from '@/lib/election';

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

function ElectionCard({ election }: { election: ElectionPeriod }) {
  const title = election.name || `Elección #${election.id}`;
  return (
    <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded shadow-sm p-6 flex flex-col transition-colors">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="w-12 h-12 bg-zinc-100 dark:bg-zinc-800 rounded-full flex items-center justify-center text-lg font-medium text-zinc-900 dark:text-zinc-100">
          {title.charAt(0)}
        </div>
        {statusBadge(election)}
      </div>
      <h3 className="text-xl font-medium mb-1">{title}</h3>
      <p className="text-zinc-600 dark:text-zinc-400 text-sm mb-8">
        {new Date(election.start_time).toLocaleString()} → {new Date(election.end_time).toLocaleString()}
      </p>
      <Link
        href={`/dashboard/jury/panel/${election.id}`}
        className="mt-auto w-full py-2 rounded font-medium text-center transition-colors text-sm bg-brand dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-brand-hover dark:hover:bg-zinc-200"
      >
        Revisar electores
      </Link>
    </div>
  );
}

export default async function JuryPanel() {
  const user = await getUserInfo();
  if (!user || (user.role !== 'electoralJury' && user.role !== 'admin')) {
    redirect('/dashboard');
  }

  const elections = await getElections();
  const open = elections.filter((e) => e.is_active && getPeriodStatus(e) === 'open');
  const others = elections.filter((e) => !(e.is_active && getPeriodStatus(e) === 'open'));

  return (
    <div>
      <h2 className="text-2xl font-medium mb-1">Panel de Jurado Electoral</h2>
      <p className="text-zinc-600 dark:text-zinc-400 text-sm mb-8">
        Selecciona una elección y verifica si un elector ya emitió su voto.
      </p>

      <section className="mb-10">
        <h3 className="text-lg font-medium mb-4">Elecciones abiertas</h3>
        {open.length === 0 ? (
          <p className="text-zinc-500">No hay elecciones abiertas en este momento.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {open.map((e) => (
              <ElectionCard key={e.id} election={e} />
            ))}
          </div>
        )}
      </section>

      {others.length > 0 && (
        <section>
          <h3 className="text-lg font-medium mb-4">Otras elecciones</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {others.map((e) => (
              <ElectionCard key={e.id} election={e} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}