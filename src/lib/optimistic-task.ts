// React can replay a pending change over a newer server snapshot.
export function applyTaskChange<T extends { id: string; version: string; saving?: boolean }>(
  rows: T[], change: { id: string; version: string | null; row: T | null },
): T[] {
  const index = rows.findIndex(row => row.id === change.id)
  if (change.version === null) {
    return index < 0 && change.row ? [{ ...change.row, saving: true }, ...rows] : rows
  }
  if (index < 0 || rows[index].version !== change.version) return rows
  if (!change.row) return rows.filter(row => row.id !== change.id)
  const next = rows.slice()
  next[index] = { ...change.row, saving: true }
  return next
}
