"use server";

import { cookies } from "next/headers";
import { authenticate } from "@/lib/grpc-client";

export async function loginAction(
  _prevState: { success: boolean; message: string } | null,
  formData: FormData
) {
  const ci = formData.get("ci") as string;
  const password = formData.get("password") as string;

  if (!ci || !password) {
    return { success: false, message: "Por favor ingrese su CI y contraseña" };
  }

  try {
    const response = await authenticate(ci, password);

    if (response.success) {
      const cookieStore = await cookies();
      cookieStore.set("auth-token", response.token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 3600, // 1 hour
        path: "/",
      });

      return { success: true, message: response.message };
    }

    return { success: false, message: response.message };
  } catch {
    return {
      success: false,
      message: "No pudimos conectar con el sistema. Intenta de nuevo.",
    };
  }
}
