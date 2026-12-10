import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { auth } from "@/lib/server/auth";

const MAX_BYTES = 8 * 1024 * 1024;

/**
 * Sube una foto (el cliente ya la comprime a ~1600 px JPEG).
 * Con CLOUDINARY_* configurado la manda a Cloudinary; si no, la guarda en public/uploads (solo desarrollo).
 */
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session || session.user.banned) {
    return NextResponse.json({ error: "Inicia sesión para subir fotos." }, { status: 401 });
  }

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No llegó ninguna foto." }, { status: 400 });
  if (!file.type.startsWith("image/")) {
    return NextResponse.json({ error: "Ese archivo no es una imagen." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "La foto pesa más de 8 MB." }, { status: 413 });
  }

  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } =
    process.env;

  if (cloud && key && secret) {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const folder = "stockeo";
    const signature = createHash("sha1")
      .update(`folder=${folder}&timestamp=${timestamp}${secret}`)
      .digest("hex");
    const body = new FormData();
    body.set("file", file);
    body.set("api_key", key);
    body.set("timestamp", timestamp);
    body.set("folder", folder);
    body.set("signature", signature);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
      method: "POST",
      body,
    });
    if (!res.ok) {
      return NextResponse.json({ error: "Cloudinary rechazó la foto. Intenta de nuevo." }, { status: 502 });
    }
    const json = (await res.json()) as { secure_url: string };
    return NextResponse.json({ url: json.secure_url });
  }

  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Faltan las variables CLOUDINARY_* para guardar fotos en producción." },
      { status: 500 },
    );
  }

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const name = `${randomUUID()}.${ext}`;
  const dir = path.join(process.cwd(), "public", "uploads");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return NextResponse.json({ url: `/uploads/${name}` });
}
