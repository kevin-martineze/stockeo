import Link from "next/link";
import { MemberChip } from "@/components/product/bits";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PAYMENT_METHODS, labelOf } from "@/lib/constants";
import { formatCOP } from "@/lib/format";
import { addDays, formatDay } from "@/lib/server/stats";
import type { SaleDTO } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Profit, Thumb, WhatsAppLink } from "./sale-bits";

/** "Garantía hasta 9 ene", o "Garantía venció el 9 ene" si ya pasó. Nada si no tiene garantía. */
function Warranty({ sale, now, className }: { sale: SaleDTO; now: Date; className?: string }) {
  if (!sale.warrantyDays || sale.warrantyDays <= 0) return null;
  const end = addDays(sale.soldAt, sale.warrantyDays);
  const active = end.getTime() >= now.getTime();
  return (
    <span className={cn(active ? "text-foreground" : "text-muted-foreground", className)}>
      {active ? "Garantía hasta " : "Garantía venció el "}
      {formatDay(end, now)}
    </span>
  );
}

function Quantity({ sale, className }: { sale: SaleDTO; className?: string }) {
  if (sale.quantity <= 1) return null;
  return (
    <span className={cn("text-muted-foreground tabular-nums", className)}>
      {sale.quantity} unidades a {formatCOP(sale.unitPrice)}
    </span>
  );
}

const productHref = (sale: SaleDTO) => `/productos/${sale.productId}`;

/** Móvil: filas apiladas. Toda la fila lleva a la ficha; el enlace de WhatsApp queda por encima. */
export function SalesRows({ sales, now }: { sales: SaleDTO[]; now: Date }) {
  return (
    <ul className="bg-card divide-y rounded-2xl border lg:hidden">
      {sales.map((sale) => (
        <li key={sale.id} className="relative flex gap-3 p-3">
          <Thumb photo={sale.photo} category={sale.category} />
          <div className="grid min-w-0 flex-1 gap-0.5 text-sm">
            <div className="flex items-start justify-between gap-3">
              <Link
                href={productHref(sale)}
                className="font-condensed line-clamp-2 text-[1.05rem] leading-snug font-bold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
              >
                {sale.title}
              </Link>
              <span className="text-[1.05rem] leading-snug font-bold whitespace-nowrap tabular-nums">
                {formatCOP(sale.total)}
              </span>
            </div>
            <div className="text-muted-foreground flex items-baseline justify-between gap-3">
              <span className="truncate">
                {formatDay(sale.soldAt, now)}, {labelOf(PAYMENT_METHODS, sale.method)}
              </span>
              <Profit value={sale.profit} />
            </div>
            <Quantity sale={sale} />
            <p className="text-muted-foreground">
              Vendió <span className="text-foreground">{sale.soldBy.name}</span>
              {sale.buyerName ? (
                <>
                  {" "}a <span className="text-foreground">{sale.buyerName}</span>
                </>
              ) : null}
            </p>
            {sale.buyerPhone || sale.warrantyDays > 0 ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                {sale.buyerPhone ? <WhatsAppLink phone={sale.buyerPhone} name={sale.buyerName} /> : null}
                <Warranty sale={sale} now={now} />
              </div>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Escritorio (md+): tabla. */
export function SalesTable({ sales, now }: { sales: SaleDTO[]; now: Date }) {
  return (
    <div className="bg-card hidden overflow-hidden rounded-2xl border lg:block">
      <Table>
        <TableHeader>
          <TableRow className="text-muted-foreground hover:bg-transparent [&_th]:text-muted-foreground">
            <TableHead className="min-w-56 pl-4">Producto</TableHead>
            <TableHead>Fecha</TableHead>
            <TableHead>Vendió</TableHead>
            <TableHead>Comprador</TableHead>
            <TableHead>Pago</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead className="pr-4 text-right">Ganancia</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sales.map((sale) => (
            <TableRow key={sale.id}>
              <TableCell className="py-2.5 pl-4">
                <div className="flex items-center gap-3">
                  <Thumb photo={sale.photo} category={sale.category} className="size-10" />
                  <div className="grid min-w-0">
                    <Link
                      href={productHref(sale)}
                      className="font-condensed max-w-[28ch] text-[1rem] leading-snug font-bold whitespace-normal underline-offset-4 hover:underline"
                    >
                      {sale.title}
                    </Link>
                    <Quantity sale={sale} className="text-xs" />
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <div className="grid">
                  <span>{formatDay(sale.soldAt, now)}</span>
                  <Warranty sale={sale} now={now} className="text-xs" />
                </div>
              </TableCell>
              <TableCell>
                <MemberChip name={sale.soldBy.name} label="Vendió" />
              </TableCell>
              <TableCell>
                <div className="grid justify-items-start">
                  <span className={sale.buyerName ? undefined : "text-muted-foreground"}>
                    {sale.buyerName || "Sin nombre"}
                  </span>
                  {sale.buyerPhone ? (
                    <WhatsAppLink phone={sale.buyerPhone} name={sale.buyerName} className="text-xs" />
                  ) : null}
                </div>
              </TableCell>
              <TableCell>{labelOf(PAYMENT_METHODS, sale.method)}</TableCell>
              <TableCell className="text-right font-bold tabular-nums">{formatCOP(sale.total)}</TableCell>
              <TableCell className="pr-4 text-right">
                <Profit value={sale.profit} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
