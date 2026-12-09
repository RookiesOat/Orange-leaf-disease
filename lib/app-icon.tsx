import { ImageResponse } from "next/og";

/** Orange-on-green app icon, drawn with ImageResponse (no binary assets needed). */
export function renderAppIcon(size: number) {
  const fruit = Math.round(size * 0.56);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#1c6a30",
        }}
      >
        <div style={{ position: "relative", width: fruit, height: fruit, display: "flex" }}>
          <div
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: "50%",
              background: "#f97316",
              boxShadow: `inset ${-size * 0.04}px ${-size * 0.04}px 0 #ea580c`,
            }}
          />
          <div
            style={{
              position: "absolute",
              top: -fruit * 0.18,
              left: fruit * 0.5,
              width: fruit * 0.42,
              height: fruit * 0.24,
              borderRadius: "0 100% 0 100%",
              background: "#86efac",
            }}
          />
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
