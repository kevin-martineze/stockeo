const cop = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

/** $ 3.200.000 */
export function formatCOP(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return "—";
  return cop.format(value);
}

/** Acepta "3.200.000", "$3,200,000", "3200000" o "3.2m" y devuelve pesos enteros. */
export function parseCOP(input: string | number | null | undefined): number | null {
  if (input == null) return null;
  if (typeof input === "number") return Number.isFinite(input) ? Math.round(input) : null;
  const raw = input.trim().toLowerCase();
  if (!raw) return null;
  const millions = raw.match(/^\$?\s*(\d+(?:[.,]\d+)?)\s*(m|millones?|palos?)$/);
  if (millions) return Math.round(parseFloat(millions[1].replace(",", ".")) * 1_000_000);
  const digits = raw.replace(/[^\d]/g, "");
  return digits ? parseInt(digits, 10) : null;
}

const dateFmt = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("es-CO", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

export function formatDate(value: Date | string | null | undefined) {
  if (!value) return "—";
  return dateFmt.format(new Date(value));
}

export function formatDateTime(value: Date | string | null | undefined) {
  if (!value) return "—";
  return dateTimeFmt.format(new Date(value));
}

const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" });

/** "hace 3 días", "ayer", "hoy" */
export function formatRelative(value: Date | string | null | undefined) {
  if (!value) return "—";
  const days = Math.round((new Date(value).getTime() - Date.now()) / 86_400_000);
  if (days === 0) return "hoy";
  if (Math.abs(days) < 30) return rtf.format(days, "day");
  const months = Math.round(days / 30);
  return rtf.format(months, "month");
}

export function daysSince(value: Date | string | null | undefined) {
  if (!value) return 0;
  return Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000);
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
