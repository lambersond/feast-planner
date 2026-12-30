import type { MealSlot } from '@/constants'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { PhotoData } from '@/schemas/photo-schema'
import type {
  AddLabelsCounts,
  PantryItem,
  PlannedMeal,
  PlanNoticeView,
  RecipeSummary,
} from '@/schemas/types'

/** A meal of a day, such as dinner on 2026-10-12. */
export type MealTime = { date: string; slot: MealSlot }

/** The days a list of meals holds: from one day on, or up to another too. */
export type HeldDays = { from: string; to?: string }

/** The recipes planned for one meal of one day. */
export type MealGroup<T extends MealTime> = MealTime & { meals: T[] }

/** One day's meals, breakfast first. */
export type DayGroup<T extends MealTime> = {
  date: string
  slots: MealGroup<T>[]
}

/** A planned meal with its recipe. */
export type UpcomingMeal = PlannedMeal & { recipe: RecipeSummary }

/**
 * A dish of a meal, as far as its place in the meal goes: when it was
 * planned, by its id, and whether it's marked the meal's main dish.
 */
export type MealDish = Pick<PlannedMeal, 'id' | 'main'>

/** The page a meal's page links back to: the Week page or the meal plan. */
export type MealPageFrom = 'week' | 'plan'

/** What a link to a meal's page says besides the meal. */
export type MealPageLink = {
  /** The plan it's of; the household's without one. */
  scope?: PlanScopeName
  /** The dish it opens on, by its id; the meal's main dish without one. */
  dish?: number
  /** Where it was opened from, which it links back to. */
  from?: MealPageFrom
}

/**
 * The page the pantry was opened from, besides the shopping list, which it
 * links back to: Plan meals.
 */
export type PantryFrom = 'planner'

/** Where a page's back link goes, and what it says. */
export type BackLink = { href: string; label: string }

/** What a notice says: who planned, and the dishes they added. */
export type PlanNoticeWords = Pick<PlanNoticeView, 'from' | 'meals'>

export type TagMatch = 'any' | 'all'

export type TagFilter = {
  /** Recipes need one of these tags, or all of them. None means any recipe. */
  tags: string[]
  match?: TagMatch
  /** Recipes with any of these tags are left out. */
  exclude?: string[]
}

/** How likely a recipe is to be picked, against 1 for one not had lately. */
export type Weigh<T> = (candidate: T) => number

/** One way to cook a recipe, such as "Instant Pot" or "Stovetop". */
export type CookingMethod<S> = {
  /** What to call it, as "Instant Pot", "Charcoal grill" or "Slow cooker". */
  name: string
  /**
   * The section of its steps, as the recipe names it, such as "Instant Pot
   * Instructions". Its steps in other sections are parts of it, like a
   * sauce made only that way.
   */
  section: string
  steps: S[]
}

/**
 * A recipe's steps when it gives more than one way to cook it: the steps
 * every way shares before them, each way's own steps, and the steps every
 * way shares after them. Every step is in exactly one of them, in order.
 */
export type RecipeMethods<S> = {
  before: S[]
  methods: CookingMethod<S>[]
  after: S[]
}

/** A line of a recipe's list, with the group it's in, like "For the sauce". */
export type ListLine = {
  text: string
  section?: string
}

/** An ingredient read from a line, as the recipe form holds one. */
export type IngredientRow = {
  quantity: string
  name: string
  section?: string | null
}

/** A step read from a line, as the recipe form holds one. */
export type StepRow = {
  text: string
  section?: string | null
}

/** A step split into the steps it reads as. */
export type StepSplit = {
  /** The steps, or only the step when it doesn't split. */
  parts: string[]
  /** Whether where they end is a guess, rather than its own numbering. */
  guessed: boolean
}

export type ParsedIngredient = {
  quantity: string
  name: string
}

/** A photo made smaller, in base64, with a preview to show. */
export type ShrunkPhoto = PhotoData & { preview: string }

/** A recipe page as the bookmarklet read it in someone's browser. */
export type CapturedPage = { url: string; html: string; text?: string }

/**
 * Why a recipe can't be public: it was imported from a site, or it's a copy
 * someone shared.
 */
export type PrivateReason = 'imported' | 'shared'

/** A recipe's tags, by its id, such as those it's to have in place of its own. */
export type RecipeTags = { id: number; tags: string[] }

/**
 * What adding tags to some recipes does: the tags of each that changes, and
 * how many recipes get any of them, already have them all, or can't take
 * them all, and of those, how many have no room for any.
 */
export type TagsAdded = {
  changes: RecipeTags[]
  counts: Omit<AddLabelsCounts, 'kept'>
}

/**
 * An image a page loads first, as its HTML preloads it: the sizes it comes
 * in, and how wide it's shown, for the browser to pick one, or one address.
 */
export type PreloadedImage = { srcset?: string; sizes?: string; src?: string }

/** The browser, with what it says of the connection, where it does. */
export type NavigatorOnConnection = Navigator & {
  connection?: { saveData?: boolean }
}

/** What the app knows of reaching the site, besides what the browser says. */
export type ConnectionState = {
  /**
   * A request to the site failed for want of a connection, or was answered
   * with a copy saved before, since one last reached it.
   */
  unreachable: boolean
  /**
   * When the copies saved before that the API's paths answered with were
   * saved, as times, by path, while they're what shows.
   */
  savedAt: Readonly<Record<string, number>>
}

/** Where a finger was, sideways, and when, in milliseconds. */
export type SwipeSample = { x: number; t: number }

/** How a swipe across the panels ended. */
export type SwipeEnd = {
  /** How far it went from where it began, sideways and down. */
  dx: number
  dy: number
  /** How fast it was going sideways at the end, in pixels a millisecond. */
  velocity: number
  /** How wide the panel it's on is. */
  width: number
}

/** Which side of the tab shown another tab shows, while a swipe's followed. */
export type SwipeSide = 'before' | 'after'

/**
 * A change to the pantry's things as a page shows them, made to them as
 * they are by then.
 */
export type PantryItemsChange = (items: PantryItem[]) => PantryItem[]

/**
 * How near something in the pantry is to its expiry date: past it, or
 * soon, within a few days.
 */
export type ExpiryState = 'past' | 'soon'

/**
 * Why swaps weren't kept, as the page says it: the words to say, and the
 * need whose box it's about, by its match, when it's one box's.
 */
export type SwapsNotSaved = { message: string; insteadOf?: string }
