"use client";

import { Copy, Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { ProductDTO } from "@/lib/types";
import { buildShareText } from "@/lib/whatsapp";

async function photoFiles(urls: string[]) {
  const files = await Promise.all(
    urls.slice(0, 4).map(async (url, i) => {
      const res = await fetch(url);
      if (!res.ok) return null;
      const blob = await res.blob();
      return new File([blob], `foto-${i + 1}.jpg`, { type: blob.type || "image/jpeg" });
    }),
  );
  return files.filter((f): f is File => !!f);
}

/**
 * "Publicar en WhatsApp": en el celular abre el menú de compartir con fotos y texto.
 * En escritorio abre WhatsApp Web con el texto y lo deja copiado.
 */
export function ShareButtons({ product }: { product: ProductDTO }) {
  const [busy, setBusy] = useState(false);
  const text = buildShareText(product);

  async function copy() {
    await navigator.clipboard.writeText(text);
    toast.success("Texto copiado");
  }

  async function share() {
    setBusy(true);
    try {
      if (navigator.share) {
        const files = product.photos.length ? await photoFiles(product.photos).catch(() => []) : [];
        const data: ShareData = files.length && navigator.canShare?.({ files }) ? { text, files } : { text };
        await navigator.share(data);
        return;
      }
      await navigator.clipboard.writeText(text).catch(() => {});
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
      toast.success("Texto copiado. Adjunta las fotos en WhatsApp.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error("No se pudo compartir. Copia el texto.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex gap-2">
      <Button type="button" variant="outline" onClick={share} disabled={busy} className="flex-1">
        <Share2 aria-hidden />
        {busy ? "Preparando…" : "Publicar en WhatsApp"}
      </Button>
      <Button type="button" variant="outline" size="icon" onClick={copy} aria-label="Copiar texto para WhatsApp">
        <Copy aria-hidden />
      </Button>
    </div>
  );
}
