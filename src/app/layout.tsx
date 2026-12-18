import type { Metadata } from "next"
import { OfflineSupport } from "@/components/offline-support"
import "./globals.css"

export const metadata: Metadata = {
  title: "DoDaily",
  description: "A personal workspace for daily priorities.",
  icons: { icon: "/dodaily.svg" },
}

const themeScript = `try {
  var theme = localStorage.getItem("dodaily-theme");
  if (theme === "dark" || theme === "light") document.documentElement.dataset.theme = theme;
} catch {}`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body><OfflineSupport />{children}</body>
    </html>
  )
}
