"use client";

import { ArrowLeftRight, BadgeCheck, MoreHorizontal, Pencil, Tag, Trash2, Wrench } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import {
  adjustStockAction,
  changeHolderAction,
  changePriceAction,
  deleteProductAction,
  releaseAction,
  reserveAction,
  sellAction,
  toggleRepairAction,
} from "@/actions/products";
import { FormField, FormMessage } from "@/components/form-field";
import { CancelSaleButton } from "@/components/product/detail-bits";
import { MoneyInput, NativeSelect, useFormAction } from "@/components/form-controls";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { isUniqueItem, PAYMENT_METHODS } from "@/lib/constants";
import { formatCOP } from "@/lib/format";
import { productTitle, type ActionState, type MemberRef, type ProductDTO } from "@/lib/types";

type Panel = "sell" | "reserve" | "holder" | "price" | "stock" | null;

/** Hoja inferior con un formulario corto. Se cierra sola cuando la acción sale bien. */
function ActionSheet({
  open,
  onOpenChange,
  title,
  description,
  action,
  submitLabel,
  onDone,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  submitLabel: string;
  onDone?: (state: ActionState) => void;
  children: (errors: Record<string, string[] | undefined> | undefined) => ReactNode;
}) {
  const [state, onSubmit, pending] = useFormAction(action);

  useEffect(() => {
    if (state?.ok) {
      toast.success(state.message ?? "Listo");
      onOpenChange(false);
      onDone?.(state);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo reacciona a un nuevo resultado
  }, [state]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[90dvh] overflow-y-auto rounded-t-2xl md:mx-auto md:w-full md:max-w-lg"
      >
        <SheetHeader className="text-left">
          <SheetTitle className="font-condensed text-xl font-bold">{title}</SheetTitle>
          {description ? <SheetDescription>{description}</SheetDescription> : null}
        </SheetHeader>
        <form onSubmit={onSubmit} className="grid gap-4 px-4 pb-6" noValidate>
          {children(state?.fieldErrors)}
          <FormMessage message={state && !state.ok ? state.message : undefined} />
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Guardando…" : submitLabel}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

export function ProductActions({
  product,
  members,
  currentUserId,
  canDelete,
  lastSale,
}: {
  product: ProductDTO;
  members: MemberRef[];
  currentUserId: string;
  canDelete: boolean;
  /** Venta más reciente; `canCancel` si quien mira la vendió o es admin. */
  lastSale?: { id: string; total: number; canCancel: boolean } | null;
}) {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();
  const sold = product.status === "vendido";
  const multi = product.stock > 1;
  const unique = isUniqueItem(product.category);
  const id = product.id;
  const title = productTitle(product);

  const sheet = (p: Exclude<Panel, null>) => ({
    open: panel === p,
    onOpenChange: (o: boolean) => setPanel(o ? p : null),
  });

  const run = (fn: () => Promise<ActionState>) =>
    startTransition(async () => {
      const res = await fn();
      if (res?.ok) toast.success(res.message ?? "Listo");
      else if (res) toast.error(res.message ?? "No se pudo hacer");
    });

  return (
    <>
      {sold && unique ? (
        <div className="grid gap-2">
          {lastSale?.canCancel ? (
            <CancelSaleButton saleId={lastSale.id} total={lastSale.total} prominent />
          ) : (
            <p className="text-muted-foreground text-sm">Solo quien lo vendió o un admin puede anular la venta.</p>
          )}
        </div>
      ) : sold ? (
        <div className="grid gap-2">
          <Button variant="outline" onClick={() => setPanel("stock")}>
            Volver a tener stock
          </Button>
        </div>
      ) : (
        <div className="grid gap-2">
          <Button size="lg" onClick={() => setPanel("sell")}>
            <BadgeCheck aria-hidden />
            Marcar como vendido
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => setPanel("holder")}>
              <ArrowLeftRight aria-hidden />
              Pasar a otro
            </Button>
            {product.status === "apartado" ? (
              <Button variant="outline" disabled={pending} onClick={() => run(() => releaseAction(id))}>
                Quitar apartado
              </Button>
            ) : (
              <Button variant="outline" onClick={() => setPanel("reserve")}>
                Apartar
              </Button>
            )}
            <Button variant="outline" onClick={() => setPanel("price")}>
              <Tag aria-hidden />
              Cambiar precio
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <MoreHorizontal aria-hidden />
                  Más
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem asChild>
                  <Link href={`/productos/${id}/editar`}>
                    <Pencil aria-hidden />
                    Editar datos
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => run(() => toggleRepairAction(id))}>
                  <Wrench aria-hidden />
                  {product.status === "reparacion" ? "Volvió de reparación" : "Mandar a reparación"}
                </DropdownMenuItem>
                {!unique && <DropdownMenuItem onSelect={() => setPanel("stock")}>Cambiar unidades</DropdownMenuItem>}
                {canDelete && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(true)}>
                      <Trash2 aria-hidden />
                      Borrar producto
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      )}

      <ActionSheet
        {...sheet("sell")}
        title="Marcar como vendido"
        description={`${title}. Precio publicado: ${formatCOP(product.askingPrice)}.`}
        action={sellAction.bind(null, id)}
        submitLabel="Confirmar venta"
        onDone={() => router.replace(`/productos/${id}?vendido=1`, { scroll: false })}
      >
        {(e) => (
          <>
            <div className="grid grid-cols-2 gap-3">
              <FormField name="unitPrice" label={multi ? "Precio por unidad" : "Precio final"} errors={e?.unitPrice} className={multi ? "" : "col-span-2"}>
                <MoneyInput id="unitPrice" name="unitPrice" defaultValue={product.askingPrice} aria-invalid={!!e?.unitPrice} />
              </FormField>
              {multi ? (
                <FormField name="quantity" label={`Cantidad (hay ${product.stock})`} errors={e?.quantity}>
                  <Input id="quantity" name="quantity" inputMode="numeric" defaultValue="1" />
                </FormField>
              ) : (
                <input type="hidden" name="quantity" value="1" />
              )}
            </div>
            <FormField name="soldBy" label="Lo vendió" errors={e?.soldBy}>
              <NativeSelect id="soldBy" name="soldBy" defaultValue={currentUserId}>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField name="buyerName" label="Comprador" errors={e?.buyerName}>
                <Input id="buyerName" name="buyerName" autoComplete="off" />
              </FormField>
              <FormField name="buyerPhone" label="Su celular" errors={e?.buyerPhone}>
                <Input id="buyerPhone" name="buyerPhone" type="tel" inputMode="tel" autoComplete="off" />
              </FormField>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <FormField name="method" label="Pago" errors={e?.method}>
                <NativeSelect id="method" name="method" defaultValue="efectivo">
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
              <FormField name="warrantyDays" label="Garantía (días)" errors={e?.warrantyDays}>
                <Input id="warrantyDays" name="warrantyDays" inputMode="numeric" placeholder="0" />
              </FormField>
            </div>
            <FormField name="note" label="Nota" errors={e?.note}>
              <Textarea id="note" name="note" rows={2} />
            </FormField>
          </>
        )}
      </ActionSheet>

      <ActionSheet
        {...sheet("holder")}
        title="Pasar a otro"
        description={`Ahora lo tiene ${product.holder.name}.`}
        action={changeHolderAction.bind(null, id)}
        submitLabel="Pasar"
      >
        {(e) => (
          <FormField name="holder" label="¿Quién lo va a tener?" errors={e?.holder}>
            <NativeSelect id="holder" name="holder" defaultValue={members.find((m) => m.id !== product.holder.id)?.id}>
              {members
                .filter((m) => m.id !== product.holder.id)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </NativeSelect>
          </FormField>
        )}
      </ActionSheet>

      <ActionSheet
        {...sheet("reserve")}
        title="Apartar"
        description="Queda marcado como apartado hasta que lo vendas o quites el apartado."
        action={reserveAction.bind(null, id)}
        submitLabel="Apartar"
      >
        {(e) => (
          <>
            <FormField name="forName" label="Para quién" errors={e?.forName}>
              <Input id="forName" name="forName" autoComplete="off" aria-invalid={!!e?.forName} />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField name="phone" label="Celular" errors={e?.phone}>
                <Input id="phone" name="phone" type="tel" inputMode="tel" />
              </FormField>
              <FormField name="until" label="Hasta" errors={e?.until}>
                <Input id="until" name="until" type="date" />
              </FormField>
            </div>
          </>
        )}
      </ActionSheet>

      <ActionSheet
        {...sheet("price")}
        title="Cambiar precio"
        description={product.costPrice ? `Costó ${formatCOP(product.costPrice)}.` : undefined}
        action={changePriceAction.bind(null, id)}
        submitLabel="Guardar precio"
      >
        {(e) => (
          <div className="grid grid-cols-2 gap-3">
            <FormField name="askingPrice" label="Precio de venta" errors={e?.askingPrice}>
              <MoneyInput id="askingPrice" name="askingPrice" defaultValue={product.askingPrice} />
            </FormField>
            <FormField name="minPrice" label="Mínimo aceptable" errors={e?.minPrice}>
              <MoneyInput id="minPrice" name="minPrice" defaultValue={product.minPrice} />
            </FormField>
          </div>
        )}
      </ActionSheet>

      <ActionSheet
        {...sheet("stock")}
        title={sold ? "Volver a tener stock" : "Cambiar unidades"}
        description={
          sold
            ? "Llegaron más unidades. Las ventas anteriores se mantienen; si una fue un error, anúlala en Ventas."
            : "Para accesorios o productos con varias unidades."
        }
        action={adjustStockAction.bind(null, id)}
        submitLabel="Guardar unidades"
      >
        {(e) => (
          <FormField name="stock" label="Unidades disponibles" errors={e?.stock}>
            <Input id="stock" name="stock" inputMode="numeric" defaultValue={String(Math.max(1, product.stock))} />
          </FormField>
        )}
      </ActionSheet>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Borrar {title}?</AlertDialogTitle>
            <AlertDialogDescription>
              Se borra el producto y su historial. No se puede deshacer. Si ya se vendió, márcalo como vendido en
              lugar de borrarlo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => run(() => deleteProductAction(id))}
            >
              Borrar producto
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
