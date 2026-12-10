"use client";

import { ImagePlus, Loader2, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const MAX_PHOTOS = 10;
const MAX_SIDE = 1600;

/** Reduce la foto a 1600 px de lado y JPEG 0.82 (~250 KB) antes de subirla. */
async function compress(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/jpeg", 0.82),
    );
  } catch {
    return file; // formato que el navegador no sabe leer (ej. HEIC en Chrome): se sube tal cual
  }
}

async function upload(file: File): Promise<string> {
  const blob = await compress(file);
  const body = new FormData();
  body.set("file", blob, file.name.replace(/\.\w+$/, "") + (blob.type === "image/jpeg" ? ".jpg" : ""));
  const res = await fetch("/api/uploads", { method: "POST", body });
  const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !json.url) throw new Error(json.error ?? "No se pudo subir la foto.");
  return json.url;
}

/** Fotos del producto. Envía un input oculto `photos` con el JSON de URLs. La primera es la portada. */
export function PhotoPicker({ name = "photos", defaultValue = [] }: { name?: string; defaultValue?: string[] }) {
  const [photos, setPhotos] = useState<string[]>(defaultValue);
  const [pending, setPending] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, MAX_PHOTOS - photos.length);
    setPending((n) => n + list.length);
    await Promise.all(
      list.map(async (f) => {
        try {
          const url = await upload(f);
          setPhotos((p) => [...p, url]);
        } catch (e) {
          toast.error((e as Error).message);
        } finally {
          setPending((n) => n - 1);
        }
      }),
    );
    if (inputRef.current) inputRef.current.value = "";
  }

  const makeCover = (i: number) => setPhotos((p) => [p[i]!, ...p.filter((_, j) => j !== i)]);
  const remove = (i: number) => setPhotos((p) => p.filter((_, j) => j !== i));

  return (
    <div className="grid gap-2">
      <input type="hidden" name={name} value={JSON.stringify(photos)} />
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {photos.map((url, i) => (
          <div key={url} className="bg-muted relative aspect-[4/5] overflow-hidden rounded-xl">
            {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local o de Cloudinary */}
            <img src={url} alt={`Foto ${i + 1}`} className="size-full object-cover" />
            {i === 0 ? (
              <span className="bg-card/90 absolute bottom-1.5 left-1.5 rounded-md px-1.5 py-0.5 text-[0.7rem] font-semibold">
                Portada
              </span>
            ) : (
              <button
                type="button"
                onClick={() => makeCover(i)}
                className="bg-card/90 absolute bottom-1.5 left-1.5 rounded-md px-1.5 py-0.5 text-[0.7rem] font-medium"
              >
                Usar de portada
              </button>
            )}
            <button
              type="button"
              onClick={() => remove(i)}
              aria-label={`Quitar foto ${i + 1}`}
              className="bg-card/90 absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full"
            >
              <X className="size-4" />
            </button>
          </div>
        ))}
        {Array.from({ length: pending }).map((_, i) => (
          <div
            key={`p${i}`}
            className="bg-muted text-muted-foreground flex aspect-[4/5] items-center justify-center rounded-xl"
          >
            <Loader2 className="size-5 animate-spin" aria-label="Subiendo foto" />
          </div>
        ))}
        {photos.length + pending < MAX_PHOTOS && (
          <label
            className={cn(
              "text-muted-foreground hover:text-foreground flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed text-center text-sm font-medium",
              "has-[:focus-visible]:outline-ring has-[:focus-visible]:outline-2",
            )}
          >
            <ImagePlus className="size-6" aria-hidden />
            {photos.length ? "Agregar más" : "Tomar o subir fotos"}
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => onFiles(e.target.files)}
            />
          </label>
        )}
      </div>
    </div>
  );
}
