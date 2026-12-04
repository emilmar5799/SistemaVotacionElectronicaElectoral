"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { loginAction } from "./actions";

export default function Login() {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(loginAction, null);

  useEffect(() => {
    if (state?.success) {
      router.push("/dashboard");
    }
  }, [state, router]);

  return (
    <main className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 flex flex-col items-center justify-center p-4 transition-colors duration-300">
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded shadow-sm p-8">
        <h2 className="text-2xl font-semibold text-center mb-8">
          Portal del Votante
        </h2>

        {state && !state.success && (
          <div className="mb-6 p-3 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded text-red-700 dark:text-red-300 text-sm">
            {state.message}
          </div>
        )}

        {state?.success && (
          <div className="mb-6 p-3 bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded text-green-700 dark:text-green-300 text-sm">
            {state.message}
          </div>
        )}

        <form action={formAction} className="space-y-6">
          <div>
            <label htmlFor="ci" className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300">
              Carnet de Identidad (CI)
            </label>
            <input
              id="ci"
              name="ci"
              type="text"
              required
              className="w-full px-4 py-2 bg-transparent border border-zinc-300 dark:border-zinc-700 rounded focus:outline-none focus:ring-1 focus:ring-zinc-500 dark:focus:ring-zinc-400"
              placeholder="Ingresa tu carnet de identidad"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300">
              Contraseña
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              className="w-full px-4 py-2 bg-transparent border border-zinc-300 dark:border-zinc-700 rounded focus:outline-none focus:ring-1 focus:ring-zinc-500 dark:focus:ring-zinc-400"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-3 bg-brand dark:bg-zinc-100 text-white dark:text-zinc-900 rounded font-medium hover:bg-brand-hover dark:hover:bg-zinc-200 transition-colors mt-4 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isPending ? "Verificando..." : "Ingresar"}
          </button>
        </form>

        <div className="mt-6 text-center text-sm">
          <Link href="/" className="text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 underline underline-offset-4">
            Volver al inicio
          </Link>
        </div>
      </div>
    </main>
  );
}
