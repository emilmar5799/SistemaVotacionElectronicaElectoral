import Link from "next/link";
import { getElections, getPeriodStatus } from "@/lib/election";
import type { ElectionPeriod } from "@/lib/election";
import { getDb } from "@/lib/db";
import { getUserInfo } from "@/lib/auth";

export const dynamic = "force-dynamic";

function statusMeta(p: ElectionPeriod) {
  if (!p.is_active) {
    return {
      bar: "bg-zinc-400 dark:bg-zinc-600",
      badge: (
        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
          Inactiva
        </span>
      ),
    };
  }

  const status = getPeriodStatus(p);
  if (status === "open") {
    return {
      bar: "bg-[#007934]",
      badge: (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950 text-[#007934] dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
          <span className="w-1.5 h-1.5 rounded-full bg-[#007934] dark:bg-emerald-400 animate-pulse" />
          Abierta
        </span>
      ),
    };
  }
  if (status === "upcoming") {
    return {
      bar: "bg-[#FCD116]",
      badge: (
        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
          Próximamente
        </span>
      ),
    };
  }
  return {
    bar: "bg-[#D52B1E]",
    badge: (
      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-red-50 dark:bg-red-950 text-[#D52B1E] dark:text-red-300 border border-red-200 dark:border-red-800">
        Finalizada
      </span>
    ),
  };
}

export default async function Dashboard() {
  const [elections, user] = await Promise.all([getElections(), getUserInfo()]);
  const location = user
    ? (
        await getDb().query<{
          country: string | null;
          department: string | null;
          municipality: string | null;
          locality: string | null;
          precinct: string | null;
        }>(
          `SELECT co.name AS country, d.name AS department, m.name AS municipality,
                  l.name AS locality, ep.name AS precinct
           FROM mock_citizens c
           LEFT JOIN municipalities m ON m.id = c.municipality_id
           LEFT JOIN provinces p ON p.id = m.province_id
           LEFT JOIN departments d ON d.id = p.department_id
           LEFT JOIN countries co ON co.id = d.country_id
           LEFT JOIN electoral_precincts ep ON ep.id = c.precinct_id
           LEFT JOIN localities l ON l.id = ep.locality_id
           WHERE c.ci = $1`,
          [user.ci]
        )
      ).rows[0]
    : null;

  return (
    <div className="space-y-10">
      {/* Credencial Digital de Registro en Padrón */}
      {user && location && (
        <section className="relative rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 shadow-md bg-slate-900 text-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/civic-andean-bg.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-30 mix-blend-luminosity pointer-events-none"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-[#122e5c]/85 to-slate-900/90 pointer-events-none" />

          <div className="relative z-10 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-white/15">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  <span className="text-xs font-bold uppercase tracking-widest text-amber-300">
                    Mi Registro Electoral · Padrón Habilitado
                  </span>
                </div>
                <h2 className="text-2xl font-bold text-white">{user.name}</h2>
              </div>
              <div className="px-4 py-2 rounded-xl bg-white/10 backdrop-blur border border-white/15 text-right">
                <span className="block text-[10px] uppercase tracking-wider text-slate-300">
                  Cédula de Identidad
                </span>
                <span className="font-mono text-lg font-bold text-white">{user.ci}</span>
              </div>
            </div>

            <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-6 text-sm">
              {(
                [
                  ["País", location.country],
                  ["Departamento", location.department],
                  [
                    "Municipio / Localidad",
                    [location.municipality, location.locality].filter(Boolean).join(" · ") || null,
                  ],
                  ["Recinto Electoral", location.precinct],
                ] as const
              ).map(([label, value]) => (
                <div
                  key={label}
                  className="p-3.5 rounded-xl bg-white/5 border border-white/10 backdrop-blur-xs"
                >
                  <dt className="text-xs font-medium text-slate-300">{label}</dt>
                  <dd className="mt-1 font-semibold text-white truncate">
                    {value || "Sin asignar"}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative z-10 h-1 w-full grid grid-cols-3">
            <div className="bg-[#D52B1E]" />
            <div className="bg-[#FCD116]" />
            <div className="bg-[#007934]" />
          </div>
        </section>
      )}

      <section>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-brand dark:text-blue-400">
              Padrón Electoral Digital
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white mt-0.5">
              Convocatorias Electorales
            </h2>
          </div>
          <Link
            href="/results"
            className="text-sm font-semibold text-brand dark:text-blue-400 hover:underline"
          >
            Ver cómputo nacional en vivo →
          </Link>
        </div>

        {elections.length === 0 ? (
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-10 text-center text-zinc-500">
            Aún no hay procesos electorales configurados en el sistema.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {elections.map((e) => {
              const open = e.is_active && getPeriodStatus(e) === "open";
              const title = e.name || `Elección #${e.id}`;
              const meta = statusMeta(e);
              return (
                <div
                  key={e.id}
                  className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xs hover:shadow-md flex flex-col overflow-hidden transition-all"
                >
                  <div className={`h-1.5 w-full ${meta.bar}`} />
                  <div className="p-6 flex-1 flex flex-col">
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="w-11 h-11 bg-brand-soft dark:bg-zinc-800 rounded-xl flex items-center justify-center text-base font-bold text-brand dark:text-blue-400">
                        #{e.id}
                      </div>
                      {meta.badge}
                    </div>
                    <h3 className="text-xl font-bold text-zinc-900 dark:text-white mb-2">
                      {title}
                    </h3>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 space-y-1 mb-6">
                      <p>
                        <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                          Apertura:
                        </span>{" "}
                        {new Date(e.start_time).toLocaleString()}
                      </p>
                      <p>
                        <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                          Cierre:
                        </span>{" "}
                        {new Date(e.end_time).toLocaleString()}
                      </p>
                    </div>

                    {open ? (
                      <Link
                        href={`/dashboard/elections/${e.id}`}
                        className="mt-auto w-full py-3 rounded-xl font-semibold text-center transition-all text-sm bg-brand hover:bg-brand-hover text-white shadow-xs"
                      >
                        Ingresar a Papeleta de Votación →
                      </Link>
                    ) : (
                      <div className="mt-auto flex gap-2">
                        <span className="flex-1 py-2.5 px-3 rounded-xl font-semibold text-center text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 cursor-not-allowed">
                          {!e.is_active
                            ? "Elección inactiva"
                            : getPeriodStatus(e) === "upcoming"
                            ? "Votación no iniciada"
                            : "Votación cerrada"}
                        </span>
                        <Link
                          href={`/results/${e.id}`}
                          className="py-2.5 px-3.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
                        >
                          Acta / Resultados
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
