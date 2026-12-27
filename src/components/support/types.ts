import type { SupportState } from '@/schemas/types'

/** Why one of Stripe's pages couldn't be opened, by the key that opened it. */
export type StripeFailure = { key: string; message: string }

/** Going to one of Stripe's pages, to pay or to manage support. */
export type StripePageControls = {
  /** The key of what's being opened at Stripe, if anything. */
  opening?: string
  failure?: StripeFailure
  /**
   * Opens the page `page` gives the address of, saying it's `key` that's
   * opening, unless something already is.
   */
  open: (key: string, page: () => Promise<string>) => Promise<void>
}

/** Whether, and at what tier, the person supports Feast Planner. */
export type SupportStateControls = {
  support?: SupportState
  loadError?: string
  /** Looks again, quietly: keeps what's shown when it fails. */
  reload: () => Promise<void>
}
