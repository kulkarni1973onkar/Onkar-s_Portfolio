import { ImageResponse } from "next/og";
import { profile } from "@/lib/content";

export const alt = "Onkar Kulkarni — Backend Engineer, Java and Spring Boot, AI Engineering";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 90, background: "#0b1426", color: "#fff" }}>
        <div style={{ fontSize: 76, fontWeight: 700 }}>{profile.name}</div>
        <div style={{ fontSize: 34, color: "#8db4ff", marginTop: 18 }}>{profile.headline}</div>
        <div style={{ fontSize: 30, color: "#b7c0d1", marginTop: 40 }}>{profile.statement}</div>
      </div>
    ),
    size,
  );
}
