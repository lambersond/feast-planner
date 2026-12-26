import type { PantryItem, PantryState } from '@/schemas/types'
import type { RefObject } from 'react'

/**
 * How an add went: what's said of it goes in the pantry's status line too,
 * and a failure says why, for a panel over the page to show itself.
 */
export type AddOutcome = { ok: true } | { ok: false; message: string }

/** Adds things to the pantry, as the person named them. */
export type AddToPantry = (names: string[]) => Promise<AddOutcome>

/** A change to the pantry's things as shown. */
export type ItemsChange = (items: PantryItem[]) => PantryItem[]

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

/** What was last done to the pantry, said in its status line. */
export type Said = {
  message: string
  /** What was taken out, while it can be put back. */
  removed?: Removed
}

export type AddToPantryProps = {
  fieldRef: RefObject<HTMLInputElement | null>
  /** What was last done, said in the status line. */
  status: string
  /** Why the last change couldn't be made. */
  error?: string
  /** Puts back what was last taken out; without it, there's no Undo. */
  onUndo?: VoidFunction
  /** Whether it's being put back right now. */
  undoing: boolean
  onAdd: AddToPantry
}

/** Takes something out of the pantry. */
export type OnUsedUp = (item: PantryItem) => void

/** Says these things are still here, today, so meals no longer flag them. */
export type StillHave = (ids: number[]) => Promise<void>

/** Says whether something is always here, as salt is, or not. */
export type SetAlways = (id: number, always: boolean) => Promise<void>

export type PantryListProps = {
  /** From A to Z. */
  items: PantryItem[]
  listRef: RefObject<HTMLUListElement | null>
  onUsedUp: OnUsedUp
  onAlways: SetAlways
}

export type PantryRowMenuProps = {
  item: PantryItem
  onAlways: SetAlways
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
