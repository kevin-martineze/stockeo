import type { Category, CheckKey, Condition, PaymentMethod, ProductStatus } from "./constants";

/** Objetos planos (ids como string) que pasan de Server Components a Client Components. */

export type MemberRef = { id: string; name: string };

export type ProductDTO = {
  id: string;
  category: Category;
  brand: string;
  model: string;
  storage: string;
  color: string;
  imei: string;
  batteryHealth: number | null;
  condition: Condition;
  checks: Partial<Record<CheckKey, boolean | null>>;
  details: string;
  accessories: string[];
  photos: string[];
  costPrice: number;
  askingPrice: number;
  minPrice: number | null;
  owner: MemberRef;
  holder: MemberRef;
  stock: number;
  status: ProductStatus;
  reservation: { forName: string; phone: string; until: string | null } | null;
  purchasedFrom: string;
  purchasedAt: string | null;
  soldAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SaleDTO = {
  id: string;
  productId: string;
  title: string;
  category: Category | null;
  photo: string | null;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  total: number;
  profit: number;
  owner: MemberRef;
  holder: MemberRef;
  soldBy: MemberRef;
  buyerName: string;
  buyerPhone: string;
  method: PaymentMethod;
  warrantyDays: number;
  soldAt: string;
};

export type MovementDTO = {
  id: string;
  type: string;
  summary: string;
  by: MemberRef;
  createdAt: string;
};

export type ActionState = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
} | null;

/** "iPhone 16 Pro 128 GB", "Samsung Galaxy S23 Ultra 512 GB". Apple se omite: sus modelos ya se reconocen. */
export function productTitle(p: Pick<ProductDTO, "brand" | "model" | "storage">) {
  const brand = p.brand?.trim() ?? "";
  const showBrand =
    brand && brand.toLowerCase() !== "apple" && !p.model.toLowerCase().startsWith(brand.toLowerCase());
  return `${showBrand ? `${brand} ` : ""}${p.model}${p.storage ? ` ${p.storage}` : ""}`.trim();
}
