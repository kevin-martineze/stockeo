"use server";

import { z } from "zod";
import { testNotice } from "@/lib/notifications";
import { connectDB } from "@/lib/server/db";
import { notifyUsers, pushEnabled } from "@/lib/server/push";
import { requireUser } from "@/lib/server/session";
import type { ActionState } from "@/lib/types";
import { PushSubscriptionModel } from "@/models/push-subscription";

const subscriptionSchema = z.object({
  endpoint: z.url().max(2000),
  keys: z.object({ p256dh: z.string().min(1).max(500), auth: z.string().min(1).max(500) }),
});

/** Guarda este celular/navegador para el miembro actual. Si ya existía (otro miembro en el mismo equipo), cambia de dueño. */
export async function savePushSubscriptionAction(input: unknown, userAgent: string): Promise<ActionState> {
  const user = await requireUser();
  const parsed = subscriptionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "El navegador mandó una suscripción inválida." };
  await connectDB();
  await PushSubscriptionModel.updateOne(
    { endpoint: parsed.data.endpoint },
    { user: user.id, keys: parsed.data.keys, userAgent: userAgent.slice(0, 300) },
    { upsert: true },
  );
  return { ok: true, message: "Notificaciones activadas" };
}

export async function removePushSubscriptionAction(endpoint: string): Promise<ActionState> {
  const user = await requireUser();
  await connectDB();
  await PushSubscriptionModel.deleteOne({ endpoint, user: user.id });
  return { ok: true, message: "Notificaciones desactivadas" };
}

export async function sendTestPushAction(): Promise<ActionState> {
  const user = await requireUser();
  if (!pushEnabled()) return { ok: false, message: "Faltan las llaves VAPID en el servidor." };
  const sent = await notifyUsers([user.id], testNotice(user.name));
  return sent
    ? { ok: true, message: "Te mandé una notificación de prueba." }
    : { ok: false, message: "No hay ningún celular activo para tu cuenta. Activa las notificaciones primero." };
}
