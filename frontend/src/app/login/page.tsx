"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { loginAction } from "./actions";
import OepLogo from "@/components/OepLogo";

export default function Login() {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(loginAction, null);

  useEffect(() => {
    if (state?.success) {
      router.push("/dashboard");
    }
  }, [state, router]);

  return (
    <main className="flex-1 bg-andean-grid flex items-center justify-center px-4 py-10 sm:py-14">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 shadow-xl bg-white dark:bg-zinc-900">
        {/* Panel Izquierdo de Seguridad */}
        <div className="lg:col-span-5 relative bg-slate-900 text-white p-8 sm:p-10 flex flex-col justify-between overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/civic-andean-bg.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-35 mix-blend-luminosity pointer-events-none"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-900/80 via-[#102a54]/85 to-slate-950/95 pointer-events-none" />

          <div className="relative z-10">
            <OepLogo lightText />
            <div className="mt-8">
              <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-amber-300 mb-2">
                Identificación Electoral Segura
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold leading-snug">
                Pasarela de Acceso al Padrón Electoral
              </h1>
              <p className="text-sm text-slate-300 mt-3 leading-relaxed">
                Ingresa con tu número de Cédula de Identidad para consultar tu recinto habilitado,
                emitir tu voto o acceder a tus funciones como jurado o administrador.
              </p>
            </div>

            <ul className="mt-8 space-y-3 text-xs text-slate-200">
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center shrink-0">
                  ✓
                </span>
                <span>Verificación directa contra el Padrón Electoral habilitado.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center shrink-0">
                  ✓
                </span>
                <span>Voto único por elección resguardado con contrato inteligente.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center shrink-0">
                  ✓
                </span>
                <span>Sesión protegida mediante firma criptográfica JWT.</span>
              </li>
            </ul>
          </div>

          <div className="relative z-10 mt-10 pt-6 border-t border-white/15">
            <div className="flex items-center gap-1.5 mb-2">
              <span className="w-6 h-1 rounded-full bg-[#D52B1E]" />
              <span className="w-6 h-1 rounded-full bg-[#FCD116]" />
              <span className="w-6 h-1 rounded-full bg-[#007934]" />
            </div>
            <p className="text-[11px] text-slate-400">
              VotoChain Bolivia · Plataforma académica independiente en Blockchain
            </p>
          </div>
        </div>

        {/* Panel de Formulario Derecho */}
        <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto">
            <div className="mb-8">
              <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">
                Iniciar sesión ciudadana
              </h2>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                Introduce tus credenciales registradas en el sistema electoral.
              </p>
            </div>

            {state && !state.success && (
              <div className="mb-6 p-3.5 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-300 text-sm flex items-center gap-2.5">
                <span className="font-bold">!</span>
                <span>{state.message}</span>
              </div>
            )}

            {state?.success && (
              <div className="mb-6 p-3.5 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-lg text-emerald-700 dark:text-emerald-300 text-sm">
                {state.message}
              </div>
            )}

            <form action={formAction} className="space-y-5">
              <div>
                <label
                  htmlFor="ci"
                  className="block text-sm font-semibold mb-2 text-zinc-700 dark:text-zinc-200"
                >
                  Cédula de Identidad (CI)
                </label>
                <input
                  id="ci"
                  name="ci"
                  type="text"
                  required
                  autoComplete="username"
                  className="w-full px-4 py-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand dark:focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="Ej. 9000001"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-semibold mb-2 text-zinc-700 dark:text-zinc-200"
                >
                  Contraseña de acceso
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  className="w-full px-4 py-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand dark:focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="••••••••"
                />
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="w-full py-3.5 bg-brand hover:bg-brand-hover text-white rounded-xl font-semibold shadow-sm transition-all mt-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isPending ? "Verificando identidad en padrón..." : "Ingresar al Portal Electoral"}
              </button>
            </form>

            <div className="mt-8 pt-6 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500">
              <Link
                href="/"
                className="font-medium text-zinc-600 dark:text-zinc-400 hover:text-brand dark:hover:text-white transition-colors"
              >
                ← Volver al inicio
              </Link>
              <Link
                href="/results"
                className="font-medium text-brand dark:text-blue-400 hover:underline"
              >
                Consultar resultados públicos →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
