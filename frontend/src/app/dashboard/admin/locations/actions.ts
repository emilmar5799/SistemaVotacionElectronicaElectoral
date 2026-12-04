"use server";

import { getUserInfo } from "@/lib/auth";
import { getDb } from "@/lib/db";

async function requireAdmin() {
  const user = await getUserInfo();
  if (!user || user.role !== "admin") throw new Error("No autorizado");
}

export type Department = { id: number; name: string };
export type Municipality = { id: number; name: string; department_id: number; province: string };
export type Locality = { id: number; name: string; municipality_id: number };
export type Precinct = { id: number; name: string; locality_id: number };

export async function getLocations() {
  await requireAdmin();
  const db = getDb();
  const [departments, municipalities, localities, precincts] = await Promise.all([
    db.query<Department>("SELECT id, name FROM departments ORDER BY name"),
    db.query<Municipality>(`SELECT m.id, m.name, p.department_id, p.name AS province
      FROM municipalities m JOIN provinces p ON p.id = m.province_id ORDER BY m.name, p.name`),
    db.query<Locality>("SELECT id, name, municipality_id FROM localities ORDER BY name"),
    db.query<Precinct>("SELECT id, name, locality_id FROM electoral_precincts ORDER BY name"),
  ]);
  return {
    departments: departments.rows,
    municipalities: municipalities.rows,
    localities: localities.rows,
    precincts: precincts.rows,
  };
}

function validId(id: number) {
  return Number.isSafeInteger(id) && id > 0;
}

function validName(name: string, max: number) {
  return typeof name === "string" && name.trim().length > 0 && name.trim().length <= max;
}

export async function createLocality(municipalityId: number, name: string) {
  await requireAdmin();
  if (!validId(municipalityId) || !validName(name, 120)) {
    return { success: false, message: "Selecciona un municipio y escribe una localidad válida." };
  }
  try {
    const result = await getDb().query(
      `INSERT INTO localities (municipality_id, name)
       SELECT id, $2 FROM municipalities WHERE id = $1
       ON CONFLICT (municipality_id, name) DO NOTHING RETURNING id`,
      [municipalityId, name.trim()]
    );
    return result.rowCount
      ? { success: true, message: "Localidad creada." }
      : { success: false, message: "Municipio inexistente o localidad duplicada." };
  } catch {
    return { success: false, message: "No se pudo crear la localidad." };
  }
}

export async function createPrecinct(localityId: number, name: string) {
  await requireAdmin();
  if (!validId(localityId) || !validName(name, 150)) {
    return { success: false, message: "Selecciona una localidad y escribe un recinto válido." };
  }
  try {
    const result = await getDb().query(
      `INSERT INTO electoral_precincts (locality_id, name)
       SELECT id, $2 FROM localities WHERE id = $1
       ON CONFLICT (locality_id, name) DO NOTHING RETURNING id`,
      [localityId, name.trim()]
    );
    return result.rowCount
      ? { success: true, message: "Recinto electoral creado." }
      : { success: false, message: "Localidad inexistente o recinto duplicado." };
  } catch {
    return { success: false, message: "No se pudo crear el recinto electoral." };
  }
}

export async function renameLocation(kind: "locality" | "precinct", id: number, name: string) {
  await requireAdmin();
  if (!validId(id) || !validName(name, kind === "locality" ? 120 : 150)) {
    return { success: false, message: "Nombre inválido." };
  }
  const table = kind === "locality" ? "localities" : "electoral_precincts";
  try {
    const result = await getDb().query(`UPDATE ${table} SET name = $2 WHERE id = $1 RETURNING id`, [id, name.trim()]);
    return result.rowCount
      ? { success: true, message: "Nombre actualizado." }
      : { success: false, message: "Registro inexistente." };
  } catch {
    return { success: false, message: "No se pudo actualizar; puede existir otro registro con ese nombre." };
  }
}

export async function deleteLocation(kind: "locality" | "precinct", id: number) {
  await requireAdmin();
  if (!validId(id)) return { success: false, message: "Registro inválido." };
  const table = kind === "locality" ? "localities" : "electoral_precincts";
  try {
    const result = await getDb().query(`DELETE FROM ${table} WHERE id = $1 RETURNING id`, [id]);
    return result.rowCount
      ? { success: true, message: "Registro eliminado." }
      : { success: false, message: "Registro inexistente." };
  } catch {
    return { success: false, message: "No se puede eliminar: hay recintos o electores asociados." };
  }
}
