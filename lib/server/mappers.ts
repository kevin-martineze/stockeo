import type { MemberRef, MovementDTO, ProductDTO, SaleDTO } from "@/lib/types";

/* eslint-disable @typescript-eslint/no-explicit-any -- documentos `lean()` con populate */

const iso = (d: unknown) => (d ? new Date(d as string).toISOString() : null);

export function toMemberRef(u: any): MemberRef {
  if (!u) return { id: "", name: "Sin asignar" };
  if (typeof u === "object" && "name" in u) return { id: String(u._id), name: u.name };
  return { id: String(u), name: "—" };
}

/** Espera un producto `lean()` con `owner` y `holder` populados ({ name }). */
export function toProductDTO(p: any): ProductDTO {
  return {
    id: String(p._id),
    category: p.category,
    brand: p.brand ?? "",
    model: p.model,
    storage: p.storage ?? "",
    color: p.color ?? "",
    imei: p.imei ?? "",
    batteryHealth: p.batteryHealth ?? null,
    condition: p.condition,
    checks: p.checks ?? {},
    details: p.details ?? "",
    accessories: p.accessories ?? [],
    photos: p.photos ?? [],
    costPrice: p.costPrice ?? 0,
    askingPrice: p.askingPrice ?? 0,
    minPrice: p.minPrice ?? null,
    owner: toMemberRef(p.owner),
    holder: toMemberRef(p.holder),
    stock: p.stock ?? 0,
    status: p.status,
    reservation: p.reservation?.forName
      ? {
          forName: p.reservation.forName,
          phone: p.reservation.phone ?? "",
          until: iso(p.reservation.until),
        }
      : null,
    purchasedFrom: p.purchasedFrom ?? "",
    purchasedAt: iso(p.purchasedAt),
    soldAt: iso(p.soldAt),
    createdAt: iso(p.createdAt)!,
    updatedAt: iso(p.updatedAt)!,
  };
}

/** Espera una venta `lean()` con `owner`, `holder` y `soldBy` populados. */
export function toSaleDTO(s: any): SaleDTO {
  return {
    id: String(s._id),
    productId: String(s.product),
    title: s.snapshot?.title ?? "Producto",
    category: s.snapshot?.category ?? null,
    photo: s.snapshot?.photo ?? null,
    quantity: s.quantity,
    unitPrice: s.unitPrice,
    unitCost: s.unitCost ?? 0,
    total: s.total,
    profit: s.profit,
    owner: toMemberRef(s.owner),
    holder: toMemberRef(s.holder),
    soldBy: toMemberRef(s.soldBy),
    buyerName: s.buyerName ?? "",
    buyerPhone: s.buyerPhone ?? "",
    method: s.method,
    warrantyDays: s.warrantyDays ?? 0,
    soldAt: iso(s.soldAt)!,
  };
}

export function toMovementDTO(m: any): MovementDTO {
  return {
    id: String(m._id),
    type: m.type,
    summary: m.summary,
    by: toMemberRef(m.by),
    createdAt: iso(m.createdAt)!,
  };
}
