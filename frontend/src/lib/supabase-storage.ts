const BUCKET = "candidate-images";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function getSupabaseStorageConfig(): { url: string; key: string } {
  let url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  if (!url && process.env.DATABASE_URL) {
    const match = process.env.DATABASE_URL.match(/postgres\.([a-z0-9]+):/i);
    if (match?.[1]) {
      url = `https://${match[1]}.supabase.co`;
    }
  }
  url = url.replace(/\/+$/, "");

  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    (process.env.JWT_SECRET?.startsWith("sb_") ? process.env.JWT_SECRET : "")
  ).trim();

  if (!url || !key) {
    throw new Error(
      "Supabase Storage no está configurado (define SUPABASE_URL y SUPABASE_ANON_KEY en .env)"
    );
  }

  return { url, key };
}

export async function uploadCandidateImage(file: File, candidateId: string): Promise<string> {
  const ext = MIME_TO_EXT[file.type];
  if (!ext) {
    throw new Error("Formato de imagen no permitido. Usa JPG, PNG, WebP o GIF.");
  }
  if (file.size <= 0) {
    throw new Error("El archivo de imagen está vacío.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("La imagen supera el límite máximo de 5 MB.");
  }

  const { url, key } = getSupabaseStorageConfig();
  const safeId = candidateId.replace(/[^a-zA-Z0-9_-]/g, "");
  const objectPath = `candidates/${safeId}-${Date.now()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const res = await fetch(`${url}/storage/v1/object/${BUCKET}/${objectPath}`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": file.type,
      "x-upsert": "true",
    },
    body: buffer,
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`No se pudo subir la imagen a Supabase Storage (${res.status}): ${detail}`);
  }

  return `${url}/storage/v1/object/public/${BUCKET}/${objectPath}`;
}

export async function deleteCandidateImageByUrl(
  imageUrl: string | null | undefined
): Promise<void> {
  if (!imageUrl) return;
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const idx = imageUrl.indexOf(marker);
  if (idx === -1) return;

  const objectPath = imageUrl.slice(idx + marker.length);
  if (!objectPath) return;

  try {
    const { url, key } = getSupabaseStorageConfig();
    await fetch(`${url}/storage/v1/object/${BUCKET}/${objectPath}`, {
      method: "DELETE",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
    });
  } catch (err) {
    console.warn("No se pudo eliminar la imagen anterior de Supabase Storage:", err);
  }
}
