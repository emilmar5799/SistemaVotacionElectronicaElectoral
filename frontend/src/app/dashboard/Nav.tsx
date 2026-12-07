import Link from "next/link";
import OepLogo from "@/components/OepLogo";

const ROLE_LABELS: Record<string, { label: string; style: string }> = {
  admin: {
    label: "Administrador",
    style: "bg-red-500/20 text-red-200 border-red-400/30",
  },
  electoralJury: {
    label: "Jurado Electoral",
    style: "bg-amber-500/20 text-amber-200 border-amber-400/30",
  },
  voter: {
    label: "Elector Habilitado",
    style: "bg-emerald-500/20 text-emerald-200 border-emerald-400/30",
  },
};

export default function Nav({ user }: { user: { name: string; role: string; ci?: string } }) {
  const roleBadge = ROLE_LABELS[user.role] ?? {
    label: user.role,
    style: "bg-white/15 text-slate-200 border-white/20",
  };

  return (
    <header className="sticky top-0 z-30 bg-[#0d1f3c] dark:bg-zinc-900/95 backdrop-blur border-b border-slate-800 text-white shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center justify-between lg:justify-start gap-6">
          <Link href="/dashboard" className="hover:opacity-90 transition-opacity">
            <OepLogo compact lightText />
          </Link>

          <nav className="flex items-center gap-1 sm:gap-1.5 text-sm font-semibold flex-wrap">
            <Link
              href="/dashboard"
              className="px-3 py-2 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition-colors"
            >
              Sufragio
            </Link>

            <Link
              href="/results"
              className="px-3 py-2 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition-colors"
            >
              Resultados en Vivo
            </Link>

            <Link
              href="/dashboard/history"
              className="px-3 py-2 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition-colors"
            >
              Historial On-Chain
            </Link>

            {(user.role === "electoralJury" || user.role === "admin") && (
              <Link
                href="/dashboard/jury/panel"
                className="px-3 py-2 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition-colors"
              >
                Mesa de Jurado
              </Link>
            )}

            {user.role === "admin" && (
              <div className="relative group">
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-amber-300 hover:bg-white/10 transition-colors cursor-pointer"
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
                <div className="absolute left-0 lg:right-0 lg:left-auto pt-1.5 w-64 hidden group-hover:block group-focus-within:block z-50">
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 shadow-xl p-2 space-y-0.5">
                    <Link
                      href="/dashboard/admin/election"
                      className="block px-3 py-2 rounded-lg text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      Convocatorias Electorales
                    </Link>
                    <Link
                      href="/dashboard/admin/candidates"
                      className="block px-3 py-2 rounded-lg text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      Registro de Candidatos
                    </Link>
                    <Link
                      href="/dashboard/admin/users"
                      className="block px-3 py-2 rounded-lg text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      Padrón de Ciudadanos
                    </Link>
                    <Link
                      href="/dashboard/admin/locations"
                      className="block px-3 py-2 rounded-lg text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      Geografía y Recintos
                    </Link>
                    <Link
                      href="/dashboard/admin/voted-users"
                      className="block px-3 py-2 rounded-lg text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      Control de Participación
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </nav>
        </div>

        <div className="flex items-center justify-between lg:justify-end gap-3 pt-2 lg:pt-0 border-t lg:border-t-0 border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="text-right">
              <p className="text-sm font-semibold text-white leading-tight">{user.name}</p>
              <span
                className={`inline-block mt-0.5 px-2 py-0.2 rounded-full text-[10px] font-bold uppercase tracking-wider border ${roleBadge.style}`}
              >
                {roleBadge.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/change-password"
              className="px-3 py-1.5 border border-white/25 hover:bg-white/10 rounded-lg text-xs font-semibold text-slate-100 transition-colors"
            >
              Clave
            </Link>
            <form
              action={async () => {
                "use server";
                const { cookies } = await import("next/headers");
                const cookieStore = await cookies();
                cookieStore.delete("auth-token");
                const { redirect } = await import("next/navigation");
                redirect("/");
              }}
            >
              <button
                type="submit"
                className="px-3 py-1.5 border border-red-400/40 bg-red-500/20 hover:bg-red-500/35 rounded-lg text-xs font-semibold transition-colors text-red-200 cursor-pointer"
              >
                Salir
              </button>
            </form>
          </div>
        </div>
      </div>
    </header>
  );
}
