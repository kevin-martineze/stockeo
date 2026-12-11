export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME ?? "Stockeo";

export const CATEGORIES = [
  { value: "celular", label: "Celular" },
  { value: "tablet", label: "Tablet" },
  { value: "portatil", label: "Portátil" },
  { value: "reloj", label: "Reloj" },
  { value: "audio", label: "Audio" },
  { value: "consola", label: "Consola" },
  { value: "accesorio", label: "Accesorio" },
  { value: "otro", label: "Otro" },
] as const;
export type Category = (typeof CATEGORIES)[number]["value"];
export const CATEGORY_VALUES = CATEGORIES.map((c) => c.value) as [Category, ...Category[]];

/**
 * Categorías que se manejan por unidades (stock). Las demás son equipos únicos:
 * cada celular, tablet o portátil es su propio producto, con su IMEI y su batería.
 */
export const MULTI_UNIT_CATEGORIES: readonly Category[] = ["accesorio", "audio", "otro"];
export const isUniqueItem = (category: Category) => !MULTI_UNIT_CATEGORIES.includes(category);

export const STATUSES = [
  { value: "disponible", label: "Disponible" },
  { value: "apartado", label: "Apartado" },
  { value: "reparacion", label: "En reparación" },
  { value: "vendido", label: "Vendido" },
] as const;
export type ProductStatus = (typeof STATUSES)[number]["value"];
export const STATUS_VALUES = STATUSES.map((s) => s.value) as [ProductStatus, ...ProductStatus[]];

export const CONDITIONS = [
  { value: "nuevo", label: "Nuevo" },
  { value: "como_nuevo", label: "Como nuevo" },
  { value: "usado", label: "Usado" },
  { value: "con_detalles", label: "Con detalles" },
] as const;
export type Condition = (typeof CONDITIONS)[number]["value"];
export const CONDITION_VALUES = CONDITIONS.map((c) => c.value) as [Condition, ...Condition[]];

export const PAYMENT_METHODS = [
  { value: "efectivo", label: "Efectivo" },
  { value: "transferencia", label: "Transferencia" },
  { value: "nequi", label: "Nequi" },
  { value: "daviplata", label: "Daviplata" },
  { value: "otro", label: "Otro" },
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]["value"];
export const PAYMENT_METHOD_VALUES = PAYMENT_METHODS.map((m) => m.value) as [
  PaymentMethod,
  ...PaymentMethod[],
];

/** Revisión rápida de un equipo usado antes de comprarlo o venderlo. */
export const CHECKS = [
  { key: "icloudFree", label: "Cuenta libre (iCloud / Google)" },
  { key: "faceId", label: "Face ID o huella funciona" },
  { key: "originalScreen", label: "Pantalla original" },
  { key: "originalBattery", label: "Batería original" },
] as const;
export type CheckKey = (typeof CHECKS)[number]["key"];

export const MOVEMENT_TYPES = [
  "creado",
  "editado",
  "precio",
  "poseedor",
  "estado",
  "stock",
  "apartado",
  "liberado",
  "vendido",
] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

/** Días sin venderse a partir de los cuales un producto se marca como estancado. */
export const STALE_DAYS = 15;

export function labelOf<T extends { value: string; label: string }>(
  list: readonly T[],
  value: string | null | undefined,
) {
  return list.find((i) => i.value === value)?.label ?? value ?? "";
}
