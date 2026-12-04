"use client";

import { useState, useEffect } from "react";
import { searchUsers, updateUserRole, getPrecinctOptions, assignUserPrecinct } from "./actions";

type User = {
  ci: string;
  name: string;
  municipality: string;
  locality: string | null;
  precinct: string | null;
  precinct_id: number | null;
  province: string;
  department: string;
  country: string;
  role: string;
  role_id: number;
};

export default function UserAdmin() {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [precincts, setPrecincts] = useState<Awaited<ReturnType<typeof getPrecinctOptions>>>([]);
  const [message, setMessage] = useState({ text: "", type: "" });

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ text: "", type: "" });
    try {
      const results = await searchUsers(query);
      setUsers(results);
    } catch {
      setMessage({ text: "Error al buscar usuarios", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleRoleChange = async (ci: string, newRole: string) => {
    setMessage({ text: "", type: "" });
    const res = await updateUserRole(ci, newRole);
    if (res.success) {
      setMessage({ text: res.message, type: "success" });
      setUsers(users.map(u => u.ci === ci ? { ...u, role: newRole } : u));
    } else {
      setMessage({ text: res.message, type: "error" });
    }
  };

  const handlePrecinctChange = async (ci: string, id: string) => {
    const result = await assignUserPrecinct(ci, id ? Number(id) : null);
    setMessage({ text: result.message, type: result.success ? "success" : "error" });
    if (result.success) {
      const selected = precincts.find(p => p.id === Number(id));
      setUsers(current => current.map(u => u.ci === ci ? {
        ...u, precinct_id: selected?.id ?? null, precinct: selected?.name ?? null,
        locality: selected?.locality ?? null,
        municipality: selected?.municipality ?? u.municipality,
        department: selected?.department ?? u.department,
      } : u));
    }
  };

  // Cargar usuarios vacíos al inicio
  useEffect(() => {
    searchUsers("").then(setUsers).catch(console.error);
    getPrecinctOptions().then(setPrecincts).catch(console.error);
  }, []);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded p-8">
      <h2 className="text-2xl font-medium mb-6">Administrador de Usuarios</h2>
      <p className="text-sm text-zinc-500 mb-4">Crea localidades y recintos en <a className="underline" href="/dashboard/admin/locations">Ubicación electoral</a> antes de asignarlos.</p>
      
      <form onSubmit={handleSearch} className="mb-8 flex gap-4">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por Nombre o Carnet de Identidad..."
          className="flex-1 p-3 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent"
        />
        <button 
          type="submit" 
          disabled={loading}
          className="px-6 py-3 bg-brand dark:bg-zinc-100 text-white dark:text-zinc-900 font-medium rounded hover:bg-brand-hover dark:hover:bg-zinc-200 disabled:opacity-50 transition-colors"
        >
          {loading ? "Buscando..." : "Buscar"}
        </button>
      </form>

      {message.text && (
        <div className={`p-4 mb-6 rounded ${message.type === 'error' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-green-50 text-green-700 border-green-200'} border`}>
          {message.text}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-200 dark:border-zinc-800">
              <th className="py-3 px-4 font-medium text-zinc-500">CI</th>
              <th className="py-3 px-4 font-medium text-zinc-500">Nombre</th>
              <th className="py-3 px-4 font-medium text-zinc-500">Municipio</th>
              <th className="py-3 px-4 font-medium text-zinc-500">Localidad</th>
              <th className="py-3 px-4 font-medium text-zinc-500">Recinto electoral</th>
              <th className="py-3 px-4 font-medium text-zinc-500">Provincia</th>
              <th className="py-3 px-4 font-medium text-zinc-500">Departamento</th>
              <th className="py-3 px-4 font-medium text-zinc-500">País</th>
              <th className="py-3 px-4 font-medium text-zinc-500">Rol Actual</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.ci} className="border-b border-zinc-100 dark:border-zinc-800/50 hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                <td className="py-3 px-4">{u.ci}</td>
                <td className="py-3 px-4 font-medium">{u.name}</td>
                <td className="py-3 px-4 text-zinc-500">{u.municipality || "-"}</td>
                <td className="py-3 px-4 text-zinc-500">{u.locality || "-"}</td>
                <td className="py-3 px-4">
                  <select aria-label={`Recinto electoral de ${u.name}`} value={u.precinct_id ?? ""}
                    onChange={e => void handlePrecinctChange(u.ci, e.target.value)}
                    className="p-2 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent text-sm max-w-56">
                    <option value="">Sin asignar</option>
                    {precincts.map(p => <option key={p.id} value={p.id}>{p.department} · {p.municipality} · {p.locality} · {p.name}</option>)}
                  </select>
                </td>
                <td className="py-3 px-4 text-zinc-500">{u.province || "-"}</td>
                <td className="py-3 px-4 text-zinc-500">{u.department || "-"}</td>
                <td className="py-3 px-4 text-zinc-500">{u.country || "-"}</td>
                <td className="py-3 px-4">
                  <select
                    value={u.role}
                    onChange={(e) => handleRoleChange(u.ci, e.target.value)}
                    className="p-2 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent text-sm"
                  >
                    <option value="voter">Votante</option>
                    <option value="electoralJury">Jurado Electoral</option>
                    <option value="admin">Administrador</option>
                  </select>
                </td>
              </tr>
            ))}
            {users.length === 0 && !loading && (
              <tr>
                <td colSpan={9} className="py-8 text-center text-zinc-500">
                  No se encontraron usuarios
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
