import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";

export async function getUserInfo() {
  const cookieStore = await cookies();
  const token = cookieStore.get("auth-token")?.value;

  const secret = process.env.JWT_SECRET;
  if (!token || !secret) return null;

  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, base64Payload, signature] = parts;
    const metadata = JSON.parse(Buffer.from(header, "base64url").toString("utf8"));
    if (metadata.alg !== "HS256") return null;
    const expected = createHmac("sha256", secret).update(`${header}.${base64Payload}`).digest();
    const actual = Buffer.from(signature, "base64url");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
    const payload = Buffer.from(base64Payload, "base64url").toString("utf8");
    const decoded = JSON.parse(payload);
    if (typeof decoded.ci !== "string" || !decoded.ci ||
        typeof decoded.exp !== "number" || decoded.exp <= Date.now() / 1000) return null;
    
    return {
      ci: decoded.ci as string,
      name: decoded.name as string,
      role: decoded.role as string || 'voter',
      exp: decoded.exp as number,
    };
  } catch {
    return null;
  }
}
