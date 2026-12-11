"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { cancelSaleAction } from "@/actions/products";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { formatCOP } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Galería: deslizable en el celular, miniaturas en escritorio. */
export function Gallery({ photos, alt, children }: { photos: string[]; alt: string; children?: React.ReactNode }) {
  const [active, setActive] = useState(0);
  return (
    <div className="grid gap-2">
      <div className="bg-muted relative aspect-[4/5] overflow-hidden rounded-2xl">
        <div
          className="flex size-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
          onScroll={(e) => {
            const el = e.currentTarget;
            setActive(Math.round(el.scrollLeft / el.clientWidth));
          }}
          id="gallery-track"
        >
          {photos.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- fotos locales o de Cloudinary
            <img
              key={src}
              src={src}
              alt={`${alt}, foto ${i + 1} de ${photos.length}`}
              className="size-full shrink-0 snap-center object-cover"
              loading={i === 0 ? "eager" : "lazy"}
            />
          ))}
        </div>
        {children}
        {photos.length > 1 && (
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5 md:hidden" aria-hidden>
            {photos.map((src, i) => (
              <span key={src} className={cn("size-1.5 rounded-full bg-white/60", i === active && "bg-white")} />
            ))}
          </div>
        )}
      </div>
      {photos.length > 1 && (
        <div className="hidden grid-cols-6 gap-2 md:grid">
          {photos.map((src, i) => (
            <button
              key={src}
              type="button"
              aria-label={`Ver foto ${i + 1}`}
              aria-current={i === active}
              onClick={() => {
                const track = document.getElementById("gallery-track");
                track?.scrollTo({ left: i * track.clientWidth, behavior: "smooth" });
                setActive(i);
              }}
              className="bg-muted aspect-square overflow-hidden rounded-lg opacity-70 aria-[current=true]:opacity-100 aria-[current=true]:ring-2 aria-[current=true]:ring-[var(--foreground)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- miniatura */}
              <img src={src} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function CancelSaleButton({
  saleId,
  total,
  prominent = false,
}: {
  saleId: string;
  total: number;
  /** Botón de ancho completo, como acción principal de un producto vendido. */
  prominent?: boolean;
}) {
  const [pending, start] = useTransition();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant={prominent ? "outline" : "ghost"} size={prominent ? "default" : "sm"} disabled={pending}>
          {pending ? "Anulando…" : "Anular venta"}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Anular la venta de {formatCOP(total)}?</AlertDialogTitle>
          <AlertDialogDescription>
            La venta se borra, deja de contar en Resumen y el producto vuelve a estar disponible. Úsalo si se
            registró por error o el comprador lo devolvió.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() =>
              start(async () => {
                const res = await cancelSaleAction(saleId);
                if (res?.ok) toast.success(res.message);
                else toast.error(res?.message ?? "No se pudo anular");
              })
            }
          >
            Anular venta
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
