import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { ProductCard } from "@/components/product/product-card";
import { Button } from "@/components/ui/button";
import { STATUS_VALUES } from "@/lib/constants";
import { formatCOP } from "@/lib/format";
import { listActiveMembers } from "@/lib/server/members";
import { countByStatus, listProducts, type InventoryView } from "@/lib/server/products";
import { requireUser } from "@/lib/server/session";
import { InventoryFilters } from "./filters";
import { PushBanner } from "@/components/app/push";

export const metadata: Metadata = { title: "Inventario" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function InventarioPage({ searchParams }: PageProps<"/inventario">) {
  await requireUser();
  const sp = await searchParams;
  const ver = one(sp.ver);
  const filters = {
    q: one(sp.q),
    view: (STATUS_VALUES.includes(ver as never) ? ver : "stock") as InventoryView,
    holder: one(sp.poseedor),
    category: one(sp.categoria),
  };
  const [products, counts, members] = await Promise.all([
    listProducts(filters),
    countByStatus(filters),
    listActiveMembers(),
  ]);

  const filtered = !!(filters.q || filters.holder || filters.category);
  const value = products.reduce((sum, p) => sum + p.askingPrice * Math.max(p.stock, 1), 0);
  const units = products.reduce((sum, p) => sum + Math.max(p.stock, 1), 0);

  return (
    <div className="grid gap-5">
      <PushBanner />
      <PageHeader
        title="Inventario"
        description={
          products.length && filters.view !== "vendido"
            ? `${units} ${units === 1 ? "unidad" : "unidades"} por ${formatCOP(value)} a precio de venta.`
            : undefined
        }
        actions={
          <Button asChild className="hidden md:inline-flex">
            <Link href="/productos/nuevo">
              <Plus aria-hidden />
              Agregar producto
            </Link>
          </Button>
        }
        className="mb-0 md:mb-0"
      />

      <Suspense>
        <InventoryFilters counts={counts} members={members} />
      </Suspense>

      {products.length ? (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => (
            <li key={p.id}>
              <ProductCard product={p} />
            </li>
          ))}
        </ul>
      ) : filtered ? (
        <EmptyState
          title="Nada coincide con esa búsqueda"
          description="Prueba con otra palabra o quita los filtros de poseedor y categoría."
        />
      ) : counts.stock + counts.vendido === 0 ? (
        <EmptyState
          title="Todavía no hay productos"
          description="Agrega el primero. Si ya lo publicaste en el grupo, pega el mensaje y se llenan los datos solos."
          action={
            <Button asChild>
              <Link href="/productos/nuevo">
                <Plus aria-hidden />
                Agregar producto
              </Link>
            </Button>
          }
        />
      ) : (
        <EmptyState title="No hay productos en este estado" />
      )}
    </div>
  );
}
