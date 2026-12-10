import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { countUsers } from "@/lib/server/members";
import { getCurrentUser } from "@/lib/server/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/inventario");
  if ((await countUsers()) === 0) redirect("/setup");
  return <LoginForm />;
}
