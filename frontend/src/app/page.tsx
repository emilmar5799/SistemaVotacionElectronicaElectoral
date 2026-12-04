import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { getUserInfo } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const user = await getUserInfo();
  if (user) {
    redirect('/dashboard');
  }

  return (
    <main className="min-h-screen bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 flex flex-col items-center justify-center transition-colors duration-300">
      <div className="text-center px-4 max-w-3xl">
        {/* El logo se sirve como recurso estático, sin descargarlo en cada visita. */}
        <Image src="/oep.svg" alt="Órgano Electoral Plurinacional de Bolivia" width={800} height={350} priority className="w-48 sm:w-56 h-auto mx-auto mb-8" />
        <h1 className="text-5xl md:text-6xl font-semibold tracking-tight mb-6 text-zinc-900 dark:text-zinc-100">
          Votación Digital Bolivia
        </h1>
        <p className="text-lg md:text-xl text-zinc-600 dark:text-zinc-400 mb-10 font-light">
          Sistema electoral institucional descentralizado. Seguro, transparente y auditable mediante tecnología Blockchain de Polygon.
        </p>
        
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link href="/login" className="px-8 py-3 rounded bg-brand dark:bg-zinc-100 text-white dark:text-zinc-900 font-medium hover:bg-brand-hover dark:hover:bg-zinc-200 transition-colors">
            Ingresar al Sistema
          </Link>
          <Link href="/results" className="px-8 py-3 rounded border border-zinc-300 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 font-medium hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors">
            Ver Resultados en Vivo
          </Link>
        </div>
      </div>
    </main>
  );
}
