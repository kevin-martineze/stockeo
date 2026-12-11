"use client";

import { Check, Copy, Download, ExternalLink, Store } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { buildMarketplaceListing, MARKETPLACE_CREATE_URL } from "@/lib/marketplace";
import type { ProductDTO } from "@/lib/types";
import { photoFiles } from "./photo-files";

/** Marketplace acepta hasta 10 fotos por publicación. */
const MAX_PHOTOS = 10;

/** Copia con la API del portapapeles; si el navegador la bloquea, con un campo oculto dentro de la hoja. */
async function writeClipboard(text: string, host: HTMLElement) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.readOnly = true;
    area.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
    host.appendChild(area);
    area.select();
    area.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    area.remove();
    if (!ok) throw new Error("No se pudo copiar");
  }
}

function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[1.75rem_1fr] gap-x-3 gap-y-2">
      <span
        aria-hidden
        className="bg-foreground text-background flex size-7 items-center justify-center rounded-full text-sm font-bold tabular-nums"
      >
        {n}
      </span>
      <div className="grid gap-0.5 pt-0.5">
        <h3 className="font-semibold">{title}</h3>
        {hint ? <p className="text-muted-foreground text-sm">{hint}</p> : null}
      </div>
      <div className="col-start-2">{children}</div>
    </li>
  );
}

/**
 * "Publicar en Marketplace": Facebook no deja crear publicaciones desde otras apps,
 * así que esta hoja deja listas las fotos y cada campo para pegarlos en su formulario.
 */
export function MarketplaceButton({ product }: { product: ProductDTO }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  // Las fotos se bajan al abrir la hoja: Safari solo abre el menú de compartir
  // si se llama justo después del toque, y bajar 10 fotos en ese momento tarda.
  const [files, setFiles] = useState<File[] | null>(null);
  const prefetch = useRef<Promise<File[]> | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const listing = buildMarketplaceListing(product);
  const photoCount = Math.min(product.photos.length, MAX_PHOTOS);

  async function copy(key: string, done: string, value: string, host: HTMLElement) {
    try {
      await writeClipboard(value, host);
      setCopied(key);
      toast.success(done);
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 2500);
    } catch {
      toast.error("No se pudo copiar. Mantén presionado el texto para copiarlo.");
    }
  }

  function openSheet() {
    setOpen(true);
    if (product.photos.length && !prefetch.current) {
      prefetch.current = photoFiles(product.photos, MAX_PHOTOS).catch(() => []);
      void prefetch.current.then(setFiles);
    }
  }

  async function savePhotos() {
    setSaving(true);
    try {
      // Si la descarga previa falló, se intenta otra vez.
      const list = files?.length ? files : await photoFiles(product.photos, MAX_PHOTOS);
      if (!list.length) throw new Error("sin fotos");
      if (list !== files) setFiles(list);
      // En el celular el menú de compartir ofrece "Guardar imágenes".
      if (navigator.canShare?.({ files: list })) {
        await navigator.share({ files: list });
        return;
      }
      for (const file of list) {
        const url = URL.createObjectURL(file);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      toast.success(list.length === 1 ? "Foto descargada" : `${list.length} fotos descargadas`);
    } catch (e) {
      const name = (e as Error).name;
      if (name === "NotAllowedError") toast.error("Toca otra vez para guardar las fotos.");
      else if (name !== "AbortError") toast.error("No se pudieron guardar las fotos. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  const fields = [
    { key: "title", label: "Título", done: "Título copiado", value: listing.title, copyValue: listing.title },
    { key: "price", label: "Precio", done: "Precio copiado", value: listing.priceLabel, copyValue: listing.price },
    {
      key: "description",
      label: "Descripción",
      done: "Descripción copiada",
      value: listing.description,
      copyValue: listing.description,
    },
  ].filter((f) => f.copyValue);

  const preparing = photoCount > 0 && files === null;
  let n = 0;

  return (
    <>
      <Button type="button" variant="outline" onClick={openSheet} className="min-w-56 flex-1">
        <Store aria-hidden />
        Publicar en Marketplace
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[90dvh] overflow-y-auto rounded-t-2xl md:mx-auto md:w-full md:max-w-lg"
        >
          <SheetHeader className="text-left">
            <SheetTitle className="font-condensed text-xl font-bold">Publicar en Marketplace</SheetTitle>
            <SheetDescription>
              Facebook no deja publicar desde otras apps. Aquí queda todo listo para pegarlo en Marketplace.
            </SheetDescription>
          </SheetHeader>

          <ol className="grid gap-6 px-4 pb-6">
            {photoCount > 0 && (
              <Step n={++n} title="Guarda las fotos" hint="En el iPhone elige “Guardar imágenes”.">
                <Button
                  type="button"
                  variant="outline"
                  onClick={savePhotos}
                  disabled={saving || preparing}
                  className="w-full"
                >
                  <Download aria-hidden />
                  {saving || preparing
                    ? "Preparando fotos…"
                    : photoCount === 1
                      ? "Guardar la foto"
                      : `Guardar ${photoCount} fotos`}
                </Button>
              </Step>
            )}

            <Step n={++n} title="Abre Marketplace" hint="En “Crear publicación” toca “Un artículo”.">
              <Button asChild className="w-full">
                <a href={MARKETPLACE_CREATE_URL} target="_blank" rel="noopener noreferrer">
                  <ExternalLink aria-hidden />
                  Abrir Marketplace
                </a>
              </Button>
            </Step>

            <Step n={++n} title="Copia y pega cada dato" hint={`En “Estado” elige “${listing.condition}”.`}>
              <dl className="bg-muted/50 divide-y rounded-xl border">
                {fields.map((f) => (
                  <div key={f.key} className="flex items-start gap-3 px-3 py-3">
                    <div className="grid min-w-0 flex-1 gap-0.5">
                      <dt className="text-muted-foreground text-xs font-medium">{f.label}</dt>
                      <dd
                        className={
                          f.key === "description"
                            ? "line-clamp-4 text-sm whitespace-pre-line"
                            : "text-sm font-semibold break-words"
                        }
                      >
                        {f.value}
                      </dd>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={(e) => copy(f.key, f.done, f.copyValue, e.currentTarget.parentElement ?? document.body)}
                      aria-label={`Copiar ${f.label.toLowerCase()}`}
                      className="shrink-0"
                    >
                      {copied === f.key ? <Check aria-hidden /> : <Copy aria-hidden />}
                      {copied === f.key ? "Copiado" : "Copiar"}
                    </Button>
                  </div>
                ))}
              </dl>
            </Step>
          </ol>
        </SheetContent>
      </Sheet>
    </>
  );
}
