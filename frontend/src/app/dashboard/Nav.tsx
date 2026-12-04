import Link from 'next/link';
import Image from 'next/image';

export default function Nav({ user }: { user: { name: string; role: string } }) {
  return (
    <header className="flex flex-col sm:flex-row justify-between items-center mb-12 border-b border-zinc-200 dark:border-zinc-800 pb-6">
      <div className="flex flex-col sm:flex-row items-center gap-6 mb-4 sm:mb-0">
        <h1 className="text-3xl font-semibold">
          <Link href="/dashboard" className="hover:text-zinc-600 transition-colors">
            <Image src="/oep.svg" alt="OEP" width={800} height={350} className="w-24 h-auto inline-block align-middle mr-3" />Panel Electoral
          </Link>
        </h1>
        
        <nav className="flex items-center gap-4 text-sm font-medium flex-wrap">
          <Link href="/dashboard" className="text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">
            Votación
          </Link>

          <Link href="/results" className="text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">
            Resultados
          </Link>

          <Link href="/dashboard/history" className="text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">
            Historial de Votos
          </Link>
          
          {(user.role === 'electoralJury' || user.role === 'admin') && (
            <Link href="/dashboard/jury/panel" className="text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">
              Panel de Jurado
            </Link>
          )}

          {user.role === 'admin' && (
            <div className="relative group">
              <button
                type="button"
                className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
              >
                Administración
                <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
              <div className="absolute right-0 mt-2 w-64 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-lg p-2 hidden group-hover:block group-focus-within:block z-50">
                <Link href="/dashboard/admin/election" className="block px-3 py-2 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">
                  Administración Electoral
                </Link>
                <Link href="/dashboard/admin/candidates" className="block px-3 py-2 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">
                  Candidatos
                </Link>
                <Link href="/dashboard/admin/users" className="block px-3 py-2 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">
                  Administrar Usuarios
                </Link>
                <Link href="/dashboard/admin/locations" className="block px-3 py-2 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">
                  Ubicación electoral
                </Link>
                <Link href="/dashboard/admin/voted-users" className="block px-3 py-2 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">
                  Usuarios Votados
                </Link>
              </div>
            </div>
          )}
        </nav>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex flex-col items-end hidden sm:flex">
          <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{user.name}</span>
          <span className="text-xs text-zinc-500 capitalize">{user.role}</span>
        </div>
        
        <div className="flex items-center gap-2">
          <Link href="/dashboard/change-password" className="px-3 py-1.5 border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-900 rounded text-sm font-medium transition-colors">
            Cambiar Contraseña
          </Link>
          <form action={async () => {
            'use server';
            const { cookies } = await import('next/headers');
            const cookieStore = await cookies();
            cookieStore.delete('auth-token');
            const { redirect } = await import('next/navigation');
            redirect('/');
          }}>
            <button type="submit" className="px-3 py-1.5 border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-900 rounded text-sm font-medium transition-colors text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300">
              Salir
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
