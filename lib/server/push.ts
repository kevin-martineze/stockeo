import { after } from "next/server";
import { sendNotification, setVapidDetails, WebPushError } from "web-push";
import type { PushPayload } from "@/lib/notifications";
import { PushSubscriptionModel } from "@/models/push-subscription";
import { connectDB } from "./db";

let configured: boolean | null = null;

/** true si hay llaves VAPID. Sin ellas la app funciona igual, solo no manda avisos. */
export function pushEnabled(): boolean {
  if (configured !== null) return configured;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return (configured = false);
  setVapidDetails(process.env.VAPID_SUBJECT || "mailto:notificaciones@inventario.app", publicKey, privateKey);
  return (configured = true);
}

/**
 * Manda el aviso a todos los celulares/navegadores de esos miembros.
 * Borra las suscripciones que el servicio de push da por muertas (404/410).
 * Devuelve cuántos envíos salieron bien.
 */
export async function notifyUsers(userIds: string[], payload: PushPayload): Promise<number> {
  if (!userIds.length || !pushEnabled()) return 0;
  await connectDB();
  const subs = (await PushSubscriptionModel.find({ user: { $in: userIds } }).lean()).filter(
    (s): s is typeof s & { keys: { p256dh: string; auth: string } } => Boolean(s.keys?.p256dh && s.keys?.auth),
  );
  const body = JSON.stringify(payload);

  const results = await Promise.allSettled(
    subs.map((s) =>
      sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, body, {
        TTL: 60 * 60 * 24,
        urgency: "normal",
      }),
    ),
  );

  const dead: string[] = [];
  results.forEach((r, i) => {
    if (r.status === "fulfilled") return;
    const err = r.reason;
    if (err instanceof WebPushError && (err.statusCode === 404 || err.statusCode === 410)) {
      dead.push(subs[i].endpoint);
    } else {
      console.error("[push] no se pudo enviar", err instanceof Error ? err.message : err);
    }
  });
  if (dead.length) await PushSubscriptionModel.deleteMany({ endpoint: { $in: dead } });
  return results.filter((r) => r.status === "fulfilled").length;
}

/** Igual que notifyUsers, pero después de responder: la acción del usuario no espera al servicio de push. */
export function notifyLater(userIds: string[], payload: PushPayload) {
  if (!userIds.length) return;
  after(() => notifyUsers(userIds, payload).catch((e) => console.error("[push]", e)));
}
