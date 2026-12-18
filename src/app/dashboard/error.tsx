"use client"

import { useTransition } from "react"

export default function WorkspaceError({ retry }: { retry: () => void }) {
  const [pending, startTransition] = useTransition()
  return (
    <section className="paper">
      <h2>Your workspace couldn’t load</h2>
      <p className="intro">Reload your workspace to see the latest saved tasks.</p>
      <button className="action" disabled={pending} onClick={() => startTransition(retry)}>{pending ? "Reloading…" : "Reload workspace"}</button>
    </section>
  )
}
