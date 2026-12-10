import { isValidObjectId, Types, type QueryFilter } from "mongoose";
import { CATEGORY_VALUES, STATUS_VALUES, type Category, type ProductStatus } from "@/lib/constants";
import type { MovementDTO, ProductDTO, SaleDTO } from "@/lib/types";
import { Movement } from "@/models/movement";
import { Product, type ProductDoc } from "@/models/product";
import { Sale } from "@/models/sale";
import { connectDB } from "./db";
import { toMovementDTO, toProductDTO, toSaleDTO } from "./mappers";

/** Vista del inventario. "stock" = todo lo que no se ha vendido. */
export type InventoryView = "stock" | ProductStatus;

export type InventoryFilters = {
  q?: string;
  view?: InventoryView;
  holder?: string;
  category?: string;
};

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function baseFilter({ q, holder, category }: InventoryFilters) {
  const filter: QueryFilter<ProductDoc> = {};
  if (holder && isValidObjectId(holder)) filter.holder = new Types.ObjectId(holder);
  if (category && CATEGORY_VALUES.includes(category as Category)) filter.category = category as Category;
  if (q?.trim()) {
    const words = q.trim().split(/\s+/).slice(0, 5);
    filter.$and = words.map((w) => {
      const rx = new RegExp(escapeRegex(w), "i");
      return {
        $or: [{ model: rx }, { brand: rx }, { imei: rx }, { color: rx }, { storage: rx }, { details: rx }],
      };
    });
  }
  return filter;
}

export async function listProducts(filters: InventoryFilters): Promise<ProductDTO[]> {
  await connectDB();
  const filter = baseFilter(filters);
  const view = filters.view ?? "stock";
  if (view === "stock") filter.status = { $ne: "vendido" };
  else filter.status = view;

  const docs = await Product.find(filter)
    .sort(view === "vendido" ? { soldAt: -1, updatedAt: -1 } : { createdAt: -1 })
    .limit(300)
    .populate("owner holder", "name")
    .lean();
  return docs.map(toProductDTO);
}

/** Conteos por estado con los mismos filtros de búsqueda, poseedor y categoría. */
export async function countByStatus(filters: InventoryFilters) {
  await connectDB();
  const rows = await Product.aggregate<{ _id: ProductStatus; n: number }>([
    { $match: baseFilter(filters) },
    { $group: { _id: "$status", n: { $sum: 1 } } },
  ]);
  const counts = Object.fromEntries(STATUS_VALUES.map((s) => [s, 0])) as Record<ProductStatus, number>;
  for (const r of rows) counts[r._id] = r.n;
  return { ...counts, stock: counts.disponible + counts.apartado + counts.reparacion };
}

export async function getProduct(id: string): Promise<ProductDTO | null> {
  if (!isValidObjectId(id)) return null;
  await connectDB();
  const doc = await Product.findById(id).populate("owner holder", "name").lean();
  return doc ? toProductDTO(doc) : null;
}

export async function getProductMovements(id: string): Promise<MovementDTO[]> {
  await connectDB();
  const docs = await Movement.find({ product: id })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate("by", "name")
    .lean();
  return docs.map(toMovementDTO);
}

export async function getProductSales(id: string): Promise<SaleDTO[]> {
  await connectDB();
  const docs = await Sale.find({ product: id })
    .sort({ soldAt: -1 })
    .populate("owner holder soldBy", "name")
    .lean();
  return docs.map(toSaleDTO);
}
