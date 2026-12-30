import type { PANTRY_TABS } from './constants'
import type { StatusLink } from '@/components/common'
import type { Suggestion } from '@/components/pantry-suggestions/types'
import type {
  PantryDates,
  PantryItem,
  PantryState,
  RecipeNeed,
} from '@/schemas/types'
import type { ReactNode, RefObject } from 'react'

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
  /**
   * Whether it's said in the pinned status, as what was taken out is,
   * rather than under the add field: what Have it and Plan it say.
   */
  pinned?: true
  /** Where to go next, as the shopping list once a recipe's planned. */
  link?: StatusLink
}

/** Says something in the pinned status, with where to go next. */
export type Say = (message: string, link?: StatusLink) => void

/**
 * Adds something a recipe is missing to the pantry, by the list's name for
 * it, once that's saved, or once it's said why it couldn't be.
 */
export type HaveIt = (name: string) => Promise<void>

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

/** One of the pantry page's two tabs on a phone. */
export type PantryTab = (typeof PANTRY_TABS)[number]

/**
 * The pantry page's tabs: which shows on a phone, and whether the screen's
 * wide enough for both side by side, with no tabs.
 */
export type PantryTabsState = {
  /** What each tab's id, and its panel's, starts with. */
  id: string
  wide: boolean
  chosen: PantryTab
  choose: (tab: PantryTab) => void
}

export type PantryTabsProps = {
  tabs: PantryTabsState
  /** The pantry: what it has, adding to it, and what to use soon. */
  pantry: ReactNode
  /** What you can make from it. */
  make: ReactNode
}

/**
 * What What you can make shows: nothing to count, as with only what's
 * always here; that it's checking; that it's offline, or failed; that
 * there are no recipes; that none qualify; or the recipes it suggests.
 */
export type SuggestionsState =
  'empty' | 'loading' | 'offline' | 'error' | 'no-recipes' | 'none' | 'ready'

/** A recipe in What you can make, with what its card says of it. */
export type SuggestionCard = {
  suggestion: Suggestion
  /**
   * What it uses in place of what it needs, when it does, as "Using ground
   * turkey for ground beef".
   */
  using?: string
  /**
   * What it uses that's past its date or soon to expire, as the pantry
   * says it, "Spinach · Expires tomorrow", the earliest first.
   */
  dated: string[]
  /** What it's missing, A to Z, as the list names it. */
  missing: RecipeNeed[]
}

/** A group of What you can make: everything at home, or missing a few. */
export type SuggestionGroup = {
  key: 'all' | 'missing'
  /** Such as "Everything at home (1)". */
  heading: string
  cards: SuggestionCard[]
}

/** A row of Use soon: something soon to expire, and recipes that use it. */
export type SoonRow = {
  item: PantryItem
  /** When it expires, as "Expires tomorrow". */
  expires: string
  /** A couple of the recipes suggested that use it, in their order. */
  recipes: Suggestion[]
  /** How many more recipes use it but need too many things, said. */
  more?: string
}

export type NewIdeasProps = {
  /** The pantry, as a prompt for the person's own AI, to copy. */
  prompt: string
  /** Called once a recipe pasted from the assistant is saved. */
  onSaved: VoidFunction
}

export type WhatYouCanMakeProps = {
  state: SuggestionsState
  groups: SuggestionGroup[]
  /** What isn't counted, and why, under the recipes. */
  notes: string[]
  /** Asking the person's own AI for ideas, under the recipes or none. */
  ideas: NewIdeasProps
  /** Whether the pantry and the recipes are the household's. */
  household: boolean
  headingRef: RefObject<HTMLHeadingElement | null>
  onRetry: VoidFunction
  onHaveIt: HaveIt
  onSay: Say
}

export type SuggestionGroupsProps = Pick<
  WhatYouCanMakeProps,
  'groups' | 'notes' | 'headingRef' | 'onHaveIt' | 'onSay'
>

/** The missing thing a Have it is adding, in the recipe it's for. */
export type HaveItAdding = { recipeId: number; match: string }

export type SuggestionCardProps = {
  card: SuggestionCard
  /** Why it might seem a repeat, as Add a dish says. */
  note?: string
  /** What Have it is adding, as every Have it waits for it. */
  adding?: HaveItAdding
  /** Have it on one of its missing things, at its place among them. */
  onHaveIt: (need: RecipeNeed, place: number) => void
  onPlan: VoidFunction
}

export type SuggestionLineProps = {
  suggestion: Suggestion
  /** Smaller in Use soon, under the thing it uses, than in a card. */
  size: 'sm' | 'md'
  onPlan: VoidFunction
}

export type SoonCardProps = {
  rows: SoonRow[]
  onSay: Say
}

export type SoonRowProps = {
  row: SoonRow
  /** Plans one of its recipes. */
  onPlan: (suggestion: Suggestion) => void
}
