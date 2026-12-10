/** Descarga las fotos del producto como archivos para el menú de compartir. */
export async function photoFiles(urls: string[], max = 4) {
  const files = await Promise.all(
    urls.slice(0, max).map(async (url, i) => {
      const res = await fetch(url);
      if (!res.ok) return null;
      const blob = await res.blob();
      return new File([blob], `foto-${i + 1}.jpg`, { type: blob.type || "image/jpeg" });
    }),
  );
  return files.filter((f): f is File => !!f);
}
