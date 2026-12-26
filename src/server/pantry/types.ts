/**
 * An add that would leave more in the pantry than it can keep, with how
 * many more things it has room for.
 */
export type PantryFailure = {
  error: 'PANTRY_FULL'
  message: string
  room: number
}
