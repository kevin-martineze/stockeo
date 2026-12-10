"use client";

import { ClipboardPaste } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { FormField, FormMessage } from "@/components/form-field";
import { MoneyInput, NativeSelect, TriState, useFormAction } from "@/components/form-controls";
import { PhotoPicker } from "@/components/product/photo-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORIES, CHECKS, CONDITIONS, type Category } from "@/lib/constants";
import type { ActionState, MemberRef, ProductDTO } from "@/lib/types";
import { parseCOP } from "@/lib/format";
import { parseListing } from "@/lib/whatsapp";

const WITH_IMEI: Category[] = ["celular", "tablet", "reloj"];
const WITH_BATTERY: Category[] = ["celular", "tablet", "portatil", "reloj", "audio"];
const WITH_STOCK: Category[] = ["accesorio", "audio", "otro"];

type Draft = Record<string, string>;

function draftFrom(p?: ProductDTO | null, me?: string): Draft {
  return {
    category: p?.category ?? "celular",
    brand: p?.brand ?? "",
    model: p?.model ?? "",
    storage: p?.storage ?? "",
    color: p?.color ?? "",
    imei: p?.imei ?? "",
    batteryHealth: p?.batteryHealth != null ? String(p.batteryHealth) : "",
    condition: p?.condition ?? "usado",
    details: p?.details ?? "",
    accessories: p?.accessories.join(", ") ?? "",
    askingPrice: p?.askingPrice ? String(p.askingPrice) : "",
    minPrice: p?.minPrice ? String(p.minPrice) : "",
    costPrice: p?.costPrice ? String(p.costPrice) : "",
    owner: p?.owner.id ?? me ?? "",
    holder: p?.holder.id ?? me ?? "",
    stock: String(p?.stock ?? 1),
    purchasedFrom: p?.purchasedFrom ?? "",
    purchasedAt: p?.purchasedAt?.slice(0, 10) ?? "",
  };
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="bg-card grid gap-4 rounded-2xl border p-4 md:p-5">
      <h2 className="font-condensed text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

export function ProductForm({
  action,
  product,
  members,
  currentUserId,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  product?: ProductDTO | null;
  members: MemberRef[];
  currentUserId: string;
}) {
  const [state, onSubmit, pending] = useFormAction(action);
  const formRef = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState<Draft>(() => draftFrom(product, currentUserId));
  const [version, setVersion] = useState(0);
  const [pasted, setPasted] = useState("");
  const category = draft.category as Category;
  const e = state?.fieldErrors;
  const isEdit = !!product;

  /** Lee lo que hay escrito, aplica lo deducido del mensaje y vuelve a pintar los campos. */
  function fillFromMessage() {
    const parsed = parseListing(pasted);
    const found = Object.entries(parsed).filter(([, v]) => v != null && v !== "");
    if (!found.length) {
      toast.error("No reconocí datos en ese mensaje. Llena los campos a mano.");
      return;
    }
    const current = Object.fromEntries(new FormData(formRef.current!)) as Draft;
    const next: Draft = { ...draft, ...current };
    for (const [k, v] of found) {
      if (k === "details" && next.details) next.details = `${next.details}\n${v}`;
      else next[k] = String(v);
    }
    setDraft(next);
    setVersion((n) => n + 1);
    setPasted("");
    toast.success(`Llené ${found.length} ${found.length === 1 ? "campo" : "campos"}. Revísalos antes de guardar.`);
  }

  // Con errores, lleva al primer campo marcado (en el celular el formulario es largo).
  useEffect(() => {
    if (!state || state.ok) return;
    const el = formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]");
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    el?.focus({ preventScroll: true });
  }, [state]);

  const k = (name: string) => `${name}-${version}`;

  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid gap-4 md:gap-5" noValidate>
      {!isEdit && (
        <section className="grid gap-3 rounded-2xl border border-dashed p-4 md:p-5">
          <div className="grid gap-1">
            <h2 className="font-condensed text-lg font-bold">¿Ya lo publicaste en el grupo?</h2>
            <p className="text-muted-foreground text-sm">
              Pega el mensaje, por ejemplo &quot;16 pro 128gb 88% 3.2m&quot;, y lleno los campos por ti.
            </p>
          </div>
          <Textarea
            aria-label="Mensaje de WhatsApp"
            value={pasted}
            onChange={(ev) => setPasted(ev.target.value)}
            rows={2}
            placeholder="16 pro 128gb 88%"
          />
          <div>
            <Button type="button" variant="secondary" onClick={fillFromMessage} disabled={!pasted.trim()}>
              <ClipboardPaste aria-hidden />
              Llenar campos
            </Button>
          </div>
        </section>
      )}

      <Section title="Fotos">
        <PhotoPicker defaultValue={product?.photos} />
        {e?.photos ? <p className="text-destructive text-sm">{e.photos[0]}</p> : null}
      </Section>

      <Section title="Qué es">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField name="category" label="Categoría" errors={e?.category}>
            <NativeSelect
              key={k("category")}
              id="category"
              name="category"
              defaultValue={draft.category}
              onChange={(ev) => setDraft((d) => ({ ...d, category: ev.target.value }))}
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField name="brand" label="Marca" errors={e?.brand}>
            <Input key={k("brand")} id="brand" name="brand" defaultValue={draft.brand} placeholder="Apple" />
          </FormField>
          <FormField name="model" label="Modelo" errors={e?.model} className="sm:col-span-2">
            <Input
              key={k("model")}
              id="model"
              name="model"
              defaultValue={draft.model}
              placeholder="iPhone 16 Pro"
              aria-invalid={!!e?.model}
              required
            />
          </FormField>
          <FormField name="storage" label="Almacenamiento" errors={e?.storage}>
            <Input key={k("storage")} id="storage" name="storage" defaultValue={draft.storage} placeholder="128 GB" />
          </FormField>
          <FormField name="color" label="Color" errors={e?.color}>
            <Input key={k("color")} id="color" name="color" defaultValue={draft.color} placeholder="Titanio natural" />
          </FormField>
          {WITH_IMEI.includes(category) ? (
            <FormField
              name="imei"
              label="IMEI"
              hint="Marca *#06# para verlo. Sirve para no registrar el mismo equipo dos veces."
              errors={e?.imei}
              className="sm:col-span-2"
            >
              <Input
                key={k("imei")}
                id="imei"
                name="imei"
                inputMode="numeric"
                defaultValue={draft.imei}
                aria-invalid={!!e?.imei}
              />
            </FormField>
          ) : (
            <input type="hidden" name="imei" value="" />
          )}
        </div>
      </Section>

      <Section title="Cómo está">
        <div className="grid gap-4 sm:grid-cols-2">
          {WITH_BATTERY.includes(category) && (
            <FormField name="batteryHealth" label="Salud de batería (%)" errors={e?.batteryHealth}>
              <Input
                key={k("batteryHealth")}
                id="batteryHealth"
                name="batteryHealth"
                inputMode="numeric"
                defaultValue={draft.batteryHealth}
                placeholder="88"
                aria-invalid={!!e?.batteryHealth}
              />
            </FormField>
          )}
          <FormField name="condition" label="Estado" errors={e?.condition}>
            <NativeSelect key={k("condition")} id="condition" name="condition" defaultValue={draft.condition}>
              {CONDITIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </NativeSelect>
          </FormField>
        </div>
        {WITH_IMEI.includes(category) && (
          <div className="divide-y">
            {CHECKS.map((c) => (
              <TriState
                key={c.key}
                name={`checks.${c.key}`}
                label={c.label}
                defaultValue={product?.checks?.[c.key]}
              />
            ))}
          </div>
        )}
        <FormField name="details" label="Detalles" hint="Rayones, piezas cambiadas, lo que deba saber quien lo venda." errors={e?.details}>
          <Textarea key={k("details")} id="details" name="details" defaultValue={draft.details} rows={3} />
        </FormField>
        <FormField name="accessories" label="Incluye" hint="Separa con comas: caja, cable, cargador" errors={e?.accessories}>
          <Input key={k("accessories")} id="accessories" name="accessories" defaultValue={draft.accessories} />
        </FormField>
      </Section>

      <Section title="Precio">
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField name="askingPrice" label="Precio de venta" errors={e?.askingPrice}>
            <MoneyInput
              key={k("askingPrice")}
              id="askingPrice"
              name="askingPrice"
              defaultValue={parseCOP(draft.askingPrice)}
              aria-invalid={!!e?.askingPrice}
              required
            />
          </FormField>
          <FormField name="minPrice" label="Mínimo aceptable" hint="Opcional, para negociar" errors={e?.minPrice}>
            <MoneyInput key={k("minPrice")} id="minPrice" name="minPrice" defaultValue={parseCOP(draft.minPrice)} />
          </FormField>
          <FormField name="costPrice" label="Costo" hint="Lo que se pagó por él" errors={e?.costPrice}>
            <MoneyInput key={k("costPrice")} id="costPrice" name="costPrice" defaultValue={parseCOP(draft.costPrice)} />
          </FormField>
        </div>
      </Section>

      <Section title="Quién">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField name="owner" label="Dueño" hint="Quien puso la plata" errors={e?.owner}>
            <NativeSelect key={k("owner")} id="owner" name="owner" defaultValue={draft.owner}>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField name="holder" label="Lo tiene" hint="Quien lo tiene en la mano" errors={e?.holder}>
            <NativeSelect key={k("holder")} id="holder" name="holder" defaultValue={draft.holder}>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          {WITH_STOCK.includes(category) ? (
            <FormField name="stock" label="Unidades" errors={e?.stock}>
              <Input key={k("stock")} id="stock" name="stock" inputMode="numeric" defaultValue={draft.stock} />
            </FormField>
          ) : (
            <input type="hidden" name="stock" value={product?.status === "vendido" ? "1" : draft.stock || "1"} />
          )}
          <FormField name="purchasedFrom" label="Se le compró a" hint="Opcional" errors={e?.purchasedFrom}>
            <Input key={k("purchasedFrom")} id="purchasedFrom" name="purchasedFrom" defaultValue={draft.purchasedFrom} />
          </FormField>
          <FormField name="purchasedAt" label="Fecha de compra" hint="Opcional" errors={e?.purchasedAt}>
            <Input key={k("purchasedAt")} id="purchasedAt" name="purchasedAt" type="date" defaultValue={draft.purchasedAt} />
          </FormField>
        </div>
      </Section>

      <FormMessage message={state && !state.ok ? state.message : undefined} />
      <div className="bg-background/95 sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] -mx-4 flex gap-2 px-4 py-3 backdrop-blur md:static md:mx-0 md:p-0">
        <Button type="submit" size="lg" disabled={pending} className="flex-1 md:flex-none">
          {pending ? "Guardando…" : isEdit ? "Guardar cambios" : "Guardar producto"}
        </Button>
      </div>
    </form>
  );
}
