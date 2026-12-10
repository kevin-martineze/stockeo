import { formatCOP } from "@/lib/format";

/*
 * Textos de las notificaciones push. Sin dependencias del servidor para poder probarlos.
 * Cada aviso dice qué pasó y abre la pantalla donde se puede actuar.
 */

export type PushPayload = {
  title: string;
  body: string;
  /** Ruta que abre al tocar la notificación */
  url: string;
  /** Notificaciones con el mismo tag se reemplazan en vez de acumularse */
  tag?: string;
};

export function holderChangedNotice(p: { productId: string; title: string; by: string }): PushPayload {
  return {
    title: "Te pasaron un producto",
    body: `${p.by} te pasó ${p.title}. Ahora lo tienes tú.`,
    url: `/productos/${p.productId}`,
    tag: `poseedor-${p.productId}`,
  };
}

export function soldNotice(p: {
  productId: string;
  title: string;
  seller: string;
  total: number;
  profit: number;
  quantity: number;
  /** El dueño ve la ganancia; quien solo lo tenía, no */
  isOwner: boolean;
}): PushPayload {
  const what = p.quantity > 1 ? `${p.quantity} unidades de ${p.title}` : p.title;
  const title = p.isOwner ? `Vendieron tu ${p.title}` : `Vendieron el ${p.title} que tenías`;
  const money = p.isOwner
    ? `por ${formatCOP(p.total)}, ganancia ${formatCOP(p.profit)}`
    : `por ${formatCOP(p.total)}`;
  return {
    title,
    body: `${p.seller} vendió ${what} ${money}.`,
    url: `/productos/${p.productId}`,
    tag: `venta-${p.productId}`,
  };
}

export function reservationDueNotice(p: { productId: string; title: string; forName: string }): PushPayload {
  return {
    title: "Un apartado vence hoy",
    body: `${p.title}, apartado para ${p.forName}. Confirma la venta o libéralo.`,
    url: `/productos/${p.productId}`,
    tag: `apartado-${p.productId}`,
  };
}

export function staleNotice(p: { holderId: string; titles: string[]; days: number }): PushPayload {
  const n = p.titles.length;
  const list = p.titles.slice(0, 3).join(", ") + (n > 3 ? ` y ${n - 3} más` : "");
  return {
    title: n === 1 ? "Tienes 1 producto quieto" : `Tienes ${n} productos quietos`,
    body: `Llevan más de ${p.days} días sin venderse: ${list}.`,
    url: `/inventario?poseedor=${p.holderId}`,
    tag: "estancados",
  };
}

export function dailySummaryNotice(p: { units: number; revenue: number; profit: number }): PushPayload {
  return {
    title: "Resumen de hoy",
    body:
      p.units === 1
        ? `Hoy se vendió 1 producto por ${formatCOP(p.revenue)}, con ${formatCOP(p.profit)} de ganancia.`
        : `Hoy se vendieron ${p.units} productos por ${formatCOP(p.revenue)}, con ${formatCOP(p.profit)} de ganancia.`,
    url: "/ventas",
    tag: "resumen-diario",
  };
}

export function testNotice(name: string): PushPayload {
  return {
    title: "Notificaciones activadas",
    body: `Listo, ${name.split(" ")[0]}. Así te llegarán los avisos de ventas y productos.`,
    url: "/inventario",
    tag: "prueba",
  };
}

/** Destinatarios únicos sin incluir a quien hizo la acción (no hace falta avisarle lo que él mismo hizo). */
export function recipients(ids: (string | null | undefined)[], actorId: string): string[] {
  return [...new Set(ids.filter((id): id is string => Boolean(id)))].filter((id) => id !== actorId);
}

const OFFSET_MS = 5 * 60 * 60 * 1000; // Colombia: UTC−5 todo el año
const DAY_MS = 86_400_000;

/** Inicio y fin (excluido) del día de hoy en hora de Colombia. */
export function bogotaDayRange(now = new Date()): { start: Date; end: Date } {
  const local = new Date(now.getTime() - OFFSET_MS);
  const start = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) + OFFSET_MS;
  return { start: new Date(start), end: new Date(start + DAY_MS) };
}

/** 0 = domingo … 1 = lunes, en hora de Colombia. */
export function bogotaWeekday(now = new Date()): number {
  return new Date(now.getTime() - OFFSET_MS).getUTCDay();
}
