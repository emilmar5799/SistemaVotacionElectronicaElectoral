"use server";

import { getDb } from "@/lib/db";
import { getUserInfo } from "@/lib/auth";

export async function searchUsers(query: string) {
  const user = await getUserInfo();
  if (!user || user.role !== "admin") {
    throw new Error("No autorizado");
  }

  const pool = getDb();
  
  // Buscar por nombre (ignorando mayúsculas) o por CI
  const res = await pool.query(`
    SELECT c.ci, c.full_name as name,
           c.precinct_id,
           l.name as locality, ep.name as precinct,
           m.name as municipality,
           p.name as province,
           d.name as department,
           co.name as country,
           r.name as role, r.id as role_id
    FROM mock_citizens c
    JOIN role r ON c.role_id = r.id
    LEFT JOIN municipalities m ON c.municipality_id = m.id
    LEFT JOIN electoral_precincts ep ON ep.id = c.precinct_id
    LEFT JOIN localities l ON l.id = ep.locality_id
    LEFT JOIN provinces p ON m.province_id = p.id
    LEFT JOIN departments d ON p.department_id = d.id
    LEFT JOIN countries co ON d.country_id = co.id
    WHERE c.full_name ILIKE $1 OR c.ci ILIKE $1
    ORDER BY c.full_name ASC
    LIMIT 50
  `, [`%${query}%`]);

  return res.rows;
}

export async function getPrecinctOptions() {
  const user = await getUserInfo();
  if (!user || user.role !== "admin") throw new Error("No autorizado");
  const res = await getDb().query<{
    id: number; name: string; locality: string; municipality: string; department: string;
  }>(`SELECT ep.id, ep.name, l.name AS locality, m.name AS municipality, d.name AS department
      FROM electoral_precincts ep
      JOIN localities l ON l.id = ep.locality_id
      JOIN municipalities m ON m.id = l.municipality_id
      JOIN provinces p ON p.id = m.province_id
      JOIN departments d ON d.id = p.department_id
      ORDER BY d.name, m.name, l.name, ep.name`);
  return res.rows;
}

export async function assignUserPrecinct(ci: string, precinctId: number | null) {
  const user = await getUserInfo();
  if (!user || user.role !== "admin") return { success: false, message: "No autorizado" };
  if (!ci || (precinctId !== null && (!Number.isSafeInteger(precinctId) || precinctId <= 0))) {
    return { success: false, message: "Recinto inválido" };
  }
  try {
    const result = await getDb().query(
      `UPDATE mock_citizens c SET precinct_id = $2,
         municipality_id = CASE WHEN $2::integer IS NULL THEN c.municipality_id
           ELSE (SELECT l.municipality_id FROM electoral_precincts ep
                 JOIN localities l ON l.id = ep.locality_id WHERE ep.id = $2) END
       WHERE c.ci = $1 AND ($2::integer IS NULL OR EXISTS
         (SELECT 1 FROM electoral_precincts WHERE id = $2)) RETURNING c.ci`,
      [ci, precinctId]
    );
    return result.rowCount
      ? { success: true, message: "Recinto del elector actualizado." }
      : { success: false, message: "Elector o recinto inexistente." };
  } catch {
    return { success: false, message: "No se pudo actualizar el recinto." };
  }
}

export async function updateUserRole(ci: string, newRoleName: string) {
  const user = await getUserInfo();
  if (!user || user.role !== "admin") {
    return { success: false, message: "No autorizado" };
  }

  const pool = getDb();

  try {
    // Primero, obtener el id del rol por nombre
    const roleRes = await pool.query('SELECT id FROM role WHERE name = $1', [newRoleName]);
    if (roleRes.rows.length === 0) {
      return { success: false, message: "Rol inválido" };
    }
    const roleId = roleRes.rows[0].id;

    await pool.query('UPDATE mock_citizens SET role_id = $1 WHERE ci = $2', [roleId, ci]);
    return { success: true, message: "Rol actualizado exitosamente" };
  } catch (error) {
    console.error(error);
    return { success: false, message: "Ocurrió un error al actualizar el rol" };
  }
}
