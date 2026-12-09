"use client"

export default function WorkspaceError({ retry }: { retry: () => void }) {
  return (
    <section className="paper">
      <h2>Your workspace couldn’t load</h2>
      <p className="intro">Reload your workspace to see the latest saved tasks.</p>
      <button className="action" onClick={retry}>Reload workspace</button>
    </section>
  )
}
