import { CHECKS, type CheckKey, type Condition } from "./constants";
import { formatCOP } from "./format";
import { productTitle } from "./types";

/** Datos de un producto que van a una publicación de Facebook Marketplace. */
export type MarketplaceProduct = {
  brand: string;
  model: string;
  storage: string;
  color: string;
  batteryHealth: number | null;
  condition: Condition;
  checks?: Partial<Record<CheckKey, boolean | null>>;
  details: string;
  accessories: string[];
  askingPrice: number;
};

/** Cada campo del formulario "Crear publicación" de Marketplace, listo para copiar. */
export type MarketplaceListing = {
  title: string;
  /** Solo dígitos: el campo de precio de Marketplace no acepta puntos. */
  price: string;
  /** Precio con formato, para mostrarlo en la app. */
  priceLabel: string;
  /** La opción que se elige en "Estado" de Marketplace. */
  condition: string;
  description: string;
};

/** Marketplace corta el título largo; se deja margen. */
const MAX_TITLE = 99;

/** Opciones de "Estado" de Marketplace en español. */
const MARKETPLACE_CONDITION: Record<Condition, string> = {
  nuevo: "Nuevo",
  como_nuevo: "Usado - Como nuevo",
  usado: "Usado - Buen estado",
  con_detalles: "Usado - Aceptable",
};

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
/** Pasa a minúscula la inicial, salvo nombres como "Face ID" (la palabra siguiente es una sigla). */
const lower = (s: string) => {
  const [first = "", second = ""] = s.split(" ");
  const isName = /[A-Z]/.test(first.slice(1)) || (second.length > 1 && second === second.toUpperCase() && /[A-Z]/.test(second));
  return s && !isName ? s.charAt(0).toLowerCase() + s.slice(1) : s;
};
/** Termina la frase con punto si no trae signo de cierre. */
const sentence = (s: string) => {
  const t = s.trim();
  return !t || /[.!?…]$/.test(t) ? t : `${t}.`;
};

export function buildMarketplaceListing(p: MarketplaceProduct): MarketplaceListing {
  const name = productTitle(p);
  const color = p.color.trim();
  const title = (color ? `${name} ${lower(color)}` : name).slice(0, MAX_TITLE).trim();

  const lines: string[] = [];
  lines.push(sentence(color ? `${name}, ${lower(color)}` : name));

  if (typeof p.batteryHealth === "number" && p.batteryHealth > 0) {
    lines.push(`Batería al ${Math.round(p.batteryHealth)} %.`);
  }

  const checked = CHECKS.filter((c) => p.checks?.[c.key] === true).map((c) => lower(c.label));
  if (checked.length) lines.push(sentence(`Revisado: ${checked.join(", ")}`));

  const details = p.details
    .split(/[\r\n]+/)
    .map((line) => sentence(cap(line.replace(/\s+/g, " ").trim())))
    .filter(Boolean)
    .join(" ");
  if (details) lines.push(details);

  const accessories = p.accessories.map((a) => a.trim()).filter(Boolean);
  if (accessories.length) lines.push(sentence(`Incluye ${accessories.join(", ")}`));

  const hasPrice = Number.isFinite(p.askingPrice) && p.askingPrice > 0;
  return {
    title,
    price: hasPrice ? String(Math.round(p.askingPrice)) : "",
    priceLabel: hasPrice ? formatCOP(p.askingPrice) : "",
    condition: MARKETPLACE_CONDITION[p.condition],
    description: lines.join("\n"),
  };
}

/** Página de "Crear publicación" de artículo. En el celular la abre la app de Facebook si está instalada. */
export const MARKETPLACE_CREATE_URL = "https://www.facebook.com/marketplace/create/item";
