import Link from "next/link";
import type { ReactNode } from "react";
import { formatCOP } from "@/lib/format";
import { formatDay, type AgedProduct } from "@/lib/server/stats";
import { productTitle, type ProductDTO } from "@/lib/types";
import { Thumb } from "../ventas/sale-bits";

/** Fila de producto: toda la fila lleva a la ficha. */
function ProductRow({
  product,
  detail,
  aside,
  asideDetail,
}: {
  product: ProductDTO;
  detail: ReactNode;
  aside: ReactNode;
  asideDetail: ReactNode;
}) {
  return (
    <li className="relative flex items-center gap-3 p-3">
      <Thumb photo={product.photos[0]} category={product.category} className="size-12" />
      <div className="grid min-w-0 flex-1 gap-0.5 text-sm">
        <Link
          href={`/productos/${product.id}`}
          className="font-condensed line-clamp-2 text-[1.02rem] leading-snug font-bold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
        >
          {productTitle(product)}
        </Link>
        <span className="text-muted-foreground">{detail}</span>
      </div>
      <div className="grid shrink-0 justify-items-end text-right text-sm">
        {aside}
        {asideDetail}
      </div>
    </li>
  );
}

/** "Lo tiene Kevin", o "5 unidades, lo tiene Kevin" para accesorios con stock. */
function heldBy(p: ProductDTO) {
  return p.stock > 1 ? `${p.stock} unidades, lo tiene ${p.holder.name}` : `Lo tiene ${p.holder.name}`;
}

/** Disponibles que llevan más de STALE_DAYS días; el más viejo arriba. */
export function StaleRows({ items }: { items: AgedProduct[] }) {
  return (
    <ul className="bg-card divide-y rounded-2xl border">
      {items.map(({ product, days }) => (
        <ProductRow
          key={product.id}
          product={product}
          detail={heldBy(product)}
          aside={<span className="font-semibold whitespace-nowrap tabular-nums">{days} días</span>}
          asideDetail={
            <span className="text-muted-foreground whitespace-nowrap tabular-nums">
              {formatCOP(product.askingPrice)}
            </span>
          }
        />
      ))}
    </ul>
  );
}

/** Apartados, con los vencidos marcados en rojo. */
export function ReservationRows({ items, now }: { items: ProductDTO[]; now: Date }) {
  return (
    <ul className="bg-card divide-y rounded-2xl border">
      {items.map((product) => {
        const until = product.reservation?.until ? new Date(product.reservation.until) : null;
        const expired = until ? until.getTime() < now.getTime() : false;
        const forName = product.reservation?.forName;
        return (
          <ProductRow
            key={product.id}
            product={product}
            detail={`${forName ? `Para ${forName}, l` : "L"}o tiene ${product.holder.name}`}
            aside={
              <span className="font-semibold whitespace-nowrap tabular-nums">
                {formatCOP(product.askingPrice)}
              </span>
            }
            asideDetail={
              until ? (
                expired ? (
                  <span className="text-destructive font-medium whitespace-nowrap">
                    Venció el {formatDay(until, now)}
                  </span>
                ) : (
                  <span className="text-muted-foreground whitespace-nowrap">
                    Hasta el {formatDay(until, now)}
                  </span>
                )
              ) : (
                <span className="text-muted-foreground whitespace-nowrap">Sin fecha límite</span>
              )
            }
          />
        );
      })}
    </ul>
  );
}
