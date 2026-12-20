import { ImageResponse } from "next/og";

export const alt = "Preorder Manager — preorder campaign dashboard";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  const kpis = [
    ["Total preorders", "128"],
    ["Live now", "42"],
    ["Scheduled", "17"],
    ["Products", "1,940"],
  ];
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          color: "white",
          background: "linear-gradient(135deg, #0b1020 0%, #1e1b4b 55%, #0c4a6e 100%)",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 18,
              background: "linear-gradient(135deg, #6366f1, #0ea5e9)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 34,
              fontWeight: 700,
            }}
          >
            P
          </div>
          <div style={{ fontSize: 34, fontWeight: 600, opacity: 0.9 }}>Preorder Manager</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 68, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05 }}>
            Launch, schedule &amp; track preorder campaigns.
          </div>
          <div style={{ fontSize: 28, opacity: 0.7 }}>Full-stack Next.js · libSQL / Turso · Netlify</div>
        </div>
        <div style={{ display: "flex", gap: 20 }}>
          {kpis.map(([label, value]) => (
            <div
              key={label}
              style={{
                display: "flex",
                flexDirection: "column",
                flex: 1,
                padding: "20px 24px",
                borderRadius: 20,
                background: "rgba(255,255,255,0.08)",
                border: "1px solid rgba(255,255,255,0.15)",
              }}
            >
              <div style={{ fontSize: 20, opacity: 0.65 }}>{label}</div>
              <div style={{ fontSize: 44, fontWeight: 700 }}>{value}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
