import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ส้มดี – ตรวจโรคใบและผลส้ม",
    short_name: "ส้มดี",
    description: "ตรวจวินิจฉัยโรคใบส้มและผลส้มด้วย AI บนมือถือ",
    lang: "th",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f0f9f1",
    theme_color: "#1c6a30",
    categories: ["agriculture", "utilities"],
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
