import Link from "next/link";
import { redirect } from "next/navigation";
import { getUserInfo } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getElections, getPeriodStatus } from "@/lib/election";
import OepLogo from "@/components/OepLogo";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getUserInfo();
  if (user) {
    redirect("/dashboard");
  }

  let citizenCount = 0;
  let precinctCount = 0;
  let elections: Awaited<ReturnType<typeof getElections>> = [];

  try {
    const pool = getDb();
    const [citRes, precRes, elecList] = await Promise.all([
      pool.query<{ c: number }>("SELECT count(*)::int AS c FROM mock_citizens"),
      pool.query<{ c: number }>("SELECT count(*)::int AS c FROM electoral_precincts"),
      getElections(),
    ]);
    citizenCount = citRes.rows[0]?.c ?? 0;
    precinctCount = precRes.rows[0]?.c ?? 0;
    elections = elecList;
  } catch {
    // Mantiene valores de respaldo si la BD aún está inicializando
  }

  const activeElections = elections.filter((e) => e.is_active);

  return (
    <main className="flex-1 flex flex-col">
      {/* Cabecera pública en azul profundo (reduce brillo en modo claro) */}
      <header className="bg-[#0d1f3c] dark:bg-zinc-900/95 backdrop-blur border-b border-slate-800 sticky top-0 z-30 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <Link href="/" aria-label="Inicio VotoChain Bolivia">
            <OepLogo lightText />
          </Link>

          <nav className="flex items-center gap-3 sm:gap-4">
            <Link
              href="/results"
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-200 hover:bg-white/10 transition-colors"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              Resultados en Vivo
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-semibold shadow-sm transition-all"
            >
              <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M10 2a4 4 0 00-4 4v2H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-1V6a4 4 0 00-4-4zm2 6V6a2 2 0 10-4 0v2h4z"
                  clipRule="evenodd"
                />
              </svg>
              Ingresar al Sistema
            </Link>
          </nav>
        </div>
      </header>

      {/* Sección Hero Estatal */}
      <section className="relative overflow-hidden bg-andean-grid border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/80 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 shadow-2xs">
                <span className="flex h-2 w-2 rounded-full bg-[#007934]" />
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-200">
                  Sistema de Sufragio Digital y Escrutinio Verificable
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight text-zinc-900 dark:text-white leading-[1.08]">
                Votación electrónica{" "}
                <span className="text-brand dark:text-blue-400">segura, secreta</span> y
                auditable en Bolivia.
              </h1>

              <p className="text-base sm:text-lg text-zinc-700 dark:text-zinc-300 leading-relaxed max-w-2xl">
                Plataforma tecnológica independiente con validación de padrón electoral y
                registro criptográfico inmutable sobre la red{" "}
                <strong className="font-semibold text-zinc-900 dark:text-white">Polygon</strong>.
                Cada participante verifica su voto sin comprometer el secreto del sufragio.
              </p>

              <div className="flex flex-col sm:flex-row gap-3.5 pt-2">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl bg-brand hover:bg-brand-hover text-white font-semibold shadow-md shadow-brand/20 transition-all"
                >
                  Emitir mi Voto / Ingresar
                  <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                    <path
                      fillRule="evenodd"
                      d="M3 10a.75.75 0 01.75-.75h10.638L10.23 5.29a.75.75 0 111.04-1.08l5.5 5.25a.75.75 0 010 1.08l-5.5 5.25a.75.75 0 11-1.04-1.08l4.158-3.96H3.75A.75.75 0 013 10z"
                      clipRule="evenodd"
                    />
                  </svg>
                </Link>
                <Link
                  href="/results"
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
                >
                  <svg className="w-4 h-4 text-[#007934]" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zm6-4a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zm6-3a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
                  </svg>
                  Ver Resultados en Vivo
                </Link>
              </div>

              {/* Indicadores institucionales en tiempo real */}
              <div className="pt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white/90 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3.5">
                  <p className="text-2xl font-extrabold text-zinc-900 dark:text-white">
                    {citizenCount.toLocaleString()}
                  </p>
                  <p className="text-xs text-zinc-500 font-medium mt-0.5">Electores en padrón</p>
                </div>
                <div className="bg-white/90 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3.5">
                  <p className="text-2xl font-extrabold text-zinc-900 dark:text-white">9</p>
                  <p className="text-xs text-zinc-500 font-medium mt-0.5">Departamentos</p>
                </div>
                <div className="bg-white/90 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3.5">
                  <p className="text-2xl font-extrabold text-zinc-900 dark:text-white">
                    {precinctCount.toLocaleString()}
                  </p>
                  <p className="text-xs text-zinc-500 font-medium mt-0.5">Recintos habilitados</p>
                </div>
                <div className="bg-white/90 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3.5">
                  <p className="text-2xl font-extrabold text-[#007934] dark:text-emerald-400">
                    {activeElections.length}
                  </p>
                  <p className="text-xs text-zinc-500 font-medium mt-0.5">Elecciones activas</p>
                </div>
              </div>
            </div>

            {/* Marco visual cívico de Bolivia */}
            <div className="lg:col-span-5">
              <div className="relative rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 shadow-2xl shadow-slate-900/15 bg-slate-900">
                <div className="h-1.5 w-full grid grid-cols-3">
                  <div className="bg-[#D52B1E]" />
                  <div className="bg-[#FCD116]" />
                  <div className="bg-[#007934]" />
                </div>
                <div className="relative aspect-[16/11] w-full overflow-hidden bg-gradient-to-br from-slate-900 via-[#153e75] to-slate-950">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/hero-bolivia-electoral.jpg"
                    alt="Soberanía democrática y arquitectura cívica de Bolivia"
                    className="w-full h-full object-cover opacity-92"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 p-4 rounded-xl bg-slate-950/80 backdrop-blur-md border border-white/15 text-white">
                    <div className="flex items-center justify-between gap-2 text-xs text-amber-300 font-semibold uppercase tracking-wider mb-1">
                      <span>Auditoría Criptográfica en Red</span>
                      <span className="font-mono text-[11px] text-emerald-300">ONLINE</span>
                    </div>
                    <p className="text-sm font-medium text-slate-100">
                      Identidad protegida en padrón electoral y escrutinio territorial en tiempo real.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Convocatorias / Elecciones Activas */}
      {activeElections.length > 0 && (
        <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-brand dark:text-blue-400">
                Calendario Electoral Vigente
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold mt-1 text-zinc-900 dark:text-white">
                Procesos Electorales Habilitados
              </h2>
            </div>
            <Link
              href="/results"
              className="text-sm font-semibold text-brand dark:text-blue-400 hover:underline"
            >
              Ir al panel de cómputo nacional →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {activeElections.slice(0, 3).map((e) => {
              const status = getPeriodStatus(e);
              const isOpen = status === "open";
              return (
                <div
                  key={e.id}
                  className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xs hover:shadow-md transition-all overflow-hidden flex flex-col"
                >
                  <div
                    className={`h-1.5 w-full ${
                      isOpen
                        ? "bg-[#007934]"
                        : status === "upcoming"
                        ? "bg-[#FCD116]"
                        : "bg-zinc-400"
                    }`}
                  />
                  <div className="p-6 flex-1 flex flex-col">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          isOpen
                            ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                            : status === "upcoming"
                            ? "bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                            : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
                        }`}
                      >
                        {isOpen ? "Mesas Abiertas" : status === "upcoming" ? "Próxima" : "Cerrada"}
                      </span>
                      <span className="text-xs font-mono text-zinc-400">ID #{e.id}</span>
                    </div>
                    <h3 className="text-lg font-bold text-zinc-900 dark:text-white mb-2">
                      {e.name || `Elección #${e.id}`}
                    </h3>
                    <p className="text-xs text-zinc-500 mb-6">
                      {new Date(e.start_time).toLocaleString()} —{" "}
                      {new Date(e.end_time).toLocaleString()}
                    </p>
                    <div className="mt-auto flex gap-2">
                      <Link
                        href="/login"
                        className="flex-1 py-2.5 px-3 rounded-lg bg-brand hover:bg-brand-hover text-white text-xs font-semibold text-center transition-colors"
                      >
                        Participar
                      </Link>
                      <Link
                        href={`/results/${e.id}`}
                        className="py-2.5 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
                      >
                        Resultados
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Pilares de Seguridad Tecnológica */}
      <section className="bg-[#d3deed] dark:bg-zinc-900/60 border-t border-zinc-300/80 dark:border-zinc-800 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <span className="text-xs font-bold uppercase tracking-widest text-[#D52B1E] dark:text-red-400">
              Arquitectura de Confianza Digital
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold mt-1 text-zinc-900 dark:text-white">
              Garantías del Sistema Electoral Digital
            </h2>
            <p className="text-sm sm:text-base text-zinc-700 dark:text-zinc-400 mt-2">
              Diseñado siguiendo principios de seguridad informática, privacidad del votante y
              verificación criptográfica abierta.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6">
              <div className="w-11 h-11 rounded-lg bg-[#D52B1E]/10 text-[#D52B1E] dark:text-red-400 flex items-center justify-center font-bold mb-4">
                01
              </div>
              <h3 className="text-lg font-bold mb-2 text-zinc-900 dark:text-white">
                Padrón Electoral Unificado
              </h3>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Tanto electores como candidatos deben figurar registrados en el padrón del sistema
                con su departamento, municipio, localidad y recinto asignado.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6">
              <div className="w-11 h-11 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center font-bold mb-4">
                02
              </div>
              <h3 className="text-lg font-bold mb-2 text-zinc-900 dark:text-white">
                Secreto del Voto Cifrado
              </h3>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                La Cédula de Identidad nunca se expone en la cadena pública: se transforma mediante
                hash con sal criptográfica y carga útil cifrada con estándar{" "}
                <code className="font-mono text-xs">AES-256-GCM</code>.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6">
              <div className="w-11 h-11 rounded-lg bg-[#007934]/12 text-[#007934] dark:text-emerald-400 flex items-center justify-center font-bold mb-4">
                03
              </div>
              <h3 className="text-lg font-bold mb-2 text-zinc-900 dark:text-white">
                Escrutinio Auditable On-Chain
              </h3>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Cada sufragio emite un recibo verificable en el explorador público de Polygon y
                actualiza al instante el conteo general y departamental.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
