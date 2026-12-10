import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Ícono de la app: etiqueta amarilla sobre grafito. */
export default function AppleIcon() {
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
            fontSize: 104,
            fontWeight: 900,
            width: 116,
            height: 116,
            borderRadius: 18,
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
