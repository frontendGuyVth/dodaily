export default function Loading() {
  return <div className="load-panel" role="status">
    <p>Loading workspace…</p>
    <div aria-hidden="true" className="skeleton" /><div aria-hidden="true" className="skeleton" />
  </div>
}
