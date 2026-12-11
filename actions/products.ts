"use server";

import { isValidObjectId, Types } from "mongoose";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { formatCOP, formatDate } from "@/lib/format";
import { holderChangedNotice, recipients, soldNotice } from "@/lib/notifications";
import { connectDB } from "@/lib/server/db";
import { notifyLater } from "@/lib/server/push";
import { requireUser, type CurrentUser } from "@/lib/server/session";
import { productTitle, type ActionState } from "@/lib/types";
import {
  holderSchema,
  priceSchema,
  productInputSchema,
  reserveSchema,
  sellSchema,
  stockSchema,
  type ProductInput,
} from "@/lib/validators";
import { Movement } from "@/models/movement";
import { Product } from "@/models/product";
import { Sale } from "@/models/sale";
import { User } from "@/models/user";
import { isUniqueItem, type MovementType } from "@/lib/constants";

type Payload = Record<string, unknown>;

function fail(error: z.ZodError): ActionState {
  return {
    ok: false,
    message: "Revisa los campos marcados.",
    fieldErrors: z.flattenError(error).fieldErrors as Record<string, string[]>,
  };
}

async function log(
  product: Types.ObjectId | string,
  type: MovementType,
  user: CurrentUser,
  summary: string,
  from?: unknown,
  to?: unknown,
) {
  await Movement.create({ product, type, by: user.id, summary, from, to });
}

async function memberName(id: string) {
  const u = await User.findById(id, { name: 1 }).lean();
  return u?.name ?? "alguien";
}

function refresh(id: string) {
  revalidatePath("/inventario");
  revalidatePath(`/productos/${id}`);
  revalidatePath("/ventas");
  revalidatePath("/resumen");
}

function toDoc(input: ProductInput) {
  const { stock, ...rest } = input;
  const checks = {
    icloudFree: input["checks.icloudFree"],
    faceId: input["checks.faceId"],
    originalScreen: input["checks.originalScreen"],
    originalBattery: input["checks.originalBattery"],
  };
  const doc: Payload = { ...rest, checks, stock: stock ?? 1 };
  for (const k of Object.keys(doc)) if (k.startsWith("checks.")) delete doc[k];
  // Campos opcionales vacíos: se quitan del documento en lugar de guardarse vacíos.
  const unset: Payload = {};
  for (const k of ["imei", "batteryHealth", "minPrice", "purchasedAt", "costPrice"] as const) {
    if (doc[k] === undefined || doc[k] === "") {
      delete doc[k];
      unset[k] = 1;
    }
  }
  return { doc, unset };
}

async function imeiTaken(imei: string, exceptId?: string) {
  if (!imei) return null;
  const other = await Product.findOne(
    { imei, ...(exceptId ? { _id: { $ne: exceptId } } : {}) },
    { brand: 1, model: 1, storage: 1, holder: 1 },
  )
    .populate("holder", "name")
    .lean();
  if (!other) return null;
  const holder = (other.holder as unknown as { name?: string } | null)?.name ?? "alguien";
  return `Ese IMEI ya está registrado en ${productTitle(other as never)} (lo tiene ${holder}).`;
}

/* ---------------------------------------------------------------- crear / editar */

export async function createProductAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = productInputSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error);
  await connectDB();

  const dup = await imeiTaken(parsed.data.imei);
  if (dup) return { ok: false, message: dup, fieldErrors: { imei: [dup] } };

  const { doc } = toDoc(parsed.data);
  const product = await Product.create({ ...doc, createdBy: user.id, status: "disponible" });
  await log(product._id, "creado", user, `Lo agregó al inventario con precio ${formatCOP(product.askingPrice)}`);
  refresh(String(product._id));
  redirect(`/productos/${product._id}`);
}

export async function updateProductAction(
  id: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  if (!isValidObjectId(id)) return { ok: false, message: "Producto no encontrado." };
  const parsed = productInputSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error);
  await connectDB();

  const before = await Product.findById(id).lean();
  if (!before) return { ok: false, message: "Ese producto ya no existe." };

  const dup = await imeiTaken(parsed.data.imei, id);
  if (dup) return { ok: false, message: dup, fieldErrors: { imei: [dup] } };

  const { doc, unset } = toDoc(parsed.data);
  // El stock de un producto vendido no se toca desde aquí.
  if (before.status === "vendido") delete doc.stock;
  await Product.updateOne({ _id: id }, { $set: doc, ...(Object.keys(unset).length ? { $unset: unset } : {}) });

  if (before.askingPrice !== parsed.data.askingPrice) {
    await log(id, "precio", user, `Precio: ${formatCOP(before.askingPrice)} → ${formatCOP(parsed.data.askingPrice)}`, before.askingPrice, parsed.data.askingPrice);
  }
  if (String(before.holder) !== parsed.data.holder) {
    const [a, b] = await Promise.all([memberName(String(before.holder)), memberName(parsed.data.holder)]);
    await log(id, "poseedor", user, `Pasó de ${a} a ${b}`, String(before.holder), parsed.data.holder);
  }
  await log(id, "editado", user, "Editó los datos del producto");
  refresh(id);
  redirect(`/productos/${id}`);
}

/* ---------------------------------------------------------------- acciones rápidas */

export async function changeHolderAction(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = holderSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error);
  await connectDB();
  const before = await Product.findById(id, { holder: 1, brand: 1, model: 1, storage: 1 }).lean();
  if (!before) return { ok: false, message: "Ese producto ya no existe." };
  if (String(before.holder) === parsed.data.holder) return { ok: true, message: "Ya lo tiene esa persona." };

  await Product.updateOne({ _id: id }, { holder: parsed.data.holder });
  const [a, b] = await Promise.all([memberName(String(before.holder)), memberName(parsed.data.holder)]);
  await log(id, "poseedor", user, `Pasó de ${a} a ${b}`, String(before.holder), parsed.data.holder);
  notifyLater(
    recipients([parsed.data.holder], user.id),
    holderChangedNotice({ productId: id, title: productTitle(before as never), by: user.name }),
  );
  refresh(id);
  return { ok: true, message: `Ahora lo tiene ${b}` };
}

export async function changePriceAction(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = priceSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error);
  await connectDB();
  const before = await Product.findById(id, { askingPrice: 1 }).lean();
  if (!before) return { ok: false, message: "Ese producto ya no existe." };

  const { askingPrice, minPrice } = parsed.data;
  await Product.updateOne(
    { _id: id },
    minPrice != null ? { $set: { askingPrice, minPrice } } : { $set: { askingPrice }, $unset: { minPrice: 1 } },
  );
  if (before.askingPrice !== askingPrice) {
    await log(id, "precio", user, `Precio: ${formatCOP(before.askingPrice)} → ${formatCOP(askingPrice)}`, before.askingPrice, askingPrice);
  }
  refresh(id);
  return { ok: true, message: "Precio actualizado" };
}

export async function reserveAction(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = reserveSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error);
  await connectDB();
  const { forName, phone, until } = parsed.data;
  const res = await Product.updateOne(
    { _id: id, status: { $in: ["disponible", "reparacion"] } },
    { status: "apartado", reservation: { forName, phone, until, by: user.id } },
  );
  if (!res.modifiedCount) return { ok: false, message: "Solo se puede apartar un producto disponible." };
  await log(id, "apartado", user, `Apartado para ${forName}${until ? ` hasta el ${formatDate(until)}` : ""}`);
  refresh(id);
  return { ok: true, message: `Apartado para ${forName}` };
}

export async function releaseAction(id: string): Promise<ActionState> {
  const user = await requireUser();
  await connectDB();
  const before = await Product.findById(id, { status: 1, reservation: 1 }).lean();
  if (!before || before.status !== "apartado") return { ok: false, message: "Ese producto no está apartado." };
  await Product.updateOne({ _id: id }, { status: "disponible", $unset: { reservation: 1 } });
  await log(id, "liberado", user, `Quitó el apartado${before.reservation?.forName ? ` de ${before.reservation.forName}` : ""}`);
  refresh(id);
  return { ok: true, message: "Vuelve a estar disponible" };
}

export async function toggleRepairAction(id: string): Promise<ActionState> {
  const user = await requireUser();
  await connectDB();
  const before = await Product.findById(id, { status: 1 }).lean();
  if (!before || before.status === "vendido") return { ok: false, message: "No se puede cambiar este producto." };
  const next = before.status === "reparacion" ? "disponible" : "reparacion";
  await Product.updateOne({ _id: id }, { status: next, ...(next === "reparacion" ? { $unset: { reservation: 1 } } : {}) });
  await log(id, "estado", user, next === "reparacion" ? "Lo mandó a reparación" : "Volvió de reparación", before.status, next);
  refresh(id);
  return { ok: true, message: next === "reparacion" ? "Marcado en reparación" : "Vuelve a estar disponible" };
}

export async function adjustStockAction(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = stockSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || parsed.data.stock == null) {
    return { ok: false, fieldErrors: { stock: ["El stock va de 1 a 999"] } };
  }
  await connectDB();
  const before = await Product.findById(id, { stock: 1, status: 1, category: 1 }).lean();
  if (!before) return { ok: false, message: "Ese producto ya no existe." };
  if (isUniqueItem(before.category)) {
    return {
      ok: false,
      message: "Cada equipo es único y no maneja unidades. Si la venta fue un error, anúlala; si llegó otro igual, agrégalo como producto nuevo.",
    };
  }
  const stock = parsed.data.stock;
  const restock = before.status === "vendido";
  await Product.updateOne(
    { _id: id },
    restock ? { $set: { stock, status: "disponible" }, $unset: { soldAt: 1 } } : { $set: { stock } },
  );
  await log(id, "stock", user, restock ? `Volvió a tener stock: ${stock}` : `Stock: ${before.stock} → ${stock}`, before.stock, stock);
  refresh(id);
  return { ok: true, message: `Stock: ${stock}` };
}

/* ---------------------------------------------------------------- vender */

export async function sellAction(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = sellSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error);
  await connectDB();

  const quantity = parsed.data.quantity ?? 1;
  const unitPrice = parsed.data.unitPrice!;

  // Descuenta el stock solo si alcanza: evita vender dos veces el mismo equipo.
  const product = await Product.findOneAndUpdate(
    { _id: id, status: { $ne: "vendido" }, stock: { $gte: quantity } },
    { $inc: { stock: -quantity } },
    { new: true },
  ).lean();
  if (!product) return { ok: false, message: "No hay stock suficiente o ya se vendió." };

  const soldOut = product.stock <= 0;
  if (soldOut) {
    await Product.updateOne(
      { _id: id },
      { $set: { status: "vendido", soldAt: new Date(), stock: 0 }, $unset: { reservation: 1 } },
    );
  }

  const unitCost = product.costPrice ?? 0;
  const total = unitPrice * quantity;
  await Sale.create({
    product: product._id,
    snapshot: {
      title: productTitle(product as never),
      category: product.category,
      photo: product.photos?.[0],
      imei: product.imei,
    },
    quantity,
    unitPrice,
    unitCost,
    total,
    profit: total - unitCost * quantity,
    owner: product.owner,
    holder: product.holder,
    soldBy: parsed.data.soldBy,
    buyerName: parsed.data.buyerName,
    buyerPhone: parsed.data.buyerPhone,
    method: parsed.data.method,
    warrantyDays: parsed.data.warrantyDays ?? 0,
    note: parsed.data.note,
  });

  const buyer = parsed.data.buyerName ? ` a ${parsed.data.buyerName}` : "";
  const sellerName = parsed.data.soldBy === user.id ? user.name : await memberName(parsed.data.soldBy);
  const seller = parsed.data.soldBy === user.id ? "" : ` (lo vendió ${sellerName})`;
  await log(
    id,
    "vendido",
    user,
    quantity > 1
      ? `Vendió ${quantity} unidades${buyer} por ${formatCOP(total)}${seller}`
      : `Vendido${buyer} por ${formatCOP(total)}${seller}`,
  );

  // Avisa al dueño (con ganancia) y a quien lo tenía, salvo a quien registró la venta.
  const owner = String(product.owner);
  const holder = String(product.holder);
  const notice = {
    productId: id,
    title: productTitle(product as never),
    seller: sellerName,
    total,
    profit: total - unitCost * quantity,
    quantity,
  };
  notifyLater(recipients([owner], user.id), soldNotice({ ...notice, isOwner: true }));
  if (holder !== owner) notifyLater(recipients([holder], user.id), soldNotice({ ...notice, isOwner: false }));
  refresh(id);
  return { ok: true, message: soldOut ? "Vendido" : `Vendiste ${quantity}. Quedan ${product.stock}.` };
}

/** Anula una venta registrada por error: devuelve el stock y borra la venta. */
export async function cancelSaleAction(saleId: string): Promise<ActionState> {
  const user = await requireUser();
  if (!isValidObjectId(saleId)) return { ok: false, message: "Venta no encontrada." };
  await connectDB();
  const sale = await Sale.findById(saleId).lean();
  if (!sale) return { ok: false, message: "Esa venta ya no existe." };
  if (user.role !== "admin" && String(sale.soldBy) !== user.id) {
    return { ok: false, message: "Solo quien la vendió o un admin puede anularla." };
  }
  const product = await Product.findById(sale.product, { status: 1, category: 1 }).lean();
  await Sale.deleteOne({ _id: saleId });
  if (product) {
    // Un equipo único siempre vuelve a 1 unidad; un accesorio recupera las unidades vendidas.
    // Si estaba apartado o en reparación, sigue así: solo un vendido vuelve a disponible.
    const unique = isUniqueItem(product.category);
    const wasSold = product.status === "vendido";
    const set = { ...(unique ? { stock: 1 } : {}), ...(wasSold ? { status: "disponible" as const } : {}) };
    await Product.updateOne(
      { _id: sale.product },
      {
        ...(unique ? {} : { $inc: { stock: sale.quantity } }),
        ...(Object.keys(set).length ? { $set: set } : {}),
        ...(wasSold ? { $unset: { soldAt: 1 } } : {}),
      },
    );
  }
  await log(sale.product, "estado", user, `Anuló la venta de ${formatCOP(sale.total)}`);
  refresh(String(sale.product));
  return { ok: true, message: "Venta anulada" };
}

/* ---------------------------------------------------------------- borrar */

export async function deleteProductAction(id: string): Promise<ActionState> {
  const user = await requireUser();
  await connectDB();
  const product = await Product.findById(id, { createdBy: 1 }).lean();
  if (!product) return { ok: false, message: "Ese producto ya no existe." };
  if (user.role !== "admin" && String(product.createdBy) !== user.id) {
    return { ok: false, message: "Solo quien lo agregó o un admin puede borrarlo." };
  }
  if (await Sale.exists({ product: id })) {
    return { ok: false, message: "Tiene ventas registradas. Anúlalas primero o déjalo como vendido." };
  }
  await Promise.all([Product.deleteOne({ _id: id }), Movement.deleteMany({ product: id })]);
  revalidatePath("/inventario");
  revalidatePath("/resumen");
  redirect("/inventario");
}
