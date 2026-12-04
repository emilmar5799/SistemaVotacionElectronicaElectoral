"use server";

import { getDb } from "@/lib/db";
import { getUserInfo } from "@/lib/auth";

export async function changePassword(current: string, newPass: string, confirm: string) {
  const user = await getUserInfo();
  if (!user) {
    return { success: false, message: "No autorizado" };
  }

  if (newPass !== confirm) {
    return { success: false, message: "Las contraseñas nuevas no coinciden" };
  }

  // Validación estricta de seguridad
  const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
  if (!regex.test(newPass)) {
    return { 
      success: false, 
      message: "La contraseña debe tener al menos 8 caracteres, una mayúscula, un número y un símbolo especial." 
    };
  }

  const pool = getDb();

  try {
    // Verificar contraseña actual (en un entorno real usaríamos bcrypt)
    const checkRes = await pool.query('SELECT password_hash FROM mock_citizens WHERE ci = $1', [user.ci]);
    
    if (checkRes.rows.length === 0 || checkRes.rows[0].password_hash !== current) {
      return { success: false, message: "La contraseña actual es incorrecta" };
    }

    // Actualizar contraseña (en entorno real usar bcrypt hash)
    await pool.query('UPDATE mock_citizens SET password_hash = $1 WHERE ci = $2', [newPass, user.ci]);
    return { success: true, message: "Contraseña actualizada exitosamente" };
  } catch (error) {
    console.error(error);
    return { success: false, message: "Ocurrió un error al actualizar la contraseña" };
  }
}
