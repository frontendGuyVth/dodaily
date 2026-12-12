export function ProgressSummary({ label, done, total, unit, children }: {
  label: string; done: number; total: number; unit: string; children?: React.ReactNode
}) {
  const percentage = total ? Math.round(100 * done / total) : 0
  return <section className="paper progress-summary" aria-label={label}>
    <div><h2>{label}</h2><strong>{total ? percentage + "%" : "—"}</strong></div>
    <progress data-stage={done === 0 ? "TODO" : done === total ? "DONE" : "IN_PROGRESS"} aria-label={label} max={total || 1} value={done} />
    <p>{total ? `${done} of ${total} ${unit} complete` : `No ${unit} to track yet.`}</p>
    {children}
  </section>
}
