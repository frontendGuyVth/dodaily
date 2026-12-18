"use client"

import { useEffect } from "react"

export function OfflineSupport() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Online navigation still works if browser storage is unavailable.
      })
    }
  }, [])
  return null
}
