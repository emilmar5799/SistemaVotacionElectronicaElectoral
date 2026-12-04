"use server";

import { getDb } from "@/lib/db";
import { getUserInfo } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { getCandidates as grpcGetCandidates } from "@/lib/grpc-client";

export type Candidate = {
  id: string;
  name: string;
  description: string | null;
};

export async function requireAdmin() {
  const user = await getUserInfo();
  if (!user || user.role !== "admin") {
    throw new Error("No autorizado");
  }
  return user;
}

function revalidateAll() {
  revalidatePath("/dashboard/admin/candidates");
  revalidatePath("/dashboard/admin/election");
}

export async function fetchCandidates(): Promise<Candidate[]> {
  const res = await grpcGetCandidates(0);
  return res.candidates.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description || null,
  }));
}

export async function registerCandidate(
  name: string,
  description: string
): Promise<{ success: boolean; message: string }> {
  try {
    await requireAdmin();
    const pool = getDb();

    if (!name.trim()) {
      return { success: false, message: "El nombre del candidato es obligatorio" };
    }

    const id = crypto.randomUUID();
    await pool.query(
      `INSERT INTO candidates (id, name, description)
       VALUES ($1, $2, $3)`,
      [id, name.trim(), description || null]
    );

    revalidateAll();
    return { success: true, message: `Candidato "${name.trim()}" registrado correctamente` };
  } catch (error: unknown) {
    console.error(error);
    const msg = error instanceof Error ? error.message : "Error al registrar el candidato";
    return { success: false, message: msg };
  }
}

export async function deleteCandidate(
  id: string
): Promise<{ success: boolean; message: string }> {
  try {
    await requireAdmin();
    const pool = getDb();

    await pool.query("DELETE FROM candidates WHERE id = $1", [id]);

    revalidateAll();
    return { success: true, message: "Candidato eliminado" };
  } catch (error: unknown) {
    console.error(error);
    const msg = error instanceof Error ? error.message : "Error al eliminar el candidato";
    return { success: false, message: msg };
  }
}