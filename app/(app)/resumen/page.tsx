import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { MemberChip } from "@/components/product/bits";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { STALE_DAYS } from "@/lib/constants";
import { formatCOP } from "@/lib/format";
import { requireUser } from "@/lib/server/session";
import {
  countRecords,
  currentMonth,
  inventoryByHolder,
  listReservations,
  listStaleProducts,
  monthName,
  monthRange,
  plural,
  profitByOwner,
  salesThisVsLastMonth,
  type HolderRow,
  type MonthSales,
  type OwnerProfit,
} from "@/lib/server/stats";
import { cn } from "@/lib/utils";
import { Profit } from "../ventas/sale-bits";
import { HoldersTable, sumHolders, type InventoryTotals } from "./holders";
import { ReservationRows, StaleRows } from "./product-rows";

export const metadata: Metadata = { title: "Resumen" };

export default async function ResumenPage() {
  await requireUser();
  const now = new Date();

  const [records, holders, months, owners, stale, reservations] = await Promise.all([
    countRecords(),
    inventoryByHolder(),
    salesThisVsLastMonth(now),
    profitByOwner(monthRange(currentMonth(now))),
    listStaleProducts(now),
    listReservations(),
  ]);

  if (records.products === 0 && records.sales === 0) {
    return (
      <>
        <PageHeader title="Resumen" />
        <EmptyState
          title="Todavía no hay nada que resumir"
          description="Agrega el primer producto y aquí verás quién tiene qué, cuánta plata hay en stock y cómo van las ventas del mes."
          action={
            <Button asChild>
              <Link href="/productos/nuevo">Agregar producto</Link>
            </Button>
          }
        />
      </>
    );
  }

  const totals = sumHolders(holders);
  const expired = reservations.filter(
    (p) => p.reservation?.until && new Date(p.reservation.until).getTime() < now.getTime(),
  ).length;

  return (
    <>
      <PageHeader title="Resumen" />

      <div className="grid gap-10 md:gap-12">
        <InventoryIntro rows={holders} totals={totals} />

        {holders.length > 0 ? (
          <Section id="quien-tiene" title="Quién tiene qué">
            <HoldersTable rows={holders} totals={totals} />
          </Section>
        ) : null}

        <Section id="ventas-mes" title={`Ventas de ${monthName(months.current.month, now)}`}>
          <MonthSalesBlock current={months.current} previous={months.previous} owners={owners} now={now} />
        </Section>

        <div className="grid gap-10 md:gap-12 xl:grid-cols-2 xl:gap-8">
          <Section
            id="apartados"
            title="Apartados"
            description={
              expired > 0
                ? `${expired === 1 ? "1 ya venció" : `${expired} ya vencieron`}: confirma con el cliente o libéralo desde la ficha.`
                : undefined
            }
          >
            {reservations.length > 0 ? (
              <ReservationRows items={reservations} now={now} />
            ) : (
              <p className="text-muted-foreground">No hay productos apartados.</p>
            )}
          </Section>

          <Section
            id="sin-venderse"
            title={`Llevan más de ${STALE_DAYS} días sin venderse`}
            description="Contados desde la compra, o desde que se agregaron si no tienen fecha de compra."
          >
            {stale.length > 0 ? (
              <StaleRows items={stale} />
            ) : (
              <p className="text-muted-foreground">
                Nada disponible lleva más de {STALE_DAYS} días sin venderse.
              </p>
            )}
          </Section>
        </div>
      </div>
    </>
  );
}

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="grid content-start gap-3">
      <div className="grid gap-1">
        <h2
          id={id}
          className="font-condensed text-[1.45rem] leading-tight font-extrabold tracking-tight md:text-[1.56rem]"
        >
          {title}
        </h2>
        {description ? <p className="text-muted-foreground max-w-[60ch] text-sm">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Num({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("font-semibold whitespace-nowrap tabular-nums", className)}>{children}</span>;
}

const list = new Intl.ListFormat("es", { type: "conjunction" });

/**
 * "Hay 9 productos disponibles por $ 21.400.000 a precio de venta. Invertido en ese stock: $ 17.900.000.
 * Kevin tiene 4, Saúl 3 y Miguel 2."
 */
function InventoryIntro({ rows, totals }: { rows: HolderRow[]; totals: InventoryTotals }) {
  const n = totals.disponibles;
  const withStock = rows.filter((r) => r.disponibles > 0).sort((a, b) => b.disponibles - a.disponibles);

  let who: string | null = null;
  if (withStock.length === 1) {
    who = n === 1 ? `Lo tiene ${withStock[0]!.holder.name}.` : `${withStock[0]!.holder.name} los tiene todos.`;
  } else if (withStock.length > 1) {
    who = `${list.format(
      withStock.map((r, i) => (i === 0 ? `${r.holder.name} tiene ${r.disponibles}` : `${r.holder.name} ${r.disponibles}`)),
    )}.`;
  }

  const { apartados: a, reparacion: r } = totals;
  let others: string | null = null;
  if (a > 0 && r > 0) {
    others = `${a} ${a === 1 ? "está apartado" : "están apartados"} y ${r} en reparación.`;
  } else if (a > 0) {
    others = `${a} ${a === 1 ? "está apartado" : "están apartados"}.`;
  } else if (r > 0) {
    others = `${r} ${r === 1 ? "está" : "están"} en reparación.`;
  }

  return (
    <p className="max-w-[60ch] text-[1.1rem] leading-relaxed text-pretty md:text-[1.25rem]">
      {n > 0 ? (
        <>
          Hay <Num>{plural(n, "producto disponible", "productos disponibles")}</Num> por{" "}
          <Num>{formatCOP(totals.valorDisponible)}</Num> a precio de venta. Invertido en ese stock:{" "}
          <Num>{formatCOP(totals.capitalDisponible)}</Num>. {who}
          {others ? ` Además, ${others}` : null}
        </>
      ) : others ? (
        <>No hay productos disponibles ahora mismo. {others}</>
      ) : (
        <>
          No queda nada en el inventario.{" "}
          <Link href="/productos/nuevo" className="font-medium underline underline-offset-4">
            Agrega un producto
          </Link>{" "}
          cuando compren el próximo.
        </>
      )}
    </p>
  );
}

function profitWords(profit: number) {
  return profit >= 0 ? (
    <>
      <Num className={profit > 0 ? "text-st-disponible" : undefined}>{formatCOP(profit)}</Num> de ganancia
    </>
  ) : (
    <>
      una pérdida de <Num className="text-destructive">{formatCOP(-profit)}</Num>
    </>
  );
}

const capitalize = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;

/** Mes en curso frente al anterior, en frases y una tabla corta, más la ganancia por dueño. */
function MonthSalesBlock({
  current,
  previous,
  owners,
  now,
}: {
  current: MonthSales;
  previous: MonthSales & { unitsToDate: number };
  owners: OwnerProfit[];
  now: Date;
}) {
  const cur = monthName(current.month, now);
  const prev = monthName(previous.month, now);

  if (current.units === 0 && previous.units === 0) {
    return (
      <p className="text-muted-foreground max-w-[60ch]">
        Ni en {prev} ni en lo que va de {cur} hay ventas registradas.
      </p>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-10">
      <div className="grid content-start gap-4">
        <p className="max-w-[60ch] leading-relaxed text-pretty">
          {current.units > 0 ? (
            <>
              En lo que va de {cur} {current.units === 1 ? "se ha vendido" : "se han vendido"}{" "}
              <Num>{plural(current.units, "producto", "productos")}</Num> por{" "}
              <Num>{formatCOP(current.revenue)}</Num>, con {profitWords(current.profit)}.
            </>
          ) : (
            <>En lo que va de {cur} no se ha vendido nada.</>
          )}{" "}
          {previous.units > 0 ? (
            <>
              {capitalize(prev)} cerró con <Num>{plural(previous.units, "vendido", "vendidos")}</Num>,{" "}
              <Num>{formatCOP(previous.revenue)}</Num> en ventas y {profitWords(previous.profit)}. A estas
              alturas de {prev} iban <Num>{previous.unitsToDate}</Num>.
            </>
          ) : (
            <>En {prev} no hubo ventas.</>
          )}
        </p>

        <div className="bg-card max-w-lg overflow-hidden rounded-2xl border">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent [&_th]:text-muted-foreground">
                <TableHead className="pl-4">
                  <span className="sr-only">Dato</span>
                </TableHead>
                <TableHead className="text-right">{capitalize(prev)}</TableHead>
                <TableHead className="pr-4 text-right">{capitalize(cur)}, hasta hoy</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow className="hover:bg-transparent">
                <TableHead scope="row" className="text-muted-foreground pl-4 font-normal">
                  Vendidos
                </TableHead>
                <TableCell className="text-right tabular-nums">{previous.units}</TableCell>
                <TableCell className="pr-4 text-right font-semibold tabular-nums">{current.units}</TableCell>
              </TableRow>
              <TableRow className="hover:bg-transparent">
                <TableHead scope="row" className="text-muted-foreground pl-4 font-normal">
                  Ventas
                </TableHead>
                <TableCell className="text-right tabular-nums">{formatCOP(previous.revenue)}</TableCell>
                <TableCell className="pr-4 text-right font-semibold tabular-nums">
                  {formatCOP(current.revenue)}
                </TableCell>
              </TableRow>
              <TableRow className="hover:bg-transparent">
                <TableHead scope="row" className="text-muted-foreground pl-4 font-normal">
                  Ganancia
                </TableHead>
                <TableCell className="text-right">
                  <Profit value={previous.profit} />
                </TableCell>
                <TableCell className="pr-4 text-right">
                  <Profit value={current.profit} className="font-semibold" />
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </div>

      {owners.length > 0 ? (
        <div className="grid content-start gap-3">
          <div className="grid gap-1">
            <h3 className="font-condensed text-[1.2rem] leading-tight font-bold">Ganancia por dueño este mes</h3>
            <p className="text-muted-foreground text-sm">La ganancia es de quien puso la plata.</p>
          </div>
          <ul className="bg-card divide-y rounded-2xl border">
            {owners.map((o) => (
              <li key={o.owner.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                <div className="grid min-w-0 gap-0.5">
                  <MemberChip name={o.owner.name} className="text-[0.95rem] font-medium" />
                  <span className="text-muted-foreground pl-[1.875rem]">
                    {plural(o.units, "vendido", "vendidos")} por {formatCOP(o.revenue)}
                  </span>
                </div>
                <Profit value={o.profit} className="text-[0.95rem] font-semibold" />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
