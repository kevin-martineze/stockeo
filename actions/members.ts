"use server";

import { APIError } from "better-auth/api";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { auth, internalEmail } from "@/lib/server/auth";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/session";
import type { ActionState } from "@/lib/types";
import { usernameSchema } from "@/lib/validators";
import { User } from "@/models/user";

/*
 * Administración de miembros. Todo pasa por el plugin admin de Better Auth (`auth.api.*`);
 * el modelo `User` de Mongoose solo se usa para leer.
 */

const PATH = "/miembros";

const userIdSchema = z.string().trim().min(1, "Falta el miembro");

const nameSchema = z.string().trim().min(2, "Escribe el nombre").max(60, "Máximo 60 caracteres");

/** Vacío o un celular con al menos 10 dígitos. Se guarda tal como lo escribieron. */
const phoneSchema = z
  .string()
  .trim()
  .max(20, "Máximo 20 caracteres")
  .refine((v) => v === "" || v.replace(/\D/g, "").length >= 10, {
    message: "Escribe el celular con 10 dígitos. Ej: 300 123 4567",
  });

const passwordSchema = z
  .string()
  .min(6, "Mínimo 6 caracteres")
  .max(128, "Máximo 128 caracteres");

const roleSchema = z.enum(["user", "admin"], { message: "Elige un rol" });

/** Traduce los errores de Better Auth. Nunca mostramos el mensaje en inglés. */
function apiErrorMessage(error: APIError): string {
  const code = (error.body as { code?: string } | undefined)?.code;
  switch (code) {
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
    case "USERNAME_IS_ALREADY_TAKEN":
      return "Ese usuario ya existe. Prueba con otro.";
    case "INVALID_USERNAME":
    case "USERNAME_TOO_SHORT":
    case "USERNAME_TOO_LONG":
      return "El usuario debe tener de 3 a 24 caracteres: letras, números, punto o guion bajo.";
    case "PASSWORD_TOO_SHORT":
      return "La contraseña debe tener mínimo 6 caracteres.";
    case "PASSWORD_TOO_LONG":
      return "La contraseña es muy larga. Usa máximo 128 caracteres.";
    case "USER_NOT_FOUND":
      return "No encontramos ese miembro. Recarga la página e intenta otra vez.";
    case "YOU_CANNOT_BAN_YOURSELF":
      return "No puedes desactivar tu propia cuenta.";
    case "NO_DATA_TO_UPDATE":
      return "No hay cambios para guardar.";
  }
  if (error.status === "UNAUTHORIZED" || error.status === "FORBIDDEN") {
    return "No tienes permiso para hacer eso. Entra con una cuenta de admin.";
  }
  return "No se pudo guardar. Intenta otra vez en un momento.";
}

/** Ejecuta una llamada a `auth.api.*` y convierte su APIError en un ActionState legible. */
async function runAuth(call: () => Promise<unknown>): Promise<ActionState | undefined> {
  try {
    await call();
    return undefined;
  } catch (error) {
    if (error instanceof APIError) return { ok: false, message: apiErrorMessage(error) };
    throw error;
  }
}

function invalid(error: z.ZodError): ActionState {
  return { ok: false, fieldErrors: z.flattenError(error).fieldErrors };
}

/* ── Agregar miembro ─────────────────────────────────────────────── */

const createSchema = z.object({
  name: nameSchema,
  username: usernameSchema,
  phone: phoneSchema.optional().default(""),
  password: passwordSchema,
  role: roleSchema.optional().default("user"),
});

export async function createMemberAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const parsed = createSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { name, username, phone, password, role } = parsed.data;

  await connectDB();
  if (await User.exists({ username })) {
    return { ok: false, fieldErrors: { username: ["Ese usuario ya existe"] } };
  }

  const failed = await runAuth(async () =>
    auth.api.createUser({
      body: {
        email: internalEmail(username),
        password,
        name,
        role,
        data: { username, displayUsername: username, phone },
      },
      headers: await headers(),
    }),
  );
  if (failed) return failed;

  revalidatePath(PATH);
  return { ok: true, message: "Miembro agregado" };
}

/* ── Editar nombre y celular ─────────────────────────────────────── */

const updateSchema = z.object({
  userId: userIdSchema,
  name: nameSchema,
  phone: phoneSchema.optional().default(""),
});

export async function updateMemberAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const parsed = updateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { userId, name, phone } = parsed.data;

  const failed = await runAuth(async () =>
    auth.api.adminUpdateUser({
      body: { userId, data: { name, phone } },
      headers: await headers(),
    }),
  );
  if (failed) return failed;

  revalidatePath(PATH);
  return { ok: true, message: "Cambios guardados" };
}

/* ── Cambiar contraseña ──────────────────────────────────────────── */

const passwordFormSchema = z.object({
  userId: userIdSchema,
  password: passwordSchema,
});

export async function setMemberPasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const parsed = passwordFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { userId, password } = parsed.data;

  const failed = await runAuth(async () =>
    auth.api.setUserPassword({
      body: { userId, newPassword: password },
      headers: await headers(),
    }),
  );
  if (failed) return failed;

  revalidatePath(PATH);
  return { ok: true, message: "Contraseña cambiada" };
}

/* ── Hacer admin / Quitar admin ──────────────────────────────────── */

const roleFormSchema = z.object({ userId: userIdSchema, role: roleSchema });

export async function setMemberRoleAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const me = await requireAdmin();
  const parsed = roleFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "No se pudo cambiar el rol. Recarga la página." };
  const { userId, role } = parsed.data;

  if (userId === me.id && role !== "admin") {
    return {
      ok: false,
      message: "No puedes quitarte el rol de admin a ti mismo. Pídeselo a otro admin.",
    };
  }

  const failed = await runAuth(async () =>
    auth.api.setRole({ body: { userId, role }, headers: await headers() }),
  );
  if (failed) return failed;

  revalidatePath(PATH);
  return { ok: true, message: role === "admin" ? "Ahora es admin" : "Ya no es admin" };
}

/* ── Desactivar / Activar ────────────────────────────────────────── */

const activeFormSchema = z.object({
  userId: userIdSchema,
  active: z.enum(["true", "false"]),
});

export async function setMemberActiveAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const me = await requireAdmin();
  const parsed = activeFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "No se pudo guardar. Recarga la página." };
  const { userId } = parsed.data;
  const active = parsed.data.active === "true";

  if (!active && userId === me.id) {
    return { ok: false, message: "No puedes desactivar tu propia cuenta." };
  }

  const failed = await runAuth(async () =>
    active
      ? auth.api.unbanUser({ body: { userId }, headers: await headers() })
      : // banUser también cierra todas sus sesiones abiertas.
        auth.api.banUser({
          body: { userId, banReason: "Desactivado desde Miembros" },
          headers: await headers(),
        }),
  );
  if (failed) return failed;

  revalidatePath(PATH);
  return { ok: true, message: active ? "Miembro activado" : "Miembro desactivado" };
}
