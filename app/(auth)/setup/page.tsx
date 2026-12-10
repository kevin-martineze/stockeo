import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { countUsers } from "@/lib/server/members";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "Primera cuenta" };

export default async function SetupPage() {
  await connection(); // siempre lee la base: la primera cuenta solo se crea si no hay usuarios
  if ((await countUsers()) > 0) redirect("/login");
  return <SetupForm />;
}
