import { MessageCircle } from "lucide-react";
import { CATEGORY_ICON } from "@/components/product/bits";
import type { Category } from "@/lib/constants";
import { formatCOP } from "@/lib/format";
import { cn } from "@/lib/utils";

/* Piezas de /ventas que también usa /resumen. */

/** Foto del producto o, si no hay, el ícono de su categoría. */
export function Thumb({
  photo,
  category,
  className,
}: {
  photo: string | null | undefined;
  category: Category | null | undefined;
  className?: string;
}) {
  const base = "size-14 shrink-0 rounded-lg border bg-muted";
  if (photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- fotos subidas por el grupo, sin optimizar
      <img src={photo} alt="" loading="lazy" className={cn(base, "object-cover", className)} />
    );
  }
  const Icon = CATEGORY_ICON[category ?? "otro"] ?? CATEGORY_ICON.otro;
  return (
    <span aria-hidden className={cn(base, "text-muted-foreground flex items-center justify-center", className)}>
      <Icon className="size-[45%]" />
    </span>
  );
}

/** Ganancia con signo: verde si gana, rojo si pierde. */
export function Profit({ value, className }: { value: number; className?: string }) {
  const tone =
    value > 0 ? "text-st-disponible" : value < 0 ? "text-destructive" : "text-muted-foreground";
  return (
    <span className={cn("font-medium whitespace-nowrap tabular-nums", tone, className)}>
      <span className="sr-only">{value < 0 ? "Pérdida: " : "Ganancia: "}</span>
      {value > 0 ? "+" : value < 0 ? "−" : ""}
      {formatCOP(Math.abs(value))}
    </span>
  );
}

/**
 * Enlace de WhatsApp a partir de un número escrito a mano.
 * 10 dígitos que empiezan por 3 son celulares de Colombia: se les antepone 57.
 */
export function whatsappHref(phone: string | null | undefined) {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (/^3\d{9}$/.test(digits)) return `https://wa.me/57${digits}`;
  if (/^573\d{9}$/.test(digits)) return `https://wa.me/${digits}`;
  if (phone.trim().startsWith("+") && digits.length >= 8) return `https://wa.me/${digits}`;
  return null;
}

/** Enlace "WhatsApp" que abre el chat con el comprador. Queda por encima del enlace de la fila. */
export function WhatsAppLink({
  phone,
  name,
  className,
}: {
  phone: string;
  name: string;
  className?: string;
}) {
  const href = whatsappHref(phone);
  if (!href) {
    return <span className={cn("text-muted-foreground tabular-nums", className)}>{phone}</span>;
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "relative z-10 inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline",
        className,
      )}
    >
      <MessageCircle className="size-3.5" aria-hidden />
      WhatsApp
      <span className="sr-only">
        {" "}
        de {name || "el comprador"} (se abre en otra pestaña)
      </span>
    </a>
  );
}
