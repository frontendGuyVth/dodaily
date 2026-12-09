"use client"

import { ChevronDown, Monitor, Moon, Sun } from "lucide-react"
import { useSyncExternalStore } from "react"

const key = "dodaily-theme"
const eventName = "dodaily-theme-change"
const icons = { system: Monitor, light: Sun, dark: Moon }

function subscribe(callback: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key !== key && event.key !== null) return
    try {
      document.documentElement.dataset.theme = localStorage.getItem(key) ?? "system"
    } catch {}
    callback()
  }
  window.addEventListener(eventName, callback)
  window.addEventListener("storage", onStorage)
  return () => {
    window.removeEventListener(eventName, callback)
    window.removeEventListener("storage", onStorage)
  }
}

function getTheme() {
  const theme = document.documentElement.dataset.theme
  return theme === "light" || theme === "dark" ? theme : "system"
}

export function ThemeControl() {
  const theme = useSyncExternalStore(subscribe, getTheme, () => "system" as const)
  const Icon = icons[theme]

  function changeTheme(value: string) {
    document.documentElement.dataset.theme = value
    try {
      localStorage.setItem(key, value)
    } catch {}
    window.dispatchEvent(new Event(eventName))
  }

  return (
    <label className="theme-control">
      <Icon size={16} aria-hidden="true" />
      <select aria-label="Color theme" value={theme} onChange={event => changeTheme(event.target.value)}>
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
      <ChevronDown size={13} aria-hidden="true" />
    </label>
  )
}
