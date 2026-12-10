import { STALE_DAYS } from "@/lib/constants";
import {
  bogotaDayRange,
  bogotaWeekday,
  recipients,
  reservationDueNotice,
  staleNotice,
} from "@/lib/notifications";
import { isCronRequest } from "@/lib/server/cron";
import { connectDB } from "@/lib/server/db";
import { notifyUsers } from "@/lib/server/push";
import { listStaleProducts } from "@/lib/server/stats";
import { productTitle } from "@/lib/types";
import { Product } from "@/models/product";

/**
 * 8 a. m. en Colombia (13:00 UTC, ver vercel.json):
 * - apartados que vencen hoy, a quien lo tiene y a quien lo apartó;
 * - los lunes, productos con más de STALE_DAYS días sin venderse, a quien los tiene.
 */
export async function GET(request: Request) {
  if (!isCronRequest(request)) return new Response("No autorizado", { status: 401 });
  await connectDB();
  const now = new Date();
  const { start, end } = bogotaDayRange(now);

  const due = await Product.find(
    { status: "apartado", "reservation.until": { $gte: start, $lt: end } },
    { brand: 1, model: 1, storage: 1, holder: 1, reservation: 1 },
  ).lean();
  for (const p of due) {
    await notifyUsers(
      recipients([String(p.holder), p.reservation?.by ? String(p.reservation.by) : null], ""),
      reservationDueNotice({
        productId: String(p._id),
        title: productTitle(p as never),
        forName: p.reservation?.forName || "alguien",
      }),
    );
  }

  let staleHolders = 0;
  if (bogotaWeekday(now) === 1) {
    const byHolder = new Map<string, string[]>();
    for (const { product } of await listStaleProducts(now)) {
      const id = product.holder.id;
      byHolder.set(id, [...(byHolder.get(id) ?? []), productTitle(product)]);
    }
    for (const [holderId, titles] of byHolder) {
      await notifyUsers([holderId], staleNotice({ holderId, titles, days: STALE_DAYS }));
    }
    staleHolders = byHolder.size;
  }

  return Response.json({ reservationsDue: due.length, staleHolders });
}
