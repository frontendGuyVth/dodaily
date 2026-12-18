export function WorkspaceLoading({ label }: { label: string }) {
  return <div className="load-panel" role="status">
    <p>{label}</p>
    <div aria-hidden="true" className="skeleton" /><div aria-hidden="true" className="skeleton" />
  </div>
}
