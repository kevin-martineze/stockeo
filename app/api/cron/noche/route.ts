import { bogotaDayRange, dailySummaryNotice } from "@/lib/notifications";
import { isCronRequest } from "@/lib/server/cron";
import { connectDB } from "@/lib/server/db";
import { notifyUsers } from "@/lib/server/push";
import { PushSubscriptionModel } from "@/models/push-subscription";
import { Sale } from "@/models/sale";

/** 8 p. m. en Colombia (01:00 UTC del día siguiente, ver vercel.json): resumen de ventas del día, si hubo. */
export async function GET(request: Request) {
  if (!isCronRequest(request)) return new Response("No autorizado", { status: 401 });
  await connectDB();
  // A las 01:00 UTC ya es "mañana" en UTC pero sigue siendo hoy en Colombia.
  const { start, end } = bogotaDayRange(new Date());

  const [totals] = await Sale.aggregate<{ units: number; revenue: number; profit: number }>([
    { $match: { soldAt: { $gte: start, $lt: end } } },
    { $group: { _id: null, units: { $sum: "$quantity" }, revenue: { $sum: "$total" }, profit: { $sum: "$profit" } } },
  ]);
  if (!totals?.units) return Response.json({ sent: 0, units: 0 });

  const userIds = (await PushSubscriptionModel.distinct("user")).map(String);
  const sent = await notifyUsers(userIds, dailySummaryNotice(totals));
  return Response.json({ sent, units: totals.units });
}
