"use server";

import { getDb } from "@/lib/db";
import { getUserInfo } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { getCandidates as grpcGetCandidates } from "@/lib/grpc-client";

export type Candidate = {
  id: string;
  name: string;
  party: string;
  description: string | null;
  image_url: string | null;
  citizen_ci: string | null;
};

export type ElectionRow = {
  id: number;
  name: string;
  start_time: string;
  end_time: string;
  is_active: boolean;
};

export async function requireAdmin() {
  const user = await getUserInfo();
  if (!user || user.role !== "admin") {
    throw new Error("No autorizado");
  }
  return user;
}

function toIso(value: unknown): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

function revalidateAll() {
  revalidatePath("/dashboard");
  revalidatePath("/results");
  revalidatePath("/dashboard/admin/election");
  revalidatePath("/dashboard/admin/voted-users");
}

export async function fetchElections(): Promise<ElectionRow[]> {
  const pool = getDb();
  const res = await pool.query(
    `SELECT id, name, start_time, end_time, is_active
     FROM elections
     ORDER BY start_time DESC, id DESC`
  );
  return res.rows.map((r) => ({
    id: r.id,
    name: r.name,
    start_time: toIso(r.start_time),
    end_time: toIso(r.end_time),
    is_active: r.is_active,
  }));
}

export async function fetchElectionCandidates(electionId: number): Promise<Candidate[]> {
  const res = await grpcGetCandidates(electionId);
  return res.candidates.map((c) => ({
    ...c,
    description: c.description || null,
    image_url: c.image_url || null,
    citizen_ci: c.citizen_ci || null,
  }));
}

export async function fetchAllCandidates(): Promise<
  { id: string; name: string; citizen_ci: string | null; image_url: string | null }[]
> {
  const res = await grpcGetCandidates(0);
  return res.candidates.map((c) => ({
    id: c.id,
    name: c.name,
    citizen_ci: c.citizen_ci || null,
    image_url: c.image_url || null,
  }));
}

export async function createElection(
  name: string,
  startTime: string,
  endTime: string
): Promise<{ success: boolean; message: string; id?: number }> {
  try {
    const user = await requireAdmin();
    const pool = getDb();

    if (!name.trim()) {
      return { success: false, message: "Debes indicar el nombre de la elección" };
    }
    const start = new Date(startTime);
    const end = new Date(endTime);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return { success: false, message: "Fechas inválidas" };
    }
    if (end <= start) {
      return { success: false, message: "La fecha de fin debe ser posterior al inicio" };
    }

    // Las elecciones se crean inactivas: el admin las activa cuando corresponda.
    const res = await pool.query(
      `INSERT INTO elections (name, start_time, end_time, is_active, created_by)
       VALUES ($1, $2, $3, FALSE, $4)
       RETURNING id`,
      [name.trim(), start.toISOString(), end.toISOString(), user.ci]
    );

    revalidateAll();
    return {
      success: true,
      message: `Elección "${name.trim()}" creada (inactiva)`,
      id: res.rows[0].id,
    };
  } catch (error: unknown) {
    console.error(error);
    const msg = error instanceof Error ? error.message : "Error al crear la elección";
    return { success: false, message: msg };
  }
}

export async function setElectionActive(
  electionId: number,
  active: boolean
): Promise<{ success: boolean; message: string }> {
  try {
    await requireAdmin();
    const pool = getDb();

    await pool.query("UPDATE elections SET is_active = $2 WHERE id = $1", [
      electionId,
      active,
    ]);

    revalidateAll();
    return { success: true, message: active ? "Elección activada" : "Elección desactivada" };
  } catch (error: unknown) {
    console.error(error);
    const msg = error instanceof Error ? error.message : "Error al cambiar el estado";
    return { success: false, message: msg };
  }
}

export async function deleteElection(
  electionId: number
): Promise<{ success: boolean; message: string }> {
  try {
    await requireAdmin();
    const pool = getDb();

    await pool.query("DELETE FROM elections WHERE id = $1", [electionId]);

    revalidateAll();
    return { success: true, message: "Elección eliminada" };
  } catch (error: unknown) {
    console.error(error);
    const msg = error instanceof Error ? error.message : "Error al eliminar la elección";
    return { success: false, message: msg };
  }
}

export async function linkCandidate(
  electionId: number,
  candidateId: string,
  party: string
): Promise<{ success: boolean; message: string }> {
  try {
    await requireAdmin();
    const pool = getDb();

    await pool.query(
      `INSERT INTO election_candidates (election_id, candidate_id, party)
       VALUES ($1, $2, $3)
       ON CONFLICT (election_id, candidate_id)
       DO UPDATE SET party = EXCLUDED.party`,
      [electionId, candidateId, party || ""]
    );

    revalidateAll();
    return { success: true, message: "Candidato asignado a la elección" };
  } catch (error: unknown) {
    console.error(error);
    const msg = error instanceof Error ? error.message : "Error al asignar el candidato";
    return { success: false, message: msg };
  }
}

export async function unlinkCandidate(
  electionId: number,
  candidateId: string
): Promise<{ success: boolean; message: string }> {
  try {
    await requireAdmin();
    const pool = getDb();

    await pool.query(
      "DELETE FROM election_candidates WHERE election_id = $1 AND candidate_id = $2",
      [electionId, candidateId]
    );

    revalidateAll();
    return { success: true, message: "Candidato removido de la elección" };
  } catch (error: unknown) {
    console.error(error);
    const msg = error instanceof Error ? error.message : "Error al remover el candidato";
    return { success: false, message: msg };
  }
}