"use server";

import { getUserInfo } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { parsePadron, importPadron } from "@/lib/padron-import";

export async function importPadronAction(formData: FormData) {
  const user = await getUserInfo();
  if (!user || user.role !== "admin") throw new Error("No autorizado");
  const file = formData.get("file");
  if (!(file instanceof File)) throw new Error("Selecciona un archivo JSON o XLSX");
  return importPadron(getDb(), await parsePadron(file));
}
