/**
 * Where sending and cancelling invitations say how it went: what went
 * wrong, or what was done, in the line that's announced.
 */
export type InviteFeedback = {
  setError: (error: string | undefined) => void
  setSaid: (said: string) => void
}
