/** A link's whole address, from its path on Feast Planner. */
export const linkTo = (path: string) =>
  new URL(path, globalThis.location.origin).href

/** The day a link stops working, such as "December 1, 2026". */
export const dayOf = (expiresAt: string) =>
  new Date(expiresAt).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
