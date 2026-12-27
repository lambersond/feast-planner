import type { PantryDates, PantryItem, PantryState } from '@/schemas/types'
import type { RefObject } from 'react'

/**
 * How an add went: what's said of it goes in the pantry's status line too,
 * and a failure says why, for a panel over the page to show itself.
 */
export type AddOutcome = { ok: true } | { ok: false; message: string }

/**
 * Adds things to the pantry, as the person named them, saying the rest are
 * left to add when `leftOver` says some were.
 */
export type AddToPantry = (
  names: string[],
  leftOver?: boolean,
) => Promise<AddOutcome>

/** The pantry as it loads. */
export type LoadedPantry =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; pantry: PantryState }

/** Something just taken out of the pantry, which Undo puts back. */
export type Removed = {
  /** As it was, so it goes back with its own day. */
  item: PantryItem
  /** Whether taking it out was saved, once it's known. */
  saved: Promise<boolean>
}

/** What was last done to the pantry, said on the page. */
export type Said = {
  message: string
  /** What was taken out, while it can be put back. */
  removed?: Removed
}

export type AddToPantryProps = {
  fieldRef: RefObject<HTMLInputElement | null>
  /** What the last add did, said in the status line. */
  status: string
  /** Why the last add couldn't be made. */
  error?: string
  onAdd: AddToPantry
  /** As dictation starts, for what the last add said, and why, to go. */
  onDictate: VoidFunction
}

/** Takes something out of the pantry. */
export type OnUsedUp = (item: PantryItem) => void

/** Says these things are still here, today, so meals no longer flag them. */
export type StillHave = (ids: number[]) => Promise<void>

/** Says whether something is always here, as salt is, or not. */
export type SetAlways = (id: number, always: boolean) => Promise<void>

/**
 * Sets all of something's dates, once that's saved, answering how it went,
 * with why it couldn't be done for the dates panel to say.
 */
export type SetDates = (id: number, dates: PantryDates) => Promise<AddOutcome>

/** Opens the dates panel for something. */
export type OnDates = (item: PantryItem) => void

export type PantryListProps = {
  /** From A to Z. */
  items: PantryItem[]
  /** The browser's day, which the dates are said from. */
  today: string
  listRef: RefObject<HTMLUListElement | null>
  onUsedUp: OnUsedUp
  onAlways: SetAlways
  onDates: OnDates
}

export type PantryRowMenuProps = {
  item: PantryItem
  onAlways: SetAlways
  onDates: OnDates
}

export type CheckTheseProps = {
  /** What meals used since anyone last said it was here, in order. */
  items: PantryItem[]
  today: string
  /** Where focus goes once the card goes. */
  headingRef: RefObject<HTMLHeadingElement | null>
  onStillHave: StillHave
  onUsedUp: OnUsedUp
  onAlways: SetAlways
}

/** A row of the Check these card, and its answers. */
export type CheckRow = {
  item: PantryItem
  /** The meals that used it, as "Shakshuka on Tue". */
  uses: string
  stillHave: VoidFunction
  usedUp: VoidFunction
  always: VoidFunction
}
