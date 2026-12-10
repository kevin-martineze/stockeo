import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";

export type CurrentUser = {
  id: string;
  name: string;
  username: string;
  role: "admin" | "member";
};

/** Lee la sesión una vez por petición. Devuelve null si no hay sesión o la cuenta está desactivada. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.banned) return null;
  return {
    id: session.user.id,
    name: session.user.name,
    username: session.user.username ?? "",
    role: session.user.role === "admin" ? "admin" : "member",
  };
});

/**
 * Úsalo al inicio de cada página y de cada Server Action:
 * las Server Actions son endpoints POST públicos y el proxy solo hace una revisión optimista.
 */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/inventario");
  return user;
}
