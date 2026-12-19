-- Run as a standalone statement outside a migration transaction.
CREATE INDEX CONCURRENTLY IF NOT EXISTS tasks_workspace_list_idx
  ON public.tasks ("userId", status, "dueDate", "createdAt" DESC, id);
