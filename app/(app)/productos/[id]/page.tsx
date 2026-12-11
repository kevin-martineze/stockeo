import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { CancelSaleButton, Gallery } from "@/components/product/detail-bits";
import { Battery, CATEGORY_ICON, MemberChip, PriceTag, StatusBadge } from "@/components/product/bits";
import { ProductActions } from "@/components/product/product-actions";
import { ShareButtons } from "@/components/product/share-button";
import { CHECKS, CONDITIONS, PAYMENT_METHODS, STALE_DAYS, labelOf } from "@/lib/constants";
import { daysSince, formatCOP, formatDate, formatDateTime, formatRelative } from "@/lib/format";
import { listActiveMembers } from "@/lib/server/members";
import { getProduct, getProductMovements, getProductSales } from "@/lib/server/products";
import { requireUser } from "@/lib/server/session";
import { productTitle } from "@/lib/types";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/productos/[id]">): Promise<Metadata> {
  const product = await getProduct((await params).id);
  return { title: product ? productTitle(product) : "Producto" };
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-muted-foreground shrink-0 text-sm">{label}</dt>
      <dd className="min-w-0 text-right text-[0.95rem] font-medium">{children}</dd>
    </div>
  );
}

export default async function ProductPage({ params, searchParams }: PageProps<"/productos/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const justSold = (await searchParams).vendido === "1";
  const [product, movements, sales, members] = await Promise.all([
    getProduct(id),
    getProductMovements(id),
    getProductSales(id),
    listActiveMembers(),
  ]);
  if (!product) notFound();

  const title = productTitle(product);
  const Icon = CATEGORY_ICON[product.category];
  const sold = product.status === "vendido";
  const age = daysSince(product.purchasedAt ?? product.createdAt);
  const stale = !sold && product.status === "disponible" && age > STALE_DAYS;
  const margin = product.costPrice && !sold ? product.askingPrice - product.costPrice : null;
  const checks = CHECKS.filter((c) => product.checks?.[c.key] != null);
  const subtitle = [product.color, labelOf(CONDITIONS, product.condition)].filter(Boolean).join(", ");

  const priceBlock = (
    <div className="relative inline-flex items-center">
      <PriceTag value={product.askingPrice} size="lg" className={cn(sold && "opacity-60")} />
      {sold && (
        <span
          className={cn(
            "sold-stamp absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-2xl",
            justSold && "animate-stamp",
          )}
        >
          Vendido
        </span>
      )}
    </div>
  );

  return (
    <div className="grid gap-6">
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-10">
        <div className="md:sticky md:top-8 md:self-start">
          {product.photos.length ? (
            <Gallery photos={product.photos} alt={title} />
          ) : (
            <div className="bg-muted text-muted-foreground flex aspect-[3/2] flex-col items-center justify-center gap-2 rounded-2xl md:aspect-[4/5]">
              <Icon className="size-12" aria-hidden />
              <Link href={`/productos/${id}/editar`} className="text-sm underline underline-offset-4">
                Agregar fotos
              </Link>
            </div>
          )}
        </div>

        <div className="grid content-start gap-6">
          <header className="grid gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={product.status} />
              {product.stock > 1 || (product.category === "accesorio" && !sold) ? (
                <span className="text-muted-foreground text-sm">{product.stock} unidades</span>
              ) : null}
              {stale && (
                <span className="text-st-apartado text-sm font-medium">
                  Lleva {age} días sin venderse
                </span>
              )}
            </div>
            <h1 className="font-condensed text-[2.2rem] leading-[1.02] font-extrabold tracking-tight md:text-[2.8rem]">
              {title}
            </h1>
            {subtitle ? <p className="text-muted-foreground text-base">{subtitle}</p> : null}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-1">
              {priceBlock}
              <Battery value={product.batteryHealth} className="text-base font-semibold" />
            </div>
            {product.status === "apartado" && product.reservation && (
              <p className="bg-st-apartado/10 text-st-apartado rounded-lg px-3 py-2 text-sm font-medium">
                Apartado para {product.reservation.forName}
                {product.reservation.until ? ` hasta el ${formatDate(product.reservation.until)}` : ""}
                {product.reservation.phone ? `, ${product.reservation.phone}` : ""}
              </p>
            )}
          </header>

          <ProductActions
            product={product}
            members={members}
            currentUserId={user.id}
            canDelete={user.role === "admin" || movements.at(-1)?.by.id === user.id}
            lastSale={
              sales[0]
                ? {
                    id: sales[0].id,
                    total: sales[0].total,
                    canCancel: user.role === "admin" || sales[0].soldBy.id === user.id,
                  }
                : null
            }
          />
          {!sold && <ShareButtons product={product} />}

          <section className="bg-card rounded-2xl border px-4 md:px-5">
            <dl className="divide-y">
              <Row label="Lo tiene">
                <MemberChip name={product.holder.name} className="justify-end" />
              </Row>
              <Row label="Dueño">
                <MemberChip name={product.owner.name} className="justify-end" />
              </Row>
              <Row label="Costo">{product.costPrice ? formatCOP(product.costPrice) : "Sin registrar"}</Row>
              {product.minPrice ? <Row label="Mínimo aceptable">{formatCOP(product.minPrice)}</Row> : null}
              {margin != null && (
                <Row label="Ganancia si se vende a ese precio">
                  <span className={cn(margin >= 0 ? "text-st-disponible" : "text-destructive")}>
                    {formatCOP(margin)}
                  </span>
                </Row>
              )}
              {product.imei && (
                <Row label="IMEI">
                  <span className="grid justify-items-end gap-0.5">
                    <span className="tabular-nums">{product.imei}</span>
                    <a
                      href="https://www.imeicolombia.com.co/"
                      target="_blank"
                      rel="noreferrer"
                      className="text-ring text-xs underline underline-offset-2"
                    >
                      Verificar si está reportado
                    </a>
                  </span>
                </Row>
              )}
              <Row label="En inventario">
                {age === 0 ? "Desde hoy" : `${age} ${age === 1 ? "día" : "días"}`}
              </Row>
              {product.purchasedFrom && <Row label="Se le compró a">{product.purchasedFrom}</Row>}
              {product.purchasedAt && <Row label="Fecha de compra">{formatDate(product.purchasedAt)}</Row>}
            </dl>
          </section>

          {(checks.length > 0 || product.details || product.accessories.length > 0) && (
            <section className="grid gap-4">
              {checks.length > 0 && (
                <ul className="grid gap-1.5">
                  {checks.map((c) => {
                    const ok = product.checks[c.key];
                    return (
                      <li key={c.key} className="flex items-center gap-2 text-[0.95rem]">
                        <span
                          aria-hidden
                          className={cn(
                            "flex size-5 items-center justify-center rounded-full text-xs font-bold text-white",
                            ok ? "bg-st-disponible" : "bg-destructive",
                          )}
                        >
                          {ok ? "✓" : "✕"}
                        </span>
                        <span>
                          {c.label}
                          <span className="sr-only">: {ok ? "sí" : "no"}</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              {product.details && (
                <div className="grid gap-1">
                  <h2 className="font-condensed text-lg font-bold">Detalles</h2>
                  <p className="max-w-[65ch] whitespace-pre-line">{product.details}</p>
                </div>
              )}
              {product.accessories.length > 0 && (
                <p>
                  <span className="text-muted-foreground">Incluye: </span>
                  {product.accessories.join(", ")}
                </p>
              )}
            </section>
          )}

          {sales.length > 0 && (
            <section className="grid gap-2">
              <h2 className="font-condensed text-lg font-bold">Ventas</h2>
              <ul className="bg-card divide-y rounded-2xl border">
                {sales.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <div className="grid gap-0.5">
                      <span className="font-semibold tabular-nums">
                        {s.quantity > 1 ? `${s.quantity} × ${formatCOP(s.unitPrice)} = ` : ""}
                        {formatCOP(s.total)}
                        <span
                          className={cn(
                            "ml-2 text-sm font-medium",
                            s.profit >= 0 ? "text-st-disponible" : "text-destructive",
                          )}
                        >
                          {s.profit >= 0 ? "+" : ""}
                          {formatCOP(s.profit)}
                        </span>
                      </span>
                      <span className="text-muted-foreground text-sm">
                        {s.soldBy.name} lo vendió{s.buyerName ? ` a ${s.buyerName}` : ""},{" "}
                        {labelOf(PAYMENT_METHODS, s.method).toLowerCase()}, {formatDate(s.soldAt)}
                        {s.warrantyDays
                          ? `. Garantía hasta el ${formatDate(new Date(new Date(s.soldAt).getTime() + s.warrantyDays * 86_400_000))}`
                          : ""}
                      </span>
                    </div>
                    {(user.role === "admin" || s.soldBy.id === user.id) && (
                      <CancelSaleButton saleId={s.id} total={s.total} />
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="grid gap-2">
            <h2 className="font-condensed text-lg font-bold">Historial</h2>
            <ol className="grid gap-0">
              {movements.map((m) => (
                <li key={m.id} className="relative grid gap-0.5 border-l-2 py-2 pl-4">
                  <span
                    aria-hidden
                    className="bg-foreground absolute top-[0.95rem] -left-[5px] size-2 rounded-full"
                  />
                  <span className="text-[0.95rem]">{m.summary}</span>
                  <span className="text-muted-foreground text-sm">
                    {m.by.name}, <time dateTime={m.createdAt} title={formatDateTime(m.createdAt)}>{formatRelative(m.createdAt)}</time>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
