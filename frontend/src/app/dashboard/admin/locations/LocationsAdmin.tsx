"use client";

import { useState } from "react";
import { createLocality, createPrecinct, getLocations, renameLocation, deleteLocation } from "./actions";
import { importPadronAction } from "./import-actions";
import type { ImportSummary } from "@/lib/padron-import";

type Locations = Awaited<ReturnType<typeof getLocations>>;

export default function LocationsAdmin({ initial }: { initial: Locations }) {
  const [data, setData] = useState(initial);
  const [department, setDepartment] = useState("");
  const [municipality, setMunicipality] = useState("");
  const [locality, setLocality] = useState("");
  const [localityName, setLocalityName] = useState("");
  const [precinctName, setPrecinctName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [importResult, setImportResult] = useState<ImportSummary | null>(null);

  async function upload(form: FormData) {
    setBusy(true);
    setImportResult(null);
    try {
      const result = await importPadronAction(form);
      setImportResult(result);
      setData(await getLocations());
      setMessage(`Importación completa: ${result.inserted} nuevos, ${result.updated} actualizados, ${result.errors.length} rechazados.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Error al importar el padrón.");
    } finally {
      setBusy(false);
    }
  }

  function downloadCredentials() {
    if (!importResult) return;
    const csv = ["CI,CONTRASEÑA", ...importResult.credentials.map(row => `${row.ci},${row.password}`)].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "credenciales-nuevos-electores.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function rename(kind: "locality" | "precinct", id: number, current: string) {
    const next = window.prompt("Nuevo nombre:", current);
    if (next !== null && next.trim() !== current) await save(() => renameLocation(kind, id, next));
  }

  async function remove(kind: "locality" | "precinct", id: number) {
    if (!window.confirm("¿Eliminar este registro? Solo es posible si no tiene registros asociados.")) return;
    await save(() => deleteLocation(kind, id));
  }

  const municipalities = data.municipalities.filter(m => m.department_id === Number(department));
  const localities = data.localities.filter(l => l.municipality_id === Number(municipality));
  const precincts = data.precincts.filter(p => p.locality_id === Number(locality));

  async function save(action: () => Promise<{ success: boolean; message: string }>) {
    setBusy(true);
    try {
      const result = await action();
      setMessage(result.message);
      if (result.success) setData(await getLocations());
    } catch {
      setMessage("No se pudieron guardar los cambios.");
    } finally {
      setBusy(false);
    }
  }

  const input = "p-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 w-full";
  const button = "px-4 py-2 bg-brand dark:bg-zinc-100 text-white dark:text-zinc-900 rounded disabled:opacity-50";

  return (
    <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded p-8 space-y-6">
      <h2 className="text-2xl font-medium">Ubicación electoral</h2>
      <p className="text-sm text-zinc-500">Selecciona departamento y municipio para registrar localidades y sus recintos electorales.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label>Departamento
          <select className={input} value={department} onChange={e => { setDepartment(e.target.value); setMunicipality(""); setLocality(""); }}>
            <option value="">Selecciona departamento</option>
            {data.departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>
        <label>Municipio
          <select className={input} value={municipality} disabled={!department} onChange={e => { setMunicipality(e.target.value); setLocality(""); }}>
            <option value="">Selecciona municipio</option>
            {municipalities.map(m => <option key={m.id} value={m.id}>{m.name} ({m.province})</option>)}
          </select>
        </label>
      </div>
      <form className="space-y-2" onSubmit={e => { e.preventDefault(); void save(async () => {
        const result = await createLocality(Number(municipality), localityName);
        if (result.success) setLocalityName("");
        return result;
      }); }}>
        <label htmlFor="locality-name">Nueva localidad</label>
        <div className="flex flex-wrap gap-2">
          <input id="locality-name" className={`${input} sm:flex-1`} maxLength={120} required value={localityName} onChange={e => setLocalityName(e.target.value)} placeholder="Ej.: Cercado, Cochabamba" />
          <button className={button} disabled={!municipality || busy}>Agregar localidad</button>
        </div>
      </form>
      <label className="block">Localidad
        <select className={input} value={locality} disabled={!municipality} onChange={e => setLocality(e.target.value)}>
          <option value="">Selecciona localidad</option>
          {localities.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </label>
      {locality && <div className="flex gap-3 text-sm">
        <button type="button" disabled={busy} className="underline" onClick={() => void rename("locality", Number(locality), localities.find(l => l.id === Number(locality))?.name ?? "")}>Renombrar localidad</button>
        <button type="button" disabled={busy} className="underline text-red-600" onClick={() => void remove("locality", Number(locality))}>Eliminar localidad</button>
      </div>}
      <form className="space-y-2" onSubmit={e => { e.preventDefault(); void save(async () => {
        const result = await createPrecinct(Number(locality), precinctName);
        if (result.success) setPrecinctName("");
        return result;
      }); }}>
        <label htmlFor="precinct-name">Nuevo recinto electoral</label>
        <div className="flex flex-wrap gap-2">
          <input id="precinct-name" className={`${input} sm:flex-1`} maxLength={150} required value={precinctName} onChange={e => setPrecinctName(e.target.value)} placeholder="Ej.: Colegio Marista" />
          <button className={button} disabled={!locality || busy}>Agregar recinto</button>
        </div>
      </form>
      {message && <p role="status" className="text-sm">{message}</p>}
      <div className="border-t border-zinc-200 dark:border-zinc-800 pt-6 space-y-3">
        <h3 className="text-lg font-medium">Importar padrón en lote</h3>
        <p className="text-sm text-zinc-500">Carga un JSON (lista o {`{"electores": [...]}`}) o Excel .xlsx. Columnas: CI, Nombre, Departamento, Municipio, Localidad, Recinto; Provincia opcional si el municipio es ambiguo. Los usuarios existentes conservan contraseña y rol.</p>
        <form onSubmit={e => { e.preventDefault(); void upload(new FormData(e.currentTarget)); }} className="flex flex-wrap gap-3 items-center">
          <input type="file" name="file" accept=".json,.xlsx" required className="text-sm" />
          <button className={button} disabled={busy}>Importar archivo</button>
        </form>
        {importResult && <div className="space-y-2 text-sm">
          {importResult.credentials.length > 0 && <button type="button" onClick={downloadCredentials} className="underline">Descargar contraseñas generadas (solo nuevos usuarios)</button>}
          {importResult.errors.length > 0 && <details><summary>Filas rechazadas ({importResult.errors.length})</summary><ul className="list-disc pl-5">{importResult.errors.map((error, index) => <li key={index}>{error}</li>)}</ul></details>}
        </div>}
      </div>
      {locality && <div><h3 className="font-medium mb-2">Recintos en {localities.find(l => l.id === Number(locality))?.name}</h3>
        {precincts.length ? <ul className="space-y-2">{precincts.map(p => <li key={p.id} className="flex flex-wrap items-center gap-3">
          <span>{p.name}</span>
          <button type="button" disabled={busy} className="text-sm underline" onClick={() => void rename("precinct", p.id, p.name)}>Renombrar</button>
          <button type="button" disabled={busy} className="text-sm underline text-red-600" onClick={() => void remove("precinct", p.id)}>Eliminar</button>
        </li>)}</ul> : <p className="text-zinc-500">Aún no hay recintos registrados.</p>}
      </div>}
    </section>
  );
}
