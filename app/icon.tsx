import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

/** Ícono de la app: etiqueta amarilla sobre grafito. */
export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#23272f",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            background: "#ffd43b",
            color: "#23272f",
            fontSize: 300,
            fontWeight: 900,
            width: 330,
            height: 330,
            borderRadius: 48,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform: "rotate(-6deg)",
          }}
        >
          S
        </div>
      </div>
    ),
    size,
  );
}
