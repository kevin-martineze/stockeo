import {
  Cable,
  Gamepad2,
  Headphones,
  Laptop,
  Package,
  Smartphone,
  Tablet,
  Watch,
  type LucideIcon,
} from "lucide-react";
import { STATUSES, labelOf, type Category, type ProductStatus } from "@/lib/constants";
import { formatCOP, initials } from "@/lib/format";
import { cn } from "@/lib/utils";

/* Piezas visuales compartidas por inventario, ventas, resumen y miembros. */

export const CATEGORY_ICON: Record<Category, LucideIcon> = {
  celular: Smartphone,
  tablet: Tablet,
  portatil: Laptop,
  reloj: Watch,
  audio: Headphones,
  consola: Gamepad2,
  accesorio: Cable,
  otro: Package,
};

/** La etiqueta amarilla de precio. Es el elemento memorable: úsala solo para precios de venta. */
export function PriceTag({
  value,
  size = "md",
  className,
}: {
  value: number | null | undefined;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "price-tag",
        size === "sm" && "text-[0.8rem]",
        size === "md" && "text-[0.95rem]",
        size === "lg" && "px-4 py-1.5 pl-7 text-[1.6rem]",
        className,
      )}
    >
      <span className="sr-only">Precio: </span>
      {formatCOP(value)}
    </span>
  );
}

const STATUS_STYLE: Record<ProductStatus, string> = {
  disponible: "text-st-disponible bg-st-disponible/10",
  apartado: "text-st-apartado bg-st-apartado/12",
  reparacion: "text-st-reparacion bg-st-reparacion/10",
  vendido: "text-st-vendido bg-st-vendido/12",
};

export function StatusBadge({ status, className }: { status: ProductStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold",
        STATUS_STYLE[status],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {labelOf(STATUSES, status)}
    </span>
  );
}

/** Salud de batería: verde ≥ 85, ámbar 80–84, rojo < 80 (Apple recomienda cambio bajo 80). */
export function Battery({ value, className }: { value: number | null | undefined; className?: string }) {
  if (value == null) return null;
  const tone =
    value >= 85 ? "text-st-disponible" : value >= 80 ? "text-st-apartado" : "text-destructive";
  return (
    <span className={cn("inline-flex items-center gap-1 tabular-nums", className)}>
      <span
        aria-hidden
        className={cn("relative inline-block h-[0.7em] w-[1.35em] rounded-[2px] border border-current", tone)}
      >
        <span
          className="absolute inset-y-[1px] left-[1px] rounded-[1px] bg-current"
          style={{ width: `calc(${Math.max(4, value)}% - 2px)` }}
        />
        <span className="absolute top-1/2 -right-[3px] h-[40%] w-[2px] -translate-y-1/2 rounded-r-sm bg-current" />
      </span>
      <span>
        <span className="sr-only">Batería al </span>
        {value}%
      </span>
    </span>
  );
}

/** Persona (dueño, poseedor, vendedor) con iniciales. */
export function MemberChip({
  name,
  label,
  className,
}: {
  name: string;
  label?: string;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <span
        aria-hidden
        className="bg-secondary text-secondary-foreground flex size-6 shrink-0 items-center justify-center rounded-full text-[0.65rem] font-bold"
      >
        {initials(name)}
      </span>
      <span className="truncate">
        {label ? <span className="sr-only">{label}: </span> : null}
        {name}
      </span>
    </span>
  );
}
