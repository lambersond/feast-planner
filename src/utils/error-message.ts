/** What went wrong, as the error says it, or `fallback` when it doesn't. */
export const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback
