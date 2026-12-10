import { MemberChip } from "@/components/product/bits";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCOP } from "@/lib/format";
import type { HolderRow } from "@/lib/server/stats";
import { cn } from "@/lib/utils";

export type InventoryTotals = Omit<HolderRow, "holder">;

export function sumHolders(rows: HolderRow[]): InventoryTotals {
  return rows.reduce<InventoryTotals>(
    (acc, r) => ({
      disponibles: acc.disponibles + r.disponibles,
      apartados: acc.apartados + r.apartados,
      reparacion: acc.reparacion + r.reparacion,
      capital: acc.capital + r.capital,
      valor: acc.valor + r.valor,
      capitalDisponible: acc.capitalDisponible + r.capitalDisponible,
      valorDisponible: acc.valorDisponible + r.valorDisponible,
    }),
    {
      disponibles: 0,
      apartados: 0,
      reparacion: 0,
      capital: 0,
      valor: 0,
      capitalDisponible: 0,
      valorDisponible: 0,
    },
  );
}

/** "4 disponibles, 1 apartado y 1 en reparación" sin las partes en cero. */
function countsPhrase(r: Pick<HolderRow, "disponibles" | "apartados" | "reparacion">) {
  const parts = [
    r.disponibles ? `${r.disponibles} ${r.disponibles === 1 ? "disponible" : "disponibles"}` : null,
    r.apartados ? `${r.apartados} ${r.apartados === 1 ? "apartado" : "apartados"}` : null,
    r.reparacion ? `${r.reparacion} en reparación` : null,
  ].filter((p): p is string => Boolean(p));
  return new Intl.ListFormat("es", { type: "conjunction" }).format(parts);
}

function Count({ value }: { value: number }) {
  return <span className={cn("tabular-nums", value === 0 && "text-muted-foreground")}>{value}</span>;
}

/** Quién tiene qué: filas apiladas en móvil, tabla desde md. */
export function HoldersTable({ rows, totals }: { rows: HolderRow[]; totals: InventoryTotals }) {
  return (
    <>
      <ul className="bg-card divide-y rounded-2xl border md:hidden">
        {rows.map((r) => (
          <li key={r.holder.id} className="flex items-start justify-between gap-3 p-3 text-sm">
            <div className="grid min-w-0 gap-1">
              <MemberChip name={r.holder.name} className="text-[0.95rem] font-medium" />
              <span className="text-muted-foreground">{countsPhrase(r)}</span>
            </div>
            <div className="grid shrink-0 justify-items-end">
              <span className="font-semibold tabular-nums">{formatCOP(r.valor)}</span>
              <span className="text-muted-foreground tabular-nums">costó {formatCOP(r.capital)}</span>
            </div>
          </li>
        ))}
      </ul>

      <div className="bg-card hidden overflow-hidden rounded-2xl border md:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent [&_th]:text-muted-foreground">
              <TableHead className="pl-4">Quién lo tiene</TableHead>
              <TableHead className="text-right">Disponibles</TableHead>
              <TableHead className="text-right">Apartados</TableHead>
              <TableHead className="text-right">En reparación</TableHead>
              <TableHead className="text-right">Invertido</TableHead>
              <TableHead className="pr-4 text-right">A precio de venta</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.holder.id} className="hover:bg-transparent">
                <TableCell className="py-2.5 pl-4">
                  <MemberChip name={r.holder.name} />
                </TableCell>
                <TableCell className="text-right">
                  <Count value={r.disponibles} />
                </TableCell>
                <TableCell className="text-right">
                  <Count value={r.apartados} />
                </TableCell>
                <TableCell className="text-right">
                  <Count value={r.reparacion} />
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatCOP(r.capital)}</TableCell>
                <TableCell className="pr-4 text-right font-semibold tabular-nums">
                  {formatCOP(r.valor)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          {rows.length > 1 ? (
            <TableFooter className="bg-transparent">
              <TableRow className="hover:bg-transparent">
                <TableCell className="py-2.5 pl-4 font-semibold">Total</TableCell>
                <TableCell className="text-right font-semibold">
                  <Count value={totals.disponibles} />
                </TableCell>
                <TableCell className="text-right font-semibold">
                  <Count value={totals.apartados} />
                </TableCell>
                <TableCell className="text-right font-semibold">
                  <Count value={totals.reparacion} />
                </TableCell>
                <TableCell className="text-right font-semibold tabular-nums">
                  {formatCOP(totals.capital)}
                </TableCell>
                <TableCell className="pr-4 text-right font-semibold tabular-nums">
                  {formatCOP(totals.valor)}
                </TableCell>
              </TableRow>
            </TableFooter>
          ) : null}
        </Table>
      </div>
    </>
  );
}
