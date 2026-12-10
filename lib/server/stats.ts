import { Types } from "mongoose";
import { STALE_DAYS } from "@/lib/constants";
import type { MemberRef, ProductDTO, SaleDTO } from "@/lib/types";
import { Product } from "@/models/product";
import { Sale } from "@/models/sale";
import { User } from "@/models/user";
import { connectDB } from "./db";
import { toProductDTO, toSaleDTO } from "./mappers";

/*
 * Consultas de /ventas y /resumen, y las fechas que necesitan.
 * Los meses se cuentan en hora de Colombia: una venta del 30 de noviembre a las 8 p. m.
 * es de noviembre aunque en UTC ya sea 1 de diciembre.
 */

export const TIME_ZONE = "America/Bogota";
/** Colombia está en UTC−5 todo el año (no tiene horario de verano). */
const OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 86_400_000;

export type YearMonth = { year: number; month: number }; // month: 1–12
export type DateRange = { start: Date; end: Date }; // end excluido

export function currentMonth(now = new Date()): YearMonth {
  const local = new Date(now.getTime() - OFFSET_MS);
  return { year: local.getUTCFullYear(), month: local.getUTCMonth() + 1 };
}

/** "2026-12" → { year: 2026, month: 12 }. null si no tiene esa forma. */
export function parseMonth(value: unknown): YearMonth | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value);
  return match ? { year: Number(match[1]), month: Number(match[2]) } : null;
}

export function monthParam({ year, month }: YearMonth) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function shiftMonth({ year, month }: YearMonth, delta: number): YearMonth {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function compareMonths(a: YearMonth, b: YearMonth) {
  return a.year * 12 + a.month - (b.year * 12 + b.month);
}

/** Instantes de inicio (incluido) y fin (excluido) del mes en hora de Colombia. */
export function monthRange({ year, month }: YearMonth): DateRange {
  return {
    start: new Date(Date.UTC(year, month - 1, 1) + OFFSET_MS),
    end: new Date(Date.UTC(year, month, 1) + OFFSET_MS),
  };
}

const monthFmt = new Intl.DateTimeFormat("es-CO", { month: "long", timeZone: "UTC" });

/** "diciembre", o "diciembre de 2025" si no es del año en curso. */
export function monthName(m: YearMonth, now = new Date()) {
  const name = monthFmt.format(new Date(Date.UTC(m.year, m.month - 1, 15)));
  return m.year === currentMonth(now).year ? name : `${name} de ${m.year}`;
}

/** "Diciembre 2026", para el selector de mes. */
export function monthLabel(m: YearMonth) {
  const name = monthFmt.format(new Date(Date.UTC(m.year, m.month - 1, 15)));
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${m.year}`;
}

const dayFmt = new Intl.DateTimeFormat("es-CO", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: TIME_ZONE,
});

/** "9 ene" en hora de Colombia; "9 ene 2025" si no es del año en curso. */
export function formatDay(value: Date | string, now = new Date()) {
  const parts = dayFmt.formatToParts(new Date(value));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  const label = `${part("day")} ${part("month").replace(/\.$/, "")}`;
  return Number(part("year")) === currentMonth(now).year ? label : `${label} ${part("year")}`;
}

export function addDays(value: Date | string, days: number) {
  return new Date(new Date(value).getTime() + days * DAY_MS);
}

export function isObjectIdString(value: unknown): value is string {
  return typeof value === "string" && /^[a-f\d]{24}$/i.test(value);
}

/** "1 producto", "7 productos" */
export function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/* Ventas */

/** Ventas de un rango, la más reciente primero. `soldBy` filtra por quien vendió. */
export async function listSales({
  range,
  soldBy,
}: {
  range: DateRange;
  soldBy?: string | null;
}): Promise<SaleDTO[]> {
  await connectDB();
  const sales = await Sale.find({
    soldAt: { $gte: range.start, $lt: range.end },
    ...(soldBy ? { soldBy: new Types.ObjectId(soldBy) } : {}),
  })
    .sort({ soldAt: -1, _id: -1 })
    .populate("owner holder soldBy", "name")
    .lean();
  return sales.map(toSaleDTO);
}

export type SalesTotals = { sales: number; units: number; revenue: number; profit: number };

export function totalsOf(sales: SaleDTO[]): SalesTotals {
  return sales.reduce<SalesTotals>(
    (acc, s) => ({
      sales: acc.sales + 1,
      units: acc.units + (s.quantity ?? 1),
      revenue: acc.revenue + s.total,
      profit: acc.profit + s.profit,
    }),
    { sales: 0, units: 0, revenue: 0, profit: 0 },
  );
}

const QTY = { $ifNull: ["$quantity", 1] };

/** Proyección que agrega `name` desde la colección `user` de Better Auth a partir de `_id`. */
function lookupName() {
  return [
    {
      $lookup: {
        from: User.collection.collectionName,
        localField: "_id",
        foreignField: "_id",
        as: "user",
      },
    },
    { $set: { name: { $ifNull: [{ $first: "$user.name" }, "Sin asignar"] } } },
    { $unset: "user" },
  ];
}

export type MonthSales = SalesTotals & { month: YearMonth };

/**
 * Mes en curso (hasta hoy) frente al mes anterior completo.
 * `previousToDate` son las unidades que el mes anterior llevaba a esta misma altura,
 * para comparar parejo a mitad de mes.
 */
export async function salesThisVsLastMonth(now = new Date()): Promise<{
  current: MonthSales;
  previous: MonthSales & { unitsToDate: number };
}> {
  await connectDB();
  const cur = currentMonth(now);
  const prev = shiftMonth(cur, -1);
  const curRange = monthRange(cur);
  const prevRange = monthRange(prev);
  const elapsed = now.getTime() - curRange.start.getTime();
  const prevCut = new Date(Math.min(prevRange.start.getTime() + elapsed, prevRange.end.getTime()));

  const rows = await Sale.aggregate<{
    _id: "actual" | "anterior";
    sales: number;
    units: number;
    revenue: number;
    profit: number;
    unitsToDate: number;
  }>([
    { $match: { soldAt: { $gte: prevRange.start, $lt: curRange.end } } },
    {
      $group: {
        _id: { $cond: [{ $gte: ["$soldAt", curRange.start] }, "actual", "anterior"] },
        sales: { $sum: 1 },
        units: { $sum: QTY },
        revenue: { $sum: "$total" },
        profit: { $sum: "$profit" },
        unitsToDate: { $sum: { $cond: [{ $lt: ["$soldAt", prevCut] }, QTY, 0] } },
      },
    },
  ]);

  const pick = (id: "actual" | "anterior"): SalesTotals => {
    const row = rows.find((r) => r._id === id);
    return {
      sales: row?.sales ?? 0,
      units: row?.units ?? 0,
      revenue: row?.revenue ?? 0,
      profit: row?.profit ?? 0,
    };
  };
  return {
    current: { month: cur, ...pick("actual") },
    previous: {
      month: prev,
      ...pick("anterior"),
      unitsToDate: rows.find((r) => r._id === "anterior")?.unitsToDate ?? 0,
    },
  };
}

export type OwnerProfit = { owner: MemberRef; units: number; revenue: number; profit: number };

/** Ganancia por dueño (quien puso la plata) en un rango, de mayor a menor. */
export async function profitByOwner(range: DateRange): Promise<OwnerProfit[]> {
  await connectDB();
  const rows = await Sale.aggregate<{
    _id: Types.ObjectId;
    name: string;
    units: number;
    revenue: number;
    profit: number;
  }>([
    { $match: { soldAt: { $gte: range.start, $lt: range.end } } },
    {
      $group: {
        _id: "$owner",
        units: { $sum: QTY },
        revenue: { $sum: "$total" },
        profit: { $sum: "$profit" },
      },
    },
    ...lookupName(),
    { $sort: { profit: -1, name: 1 } },
  ]);
  return rows.map((r) => ({
    owner: { id: String(r._id), name: r.name },
    units: r.units,
    revenue: r.revenue,
    profit: r.profit,
  }));
}

/* Inventario */

export type HolderRow = {
  holder: MemberRef;
  disponibles: number;
  apartados: number;
  reparacion: number;
  /** costPrice × stock de todo lo que no se ha vendido */
  capital: number;
  /** askingPrice × stock de todo lo que no se ha vendido */
  valor: number;
  /** Lo mismo, solo de lo disponible */
  capitalDisponible: number;
  valorDisponible: number;
};

/**
 * Unidades sin vender agrupadas por quien las tiene.
 * Las unidades salen de `stock`: un celular cuenta 1 y un accesorio con stock 5 cuenta 5.
 */
export async function inventoryByHolder(): Promise<HolderRow[]> {
  await connectDB();
  const units = { $max: [{ $ifNull: ["$stock", 1] }, 0] };
  const cost = { $multiply: [{ $ifNull: ["$costPrice", 0] }, units] };
  const asking = { $multiply: [{ $ifNull: ["$askingPrice", 0] }, units] };
  const when = (status: string, value: unknown) => ({
    $cond: [{ $eq: ["$status", status] }, value, 0],
  });

  const rows = await Product.aggregate<Omit<HolderRow, "holder"> & { _id: Types.ObjectId; name: string }>([
    { $match: { status: { $in: ["disponible", "apartado", "reparacion"] } } },
    {
      $group: {
        _id: "$holder",
        disponibles: { $sum: when("disponible", units) },
        apartados: { $sum: when("apartado", units) },
        reparacion: { $sum: when("reparacion", units) },
        capital: { $sum: cost },
        valor: { $sum: asking },
        capitalDisponible: { $sum: when("disponible", cost) },
        valorDisponible: { $sum: when("disponible", asking) },
      },
    },
    { $match: { $expr: { $gt: [{ $add: ["$disponibles", "$apartados", "$reparacion"] }, 0] } } },
    ...lookupName(),
    { $sort: { disponibles: -1, apartados: -1, name: 1 } },
  ]);

  return rows.map(({ _id, name, ...rest }) => ({ holder: { id: String(_id), name }, ...rest }));
}

export type AgedProduct = { product: ProductDTO; since: string; days: number };

/** Disponibles que llevan más de STALE_DAYS días (desde `purchasedAt`, o `createdAt` si no hay). El más viejo primero. */
export async function listStaleProducts(now = new Date()): Promise<AgedProduct[]> {
  await connectDB();
  const cutoff = new Date(now.getTime() - STALE_DAYS * DAY_MS);
  const docs = await Product.find({
    status: "disponible",
    $expr: { $lt: [{ $ifNull: ["$purchasedAt", "$createdAt"] }, cutoff] },
  })
    .populate("owner holder", "name")
    .lean();

  return docs
    .map((doc) => {
      const product = toProductDTO(doc);
      const since = product.purchasedAt ?? product.createdAt;
      return { product, since, days: Math.floor((now.getTime() - new Date(since).getTime()) / DAY_MS) };
    })
    .sort((a, b) => b.days - a.days);
}

/** Productos apartados; primero los que vencen antes (los vencidos quedan arriba) y al final los sin fecha. */
export async function listReservations(): Promise<ProductDTO[]> {
  await connectDB();
  const docs = await Product.find({ status: "apartado" }).populate("owner holder", "name").lean();
  const time = (p: ProductDTO) =>
    p.reservation?.until ? new Date(p.reservation.until).getTime() : Number.POSITIVE_INFINITY;
  return docs.map(toProductDTO).sort((a, b) => time(a) - time(b));
}

/** Para saber si la base está vacía y mostrar el estado inicial. */
export async function countRecords() {
  await connectDB();
  const [products, sales] = await Promise.all([
    Product.estimatedDocumentCount(),
    Sale.estimatedDocumentCount(),
  ]);
  return { products, sales };
}
