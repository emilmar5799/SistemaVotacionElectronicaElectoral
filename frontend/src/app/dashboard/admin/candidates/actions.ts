"use server";

import { getDb } from "@/lib/db";
import { getUserInfo } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { getCandidates as grpcGetCandidates } from "@/lib/grpc-client";
import {
  uploadCandidateImage,
  deleteCandidateImageByUrl,
} from "@/lib/supabase-storage";

export type Candidate = {
  id: string;
  citizen_ci: string | null;
  name: string;
  description: string | null;
  image_url: string | null;
};

export type PadronCitizen = {
  ci: string;
  name: string;
  department: string | null;
  municipality: string | null;
  locality: string | null;
  precinct: string | null;
  is_candidate: boolean;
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
  revalidatePath("/dashboard");
  revalidatePath("/results");
}

export async function fetchCandidates(): Promise<Candidate[]> {
  const res = await grpcGetCandidates(0);
  return res.candidates.map((c) => ({
    id: c.id,
    citizen_ci: c.citizen_ci || null,
    name: c.name,
    description: c.description || null,
    image_url: c.image_url || null,
  }));
}

export async function searchPadronCitizens(query: string): Promise<PadronCitizen[]> {
  await requireAdmin();
  const pool = getDb();
  const trimmed = query.trim();

  const res = await pool.query<PadronCitizen>(
    `SELECT c.ci,
            c.full_name AS name,
            d.name AS department,
            m.name AS municipality,
            l.name AS locality,
            ep.name AS precinct,
            EXISTS (
              SELECT 1 FROM candidates cand WHERE cand.citizen_ci = c.ci
            ) AS is_candidate
     FROM mock_citizens c
     LEFT JOIN municipalities m ON m.id = c.municipality_id
     LEFT JOIN provinces p ON p.id = m.province_id
     LEFT JOIN departments d ON d.id = p.department_id
     LEFT JOIN electoral_precincts ep ON ep.id = c.precinct_id
     LEFT JOIN localities l ON l.id = ep.locality_id
     WHERE c.full_name ILIKE $1 OR c.ci ILIKE $1
     ORDER BY is_candidate ASC, c.full_name ASC
     LIMIT 25`,
    [`%${trimmed}%`]
  );

  return res.rows;
}

export async function registerCandidateAction(
  formData: FormData
): Promise<{ success: boolean; message: string }> {
  let uploadedImageUrl: string | null = null;
  try {
    await requireAdmin();
    const pool = getDb();

    const citizenCi = String(formData.get("citizen_ci") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    const imageEntry = formData.get("image");

    if (!citizenCi) {
      return {
        success: false,
        message: "Debes buscar y seleccionar un ciudadano empadronado.",
      };
    }

    const citizenRes = await pool.query<{ ci: string; full_name: string }>(
      "SELECT ci, full_name FROM mock_citizens WHERE ci = $1",
      [citizenCi]
    );
    if (citizenRes.rows.length === 0) {
      return {
        success: false,
        message: "El ciudadano seleccionado no figura en el padrón electoral.",
      };
    }
    const citizen = citizenRes.rows[0];

    const existingRes = await pool.query<{ id: string }>(
      "SELECT id FROM candidates WHERE citizen_ci = $1",
      [citizen.ci]
    );
    if (existingRes.rows.length > 0) {
      return {
        success: false,
        message: `"${citizen.full_name}" (CI ${citizen.ci}) ya está registrado como candidato.`,
      };
    }

    const id = crypto.randomUUID();

    if (imageEntry instanceof File && imageEntry.size > 0) {
      uploadedImageUrl = await uploadCandidateImage(imageEntry, id);
    }

    await pool.query(
      `INSERT INTO candidates (id, citizen_ci, name, description, image_url)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, citizen.ci, citizen.full_name, description || null, uploadedImageUrl]
    );

    revalidateAll();
    return {
      success: true,
      message: `Candidato "${citizen.full_name}" (CI ${citizen.ci}) registrado correctamente.`,
    };
  } catch (error: unknown) {
    if (uploadedImageUrl) {
      await deleteCandidateImageByUrl(uploadedImageUrl);
    }
    console.error(error);
    const msg =
      error instanceof Error ? error.message : "Error al registrar el candidato";
    return { success: false, message: msg };
  }
}

export async function updateCandidateAction(
  formData: FormData
): Promise<{ success: boolean; message: string }> {
  let newUploadedImageUrl: string | null = null;
  try {
    await requireAdmin();
    const pool = getDb();

    const id = String(formData.get("id") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    const removeImage = String(formData.get("remove_image") ?? "") === "true";
    const imageEntry = formData.get("image");

    if (!id) {
      return { success: false, message: "Candidato inválido." };
    }

    const currentRes = await pool.query<{ name: string; image_url: string | null }>(
      "SELECT name, image_url FROM candidates WHERE id = $1",
      [id]
    );
    if (currentRes.rows.length === 0) {
      return { success: false, message: "El candidato no existe." };
    }

    const current = currentRes.rows[0];
    let finalImageUrl = current.image_url;

    if (imageEntry instanceof File && imageEntry.size > 0) {
      newUploadedImageUrl = await uploadCandidateImage(imageEntry, id);
      finalImageUrl = newUploadedImageUrl;
    } else if (removeImage) {
      finalImageUrl = null;
    }

    await pool.query(
      `UPDATE candidates
       SET description = $2,
           image_url = $3
       WHERE id = $1`,
      [id, description || null, finalImageUrl]
    );

    if ((newUploadedImageUrl || removeImage) && current.image_url) {
      await deleteCandidateImageByUrl(current.image_url);
    }

    revalidateAll();
    return {
      success: true,
      message: `Datos de "${current.name}" actualizados correctamente.`,
    };
  } catch (error: unknown) {
    if (newUploadedImageUrl) {
      await deleteCandidateImageByUrl(newUploadedImageUrl);
    }
    console.error(error);
    const msg =
      error instanceof Error ? error.message : "Error al actualizar el candidato";
    return { success: false, message: msg };
  }
}

export async function deleteCandidate(
  id: string
): Promise<{ success: boolean; message: string }> {
  try {
    await requireAdmin();
    const pool = getDb();

    const deleted = await pool.query<{ image_url: string | null }>(
      "DELETE FROM candidates WHERE id = $1 RETURNING image_url",
      [id]
    );

    if (deleted.rows[0]?.image_url) {
      await deleteCandidateImageByUrl(deleted.rows[0].image_url);
    }

    revalidateAll();
    return { success: true, message: "Candidato eliminado" };
  } catch (error: unknown) {
    console.error(error);
    const msg =
      error instanceof Error ? error.message : "Error al eliminar el candidato";
    return { success: false, message: msg };
  }
}
