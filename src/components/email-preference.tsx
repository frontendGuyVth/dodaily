"use client"

import { useOptimistic, useState, useTransition } from "react"
import { setEmailPreference } from "@/actions/email-preferences"

export function EmailPreference({ enabled }: { enabled: boolean }) {
  const [checked, setChecked] = useOptimistic(enabled)
  const [pending, start] = useTransition()
  const [error, setError] = useState("")
  return <div id="email-preferences">
    <label className="email-preference">
      <input type="checkbox" checked={checked} disabled={pending} onChange={event => {
        const next = event.currentTarget.checked
        start(async () => {
          setChecked(next)
          setError("")
          try { setError(await setEmailPreference(next)) }
          catch { setError("Could not save your email preference. Try again.") }
        })
      }} /> Daily reminders and streak emails
    </label>
    {error && <p role="alert">{error}</p>}
  </div>
}
