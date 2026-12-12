export async function measureWorkspace<T>(operation: string, run: () => Promise<T>): Promise<T> {
  if (process.env.WORKSPACE_TIMINGS !== "1") return run()
  const started = performance.now()
  try {
    return await run()
  } finally {
    console.info("[workspace-ms]", operation, Math.round(performance.now() - started))
  }
}
