/** Whether something hasn't loaded yet, as it's still to load or loading. */
export const isLoading = (status: string) =>
  status === 'idle' || status === 'loading'
