"use client";

import { useState } from "react";
import { changePassword } from "./actions";
import { useRouter } from "next/navigation";

export default function ChangePassword() {
  const [current, setCurrent] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ text: "", type: "" });
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ text: "", type: "" });

    try {
      const res = await changePassword(current, newPass, confirm);
      if (res.success) {
        setMessage({ text: res.message, type: "success" });
        setCurrent("");
        setNewPass("");
        setConfirm("");
        setTimeout(() => router.push("/dashboard"), 2000);
      } else {
        setMessage({ text: res.message, type: "error" });
      }
    } catch (error) {
      setMessage({ text: "Error inesperado al cambiar contraseña", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded p-8 mt-12">
      <h2 className="text-2xl font-medium mb-6 text-center">Cambiar Contraseña</h2>
      
      {message.text && (
        <div className={`p-4 mb-6 rounded ${message.type === 'error' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-green-50 text-green-700 border-green-200'} border`}>
          {message.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div>
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
            Contraseña Actual
          </label>
          <input
            type="password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            className="w-full p-3 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
            Nueva Contraseña
          </label>
          <input
            type="password"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            className="w-full p-3 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent"
            required
          />
          <p className="text-xs text-zinc-500 mt-2">
            Debe tener al menos 8 caracteres, una mayúscula, un número y un símbolo especial (@$!%*?&).
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
            Confirmar Nueva Contraseña
          </label>
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="w-full p-3 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent"
            required
          />
        </div>

        <button 
          type="submit" 
          disabled={loading}
          className="mt-4 w-full py-3 bg-brand dark:bg-zinc-100 text-white dark:text-zinc-900 font-medium rounded hover:bg-brand-hover dark:hover:bg-zinc-200 disabled:opacity-50 transition-colors"
        >
          {loading ? "Actualizando..." : "Actualizar Contraseña"}
        </button>
      </form>
    </div>
  );
}
