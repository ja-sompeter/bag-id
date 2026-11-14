import { ImageResponse } from "next/og";

export const alt = "BAG ID — Your luggage. Always identifiable.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#FAFAF9",
          padding: "72px 80px",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              background: "#111214",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 26,
              fontWeight: 700,
            }}
          >
            ID
          </div>
          <div style={{ fontSize: 28, fontWeight: 600, letterSpacing: 6, color: "#111214" }}>BAG ID</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: 76,
              fontWeight: 600,
              letterSpacing: -3,
              lineHeight: 1.05,
              color: "#111214",
            }}
          >
            <span>Your luggage.</span>
            <span>Always identifiable.</span>
          </div>
          <div style={{ fontSize: 28, color: "#71767D", maxWidth: 820, lineHeight: 1.4 }}>
            NFC luggage identification. Tap the tag, open the owner&apos;s profile, get the bag home.
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 22, color: "#71767D" }}>
          <div style={{ width: 44, height: 3, background: "#2563EB", borderRadius: 2 }} />
          bagid.sk
        </div>
      </div>
    ),
    size,
  );
}
