import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { formatCOP } from "@/lib/format";
import { listActiveMembers } from "@/lib/server/members";
import { requireUser } from "@/lib/server/session";
import {
  compareMonths,
  currentMonth,
  isObjectIdString,
  listSales,
  monthLabel,
  monthName,
  monthParam,
  monthRange,
  parseMonth,
  plural,
  shiftMonth,
  totalsOf,
  type SalesTotals,
  type YearMonth,
} from "@/lib/server/stats";
import type { MemberRef } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SalesRows, SalesTable } from "./sales-list";
import { SellerFilter } from "./seller-filter";

export const metadata: Metadata = { title: "Ventas" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** El mes en curso no va en la URL: /ventas siempre muestra el mes actual. */
function ventasHref(month: YearMonth, today: YearMonth, sellerId: string | null) {
  const params = new URLSearchParams();
  if (compareMonths(month, today) !== 0) params.set("mes", monthParam(month));
  if (sellerId) params.set("por", sellerId);
  const query = params.toString();
  return query ? `/ventas?${query}` : "/ventas";
}

export default async function VentasPage({ searchParams }: { searchParams: SearchParams }) {
  await requireUser();
  const params = await searchParams;
  const now = new Date();
  const today = currentMonth(now);

  const asked = parseMonth(first(params.mes));
  const month = asked && compareMonths(asked, today) <= 0 ? asked : today;
  const isCurrent = compareMonths(month, today) === 0;
  const por = first(params.por);
  const sellerId = isObjectIdString(por) ? por : null;

  const [sales, members] = await Promise.all([
    listSales({ range: monthRange(month), soldBy: sellerId }),
    listActiveMembers(),
  ]);

  // Quien vendió puede estar desactivado: igual se muestra en el filtro.
  const seller: MemberRef | null = sellerId
    ? (members.find((m) => m.id === sellerId) ?? sales[0]?.soldBy ?? { id: sellerId, name: "Esa persona" })
    : null;
  const options = seller && !members.some((m) => m.id === seller.id) ? [...members, seller] : members;

  const prev = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  const name = monthName(month, now);

  return (
    <>
      <PageHeader
        title="Ventas"
        actions={
          <>
            <nav aria-label="Mes" className="flex items-center gap-1">
              <Button asChild variant="outline" size="icon">
                <Link href={ventasHref(prev, today, sellerId)} aria-label={`Ver ${monthName(prev, now)}`}>
                  <ChevronLeft aria-hidden />
                </Link>
              </Button>
              <span className="min-w-[8.5rem] text-center font-medium tabular-nums">{monthLabel(month)}</span>
              {isCurrent ? (
                <Button variant="outline" size="icon" disabled aria-label="Ya estás en el mes actual">
                  <ChevronRight aria-hidden />
                </Button>
              ) : (
                <Button asChild variant="outline" size="icon">
                  <Link href={ventasHref(next, today, sellerId)} aria-label={`Ver ${monthName(next, now)}`}>
                    <ChevronRight aria-hidden />
                  </Link>
                </Button>
              )}
            </nav>
            <SellerFilter
              members={options}
              value={sellerId}
              month={isCurrent ? null : monthParam(month)}
            />
          </>
        }
      />

      {sales.length === 0 ? (
        seller ? (
          <EmptyState
            title={`${seller.name} no ${isCurrent ? "ha vendido nada en lo que va de" : "vendió nada en"} ${name}`}
            description="Prueba con otro mes o mira las ventas de todo el grupo."
            action={
              <Button asChild variant="outline">
                <Link href={ventasHref(month, today, null)}>Ver las ventas de todos</Link>
              </Button>
            }
          />
        ) : (
          <EmptyState
            title={isCurrent ? `Todavía no hay ventas en ${name}` : `En ${name} no hubo ventas`}
            description="Cuando marcas un producto como vendido desde su ficha, la venta aparece aquí con su ganancia."
            action={
              <Button asChild>
                <Link href="/inventario">Ir al inventario</Link>
              </Button>
            }
          />
        )
      ) : (
        <>
          <Summary name={name} isCurrent={isCurrent} seller={seller} totals={totalsOf(sales)} />
          <SalesRows sales={sales} now={now} />
          <SalesTable sales={sales} now={now} />
        </>
      )}
    </>
  );
}

function Num({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("font-semibold whitespace-nowrap tabular-nums", className)}>{children}</span>;
}

/** "En diciembre se vendieron 7 productos por $ 14.300.000, con $ 2.100.000 de ganancia." */
function Summary({
  name,
  isCurrent,
  seller,
  totals,
}: {
  name: string;
  isCurrent: boolean;
  seller: MemberRef | null;
  totals: SalesTotals;
}) {
  const one = totals.units === 1;
  const verb = seller
    ? `${seller.name} ${isCurrent ? "ha vendido" : "vendió"}`
    : isCurrent
      ? one
        ? "se ha vendido"
        : "se han vendido"
      : one
        ? "se vendió"
        : "se vendieron";

  return (
    <p className="mb-5 max-w-[60ch] text-[1.1rem] leading-relaxed text-pretty md:mb-7 md:text-[1.25rem]">
      {isCurrent ? `En lo que va de ${name}` : `En ${name}`} {verb}{" "}
      <Num>{plural(totals.units, "producto", "productos")}</Num> por <Num>{formatCOP(totals.revenue)}</Num>,{" "}
      {totals.profit >= 0 ? (
        <>
          con <Num className={totals.profit > 0 ? "text-st-disponible" : undefined}>{formatCOP(totals.profit)}</Num>{" "}
          de ganancia.
        </>
      ) : (
        <>
          con una pérdida de <Num className="text-destructive">{formatCOP(-totals.profit)}</Num>.
        </>
      )}
    </p>
  );
}
