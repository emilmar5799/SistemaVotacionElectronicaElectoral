"use client";

import { useEffect, useRef, useState } from "react";
import {
  registerCandidateAction,
  updateCandidateAction,
  deleteCandidate,
  fetchCandidates,
  searchPadronCitizens,
} from "./actions";
import type { Candidate, PadronCitizen } from "./actions";

function CandidateAvatar({
  name,
  imageUrl,
  size = "md",
}: {
  name: string;
  imageUrl: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const dims =
    size === "lg"
      ? "w-20 h-20 text-2xl"
      : size === "sm"
      ? "w-10 h-10 text-sm"
      : "w-14 h-14 text-lg";

  if (imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imageUrl}
        alt={name}
        className={`${dims} rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0 bg-zinc-100 dark:bg-zinc-800`}
      />
    );
  }

  return (
    <div
      className={`${dims} rounded-full bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center font-medium text-zinc-700 dark:text-zinc-200 shrink-0`}
    >
      {(name.trim().charAt(0) || "?").toUpperCase()}
    </div>
  );
}

export default function CandidatesAdmin({
  initialCandidates,
}: {
  initialCandidates: Candidate[];
}) {
  const [candidates, setCandidates] = useState<Candidate[]>(initialCandidates);
  const [message, setMessage] = useState({ text: "", type: "" });

  // Search empadronados state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<PadronCitizen[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedCitizen, setSelectedCitizen] = useState<PadronCitizen | null>(null);

  // Registration fields
  const [candDesc, setCandDesc] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Inline edit state for existing candidates
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState("");
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [editImagePreview, setEditImagePreview] = useState<string | null>(null);
  const [editRemoveImage, setEditRemoveImage] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const showMsg = (text: string, type: string) =>
    setMessage({ text, type: type === "error" ? "error" : "success" });

  const runSearch = async (q: string) => {
    setSearching(true);
    try {
      const results = await searchPadronCitizens(q);
      setSearchResults(results);
      setHasSearched(true);
    } catch {
      showMsg("Error al buscar en el padrón electoral", "error");
    } finally {
      setSearching(false);
    }
  };

  // Debounced live search when typing while no citizen is selected
  useEffect(() => {
    if (selectedCitizen) return;
    const timer = setTimeout(() => {
      void runSearch(searchQuery);
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, selectedCitizen]);

  // Clean up object URLs on unmount/change
  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  useEffect(() => {
    return () => {
      if (editImagePreview && editImagePreview.startsWith("blob:")) {
        URL.revokeObjectURL(editImagePreview);
      }
    };
  }, [editImagePreview]);

  const refresh = async () => {
    const updated = await fetchCandidates();
    setCandidates(updated);
    if (!selectedCitizen) {
      void runSearch(searchQuery);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    if (!file) {
      setImageFile(null);
      setImagePreview(null);
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const clearSelectedImage = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCitizen) {
      showMsg("Busca y selecciona primero a un ciudadano empadronado.", "error");
      return;
    }

    setSubmitting(true);
    setMessage({ text: "", type: "" });
    try {
      const formData = new FormData();
      formData.set("citizen_ci", selectedCitizen.ci);
      formData.set("description", candDesc);
      if (imageFile) {
        formData.set("image", imageFile);
      }

      const res = await registerCandidateAction(formData);
      showMsg(res.message, res.success ? "success" : "error");
      if (res.success) {
        setSelectedCitizen(null);
        setCandDesc("");
        clearSelectedImage();
        setSearchQuery("");
        await refresh();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const startEditing = (c: Candidate) => {
    setEditingId(c.id);
    setEditDesc(c.description ?? "");
    setEditImageFile(null);
    setEditImagePreview(c.image_url);
    setEditRemoveImage(false);
  };

  const cancelEditing = () => {
    if (editImagePreview && editImagePreview.startsWith("blob:")) {
      URL.revokeObjectURL(editImagePreview);
    }
    setEditingId(null);
    setEditImageFile(null);
    setEditImagePreview(null);
    setEditRemoveImage(false);
  };

  const handleEditImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (editImagePreview && editImagePreview.startsWith("blob:")) {
      URL.revokeObjectURL(editImagePreview);
    }
    if (!file) return;
    setEditImageFile(file);
    setEditImagePreview(URL.createObjectURL(file));
    setEditRemoveImage(false);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    setSavingEdit(true);
    setMessage({ text: "", type: "" });
    try {
      const formData = new FormData();
      formData.set("id", editingId);
      formData.set("description", editDesc);
      formData.set("remove_image", editRemoveImage ? "true" : "false");
      if (editImageFile) {
        formData.set("image", editImageFile);
      }
      const res = await updateCandidateAction(formData);
      showMsg(res.message, res.success ? "success" : "error");
      if (res.success) {
        cancelEditing();
        await refresh();
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (c: Candidate) => {
    if (!confirm(`¿Eliminar al candidato "${c.name}"?`)) return;
    const res = await deleteCandidate(c.id);
    showMsg(res.message, res.success ? "success" : "error");
    if (res.success) {
      setCandidates((prev) => prev.filter((item) => item.id !== c.id));
      if (editingId === c.id) cancelEditing();
      if (!selectedCitizen) void runSearch(searchQuery);
    }
  };

  return (
    <div className="space-y-8">
      {message.text && (
        <div
          className={`p-4 rounded border ${
            message.type === "error"
              ? "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800"
              : "bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800"
          }`}
        >
          {message.text}
        </div>
      )}

      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded p-8">
        <h2 className="text-2xl font-medium mb-2">Registrar Candidato</h2>
        <p className="text-sm text-zinc-500 mb-6">
          Todo candidato debe estar registrado en el padrón electoral. Búscalo por su nombre o
          Carnet de Identidad (CI), adjunta su fotografía y añade su propuesta si corresponde.
        </p>

        {!selectedCitizen ? (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300">
                1. Buscar ciudadano en el padrón electoral
              </label>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="flex-1 p-3 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent"
                  placeholder="Escribe el nombre completo o número de CI..."
                />
                <button
                  type="button"
                  onClick={() => void runSearch(searchQuery)}
                  disabled={searching}
                  className="px-5 py-3 border border-zinc-300 dark:border-zinc-700 rounded font-medium text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50 transition-colors"
                >
                  {searching ? "Buscando..." : "Buscar"}
                </button>
              </div>
            </div>

            <div className="border border-zinc-200 dark:border-zinc-800 rounded divide-y divide-zinc-100 dark:divide-zinc-800 max-h-72 overflow-y-auto">
              {searching && searchResults.length === 0 ? (
                <p className="p-4 text-sm text-zinc-500">Consultando padrón electoral...</p>
              ) : searchResults.length === 0 && hasSearched ? (
                <p className="p-4 text-sm text-zinc-500">
                  No se encontraron ciudadanos empadronados con ese criterio.
                </p>
              ) : (
                searchResults.map((citizen) => {
                  const locationParts = [
                    citizen.department,
                    citizen.municipality,
                    citizen.precinct,
                  ].filter(Boolean);
                  return (
                    <div
                      key={citizen.ci}
                      className="p-3.5 flex items-center justify-between gap-4 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium">{citizen.name}</span>
                          <span className="text-xs font-mono px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                            CI: {citizen.ci}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500 mt-0.5 truncate">
                          {locationParts.length > 0
                            ? locationParts.join(" · ")
                            : "Ubicación electoral sin asignar"}
                        </p>
                      </div>

                      {citizen.is_candidate ? (
                        <span className="text-xs px-2.5 py-1 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-500 shrink-0">
                          Ya es candidato
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSelectedCitizen(citizen)}
                          className="px-3.5 py-1.5 rounded text-sm font-medium bg-brand dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-brand-hover dark:hover:bg-zinc-200 shrink-0 transition-colors"
                        >
                          Seleccionar
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleRegister} className="space-y-6">
            <div className="p-4 rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-4">
                <CandidateAvatar name={selectedCitizen.name} imageUrl={imagePreview} size="md" />
                <div>
                  <p className="text-xs uppercase tracking-wide text-zinc-500 font-medium">
                    Ciudadano empadronado seleccionado
                  </p>
                  <p className="text-lg font-medium">{selectedCitizen.name}</p>
                  <p className="text-sm text-zinc-500">
                    CI: <span className="font-mono">{selectedCitizen.ci}</span>
                    {selectedCitizen.department ? ` · ${selectedCitizen.department}` : ""}
                    {selectedCitizen.municipality ? ` (${selectedCitizen.municipality})` : ""}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedCitizen(null);
                  clearSelectedImage();
                }}
                className="px-3 py-1.5 border border-zinc-300 dark:border-zinc-700 rounded text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                Cambiar ciudadano
              </button>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300">
                Fotografía del candidato (opcional)
              </label>
              <div className="flex items-center gap-4 flex-wrap">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleImageChange}
                  className="block text-sm text-zinc-600 dark:text-zinc-300 file:mr-4 file:py-2 file:px-4 file:rounded file:border file:border-zinc-300 dark:file:border-zinc-700 file:text-sm file:font-medium file:bg-zinc-50 dark:file:bg-zinc-800 file:text-zinc-700 dark:file:text-zinc-200 hover:file:bg-zinc-100 dark:hover:file:bg-zinc-700"
                />
                {imageFile && (
                  <button
                    type="button"
                    onClick={clearSelectedImage}
                    className="text-xs text-red-600 dark:text-red-400 hover:underline"
                  >
                    Quitar imagen
                  </button>
                )}
              </div>
              <p className="text-xs text-zinc-500 mt-1.5">
                Formatos permitidos: JPG, PNG, WebP o GIF (máx. 5 MB). Se almacena en Supabase Storage.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300">
                Descripción / Propuesta electoral (opcional)
              </label>
              <textarea
                value={candDesc}
                onChange={(e) => setCandDesc(e.target.value)}
                rows={3}
                className="w-full p-3 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent resize-y"
                placeholder="Propuesta electoral, plan de trabajo o semblanza del candidato..."
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 bg-brand dark:bg-zinc-100 text-white dark:text-zinc-900 font-medium rounded hover:bg-brand-hover dark:hover:bg-zinc-200 disabled:opacity-50 transition-colors"
              >
                {submitting ? "Registrando..." : "Registrar Candidato"}
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded p-8">
        <h2 className="text-2xl font-medium mb-2">Candidatos Registrados</h2>
        <p className="text-sm text-zinc-500 mb-6">
          El partido/agrupación se asigna por elección desde{" "}
          <span className="font-medium">Administración Electoral</span>.
        </p>
        {candidates.length === 0 ? (
          <p className="text-zinc-500">No hay candidatos registrados.</p>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {candidates.map((c) => (
              <li key={c.id} className="py-4">
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div className="flex items-center gap-4 min-w-0">
                    <CandidateAvatar name={c.name} imageUrl={c.image_url} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-medium">{c.name}</p>
                        {c.citizen_ci && (
                          <span className="text-xs font-mono px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                            CI: {c.citizen_ci}
                          </span>
                        )}
                      </div>
                      {c.description ? (
                        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                          {c.description}
                        </p>
                      ) : (
                        <p className="text-xs text-zinc-400 mt-1 italic">Sin propuesta registrada</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => (editingId === c.id ? cancelEditing() : startEditing(c))}
                      className="px-3 py-1.5 border border-zinc-300 dark:border-zinc-700 rounded text-sm text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      {editingId === c.id ? "Cancelar" : "Editar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(c)}
                      className="px-3 py-1.5 border border-red-300 dark:border-red-800 rounded text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>

                {editingId === c.id && (
                  <form
                    onSubmit={handleSaveEdit}
                    className="mt-4 p-4 rounded bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 space-y-4"
                  >
                    <div className="flex items-center gap-4 flex-wrap">
                      <CandidateAvatar
                        name={c.name}
                        imageUrl={editRemoveImage ? null : editImagePreview}
                        size="md"
                      />
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                          Actualizar fotografía
                        </label>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          onChange={handleEditImageChange}
                          className="block text-xs text-zinc-600 dark:text-zinc-300 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border file:border-zinc-300 dark:file:border-zinc-700 file:text-xs file:font-medium file:bg-white dark:file:bg-zinc-800"
                        />
                        {editImagePreview && !editRemoveImage && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditImageFile(null);
                              setEditRemoveImage(true);
                            }}
                            className="text-xs text-red-600 dark:text-red-400 hover:underline"
                          >
                            Eliminar fotografía actual
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-300">
                        Descripción / Propuesta electoral
                      </label>
                      <textarea
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        rows={3}
                        className="w-full p-2.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm resize-y"
                        placeholder="Propuesta electoral o semblanza..."
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={savingEdit}
                        className="px-4 py-2 bg-brand dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium rounded hover:bg-brand-hover dark:hover:bg-zinc-200 disabled:opacity-50 transition-colors"
                      >
                        {savingEdit ? "Guardando..." : "Guardar cambios"}
                      </button>
                      <button
                        type="button"
                        onClick={cancelEditing}
                        className="px-4 py-2 border border-zinc-300 dark:border-zinc-700 text-sm rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
