"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth, internalEmail } from "@/lib/server/auth";
import { countUsers } from "@/lib/server/members";
import type { ActionState } from "@/lib/types";
import { usernameSchema } from "@/lib/validators";

const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1, "Escribe tu usuario"),
  password: z.string().min(1, "Escribe tu contraseña"),
});

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, fieldErrors: z.flattenError(parsed.error).fieldErrors };

  try {
    await auth.api.signInUsername({ body: parsed.data, headers: await headers() });
  } catch (error) {
    if (error instanceof APIError) {
      if (/banned/i.test(error.message)) {
        return { ok: false, message: "Tu cuenta está desactivada. Pídele al admin que la active." };
      }
      return { ok: false, message: "Usuario o contraseña incorrectos." };
    }
    throw error;
  }
  redirect("/inventario");
}

const setupSchema = z.object({
  name: z.string().trim().min(2, "Escribe tu nombre"),
  username: usernameSchema,
  phone: z.string().trim().max(20).optional().default(""),
  password: z.string().min(6, "Mínimo 6 caracteres"),
});

/** Crea la primera cuenta (admin). Solo funciona si la base de datos no tiene usuarios. */
export async function setupAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if ((await countUsers()) > 0) redirect("/login");

  const parsed = setupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const { name, username, phone, password } = parsed.data;

  // Sin headers: llamada de servidor, no exige sesión de admin.
  await auth.api.createUser({
    body: {
      email: internalEmail(username),
      password,
      name,
      role: "admin",
      data: { username, displayUsername: username, phone },
    },
  });
  await auth.api.signInUsername({ body: { username, password }, headers: await headers() });
  redirect("/inventario");
}

export async function logoutAction() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/login");
}
