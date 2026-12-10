import { z } from "zod";
import { CATEGORY_VALUES, CONDITION_VALUES, PAYMENT_METHOD_VALUES } from "./constants";
import { parseCOP } from "./format";

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_.]{3,24}$/, "De 3 a 24 caracteres: letras, números, punto o guion bajo");

const objectId = (message: string) => z.string().regex(/^[a-f0-9]{24}$/i, message);

/** Texto vacío → undefined; "3.200.000" o "3.2m" → 3200000. */
const money = (message = "Escribe un valor en pesos, ej. 3.200.000") =>
  z
    .string()
    .optional()
    .transform((value, ctx) => {
      if (!value?.trim()) return undefined;
      const n = parseCOP(value);
      if (n == null || n < 0) {
        ctx.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      return n;
    });

const optionalInt = (min: number, max: number, message: string) =>
  z
    .string()
    .optional()
    .transform((value, ctx) => {
      if (!value?.trim()) return undefined;
      const n = Number(value.replace(/[^\d]/g, ""));
      if (!Number.isInteger(n) || n < min || n > max) {
        ctx.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      return n;
    });

const triState = z
  .enum(["si", "no", ""])
  .optional()
  .transform((v) => (v === "si" ? true : v === "no" ? false : null));

const optionalDate = z
  .string()
  .optional()
  .transform((v, ctx) => {
    if (!v?.trim()) return undefined;
    const d = new Date(`${v}T12:00:00-05:00`);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "Fecha no válida" });
      return z.NEVER;
    }
    return d;
  });

export const productInputSchema = z.object({
  category: z.enum(CATEGORY_VALUES, { message: "Elige una categoría" }),
  brand: z.string().trim().max(40).default(""),
  model: z.string().trim().min(1, "Escribe el modelo, ej. iPhone 16 Pro").max(80),
  storage: z.string().trim().max(20).default(""),
  color: z.string().trim().max(40).default(""),
  imei: z
    .string()
    .trim()
    .transform((v) => v.replace(/\s/g, ""))
    .refine((v) => v === "" || /^\d{15}$/.test(v), "El IMEI tiene 15 dígitos (márcalo *#06#)")
    .default(""),
  batteryHealth: optionalInt(1, 100, "La batería va de 1 a 100"),
  condition: z.enum(CONDITION_VALUES).default("usado"),
  "checks.icloudFree": triState,
  "checks.faceId": triState,
  "checks.originalScreen": triState,
  "checks.originalBattery": triState,
  details: z.string().trim().max(1000).default(""),
  accessories: z
    .string()
    .default("")
    .transform((v) =>
      v
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 12),
    ),
  photos: z
    .string()
    .default("[]")
    .transform((v, ctx) => {
      try {
        const arr = JSON.parse(v);
        if (Array.isArray(arr) && arr.every((u) => typeof u === "string")) return arr.slice(0, 10);
      } catch {}
      ctx.addIssue({ code: "custom", message: "Las fotos no se pudieron leer, vuelve a subirlas" });
      return z.NEVER;
    }),
  costPrice: money(),
  askingPrice: money().refine((v) => v != null && v > 0, "Ponle precio de venta"),
  minPrice: money(),
  owner: objectId("Elige quién puso la plata"),
  holder: objectId("Elige quién lo tiene"),
  stock: optionalInt(1, 999, "El stock va de 1 a 999"),
  purchasedFrom: z.string().trim().max(80).default(""),
  purchasedAt: optionalDate,
});

export type ProductInput = z.output<typeof productInputSchema>;

export const sellSchema = z.object({
  quantity: optionalInt(1, 999, "Cantidad no válida"),
  unitPrice: money().refine((v) => v != null && v > 0, "Escribe el precio final"),
  soldBy: objectId("Elige quién lo vendió"),
  buyerName: z.string().trim().max(80).default(""),
  buyerPhone: z.string().trim().max(20).default(""),
  method: z.enum(PAYMENT_METHOD_VALUES).default("efectivo"),
  warrantyDays: optionalInt(0, 365, "Días de garantía de 0 a 365"),
  note: z.string().trim().max(300).default(""),
});

export const reserveSchema = z.object({
  forName: z.string().trim().min(1, "¿Para quién lo apartas?").max(80),
  phone: z.string().trim().max(20).default(""),
  until: optionalDate,
});

export const holderSchema = z.object({ holder: objectId("Elige a quién se lo pasas") });

export const priceSchema = z.object({
  askingPrice: money().refine((v) => v != null && v > 0, "Escribe el nuevo precio"),
  minPrice: money(),
});

export const stockSchema = z.object({ stock: optionalInt(1, 999, "El stock va de 1 a 999") });
