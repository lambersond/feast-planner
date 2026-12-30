import type {
  PantryItem,
  RecipeNeed,
  RecipeNeeds,
  RecipeSummary,
} from '@/schemas/types'

/** Something in the pantry a recipe uses, by the pantry's name for it. */
export type DatedThing = Pick<PantryItem, 'name'> & { expiresOn: string }

/** A recipe counted against the pantry, as suggestions rank it. */
export type Suggestion = {
  recipe: RecipeSummary
  /** How many things it needs, counted once for each match. */
  needed: number
  /** How many of those the pantry has, things always here included. */
  atHome: number
  /** How many of those aren't always here: what it would use up. */
  used: number
  /** What it needs that the pantry hasn't, named as the list would. */
  missing: RecipeNeed[]
  /** What it uses that expires soon: from today to a few days out. */
  soon: DatedThing[]
  /** What it uses that's past its date, which counts as at home. */
  past: DatedThing[]
  /**
   * What it needs that's at home only by a swap, named as the list would,
   * with the pantry's name for the thing it uses instead.
   */
  swapped: { insteadOf: string; using: string }[]
}

/**
 * The pantry as it loaded, to count recipes against: not yet, or once it
 * has, or failed.
 */
export type LoadedPantry =
  | { status: 'loading' }
  | { status: 'ready'; items: PantryItem[] }
  | { status: 'error' }

/** The recipe needs as they loaded: not yet, or once they have, or failed. */
export type LoadedNeeds =
  | { status: 'loading' }
  | { status: 'ready'; needs: RecipeNeeds }
  | { status: 'error' }

/**
 * Where the recipe needs are: not asked for, loading, known not to load
 * for want of a connection, failed, or loaded.
 */
export type NeedsStatus = 'idle' | 'loading' | 'offline' | 'error' | 'ready'
