import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "DoDaily", short_name: "DoDaily",
    description: "Your daily tasks and monthly and yearly goals.",
    start_url: "/dashboard", scope: "/", display: "standalone",
    background_color: "#191522", theme_color: "#6444c4",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
