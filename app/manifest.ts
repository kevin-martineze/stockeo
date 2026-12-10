import type { MetadataRoute } from "next";
import { APP_NAME } from "@/lib/constants";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${APP_NAME}: inventario del grupo`,
    short_name: APP_NAME,
    description: "Lo que hay, quién lo tiene y qué se vendió.",
    start_url: "/inventario",
    display: "standalone",
    background_color: "#eef0f3",
    theme_color: "#eef0f3",
    lang: "es-CO",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
