import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
        background: "#ffb547",
      }}
    >
      <div style={{ display: "flex", width: 112, height: 63, borderRadius: 8, background: "#1c1016" }} />
      <div style={{ display: "flex", gap: 10 }}>
        {[1, 1, 0.35].map((opacity, index) => (
          <div
            key={index}
            style={{ display: "flex", width: 14, height: 14, borderRadius: 7, background: "#1c1016", opacity }}
          />
        ))}
      </div>
    </div>,
    size,
  );
}
