import 'server-only'

// What someone without a name is called
const NO_NAME = 'A member'

/** Someone whose name is shown: empty when their account has gone. */
export type Named = { name: string | null } | null | undefined

/** Someone's name, or "A member" when they have none. */
export const nameOf = (user: Named) => user?.name?.trim() || NO_NAME

/** The first word of someone's name, or "A member" when they have none. */
export const firstName = (user: Named) =>
  user?.name?.trim().split(/\s+/, 1)[0] || NO_NAME
