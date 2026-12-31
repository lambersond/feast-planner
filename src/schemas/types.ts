import type { PlanScopeName } from './household-schema'
import type { MealAssignment } from './meal-plan-schema'
import type { RecipeInput } from './recipe-schema'
import type { ItemUses } from './shopping-list-schema'
import type { MealSlot, SWAP_GOALS, SWAP_HOWS, SWAP_REASONS } from '@/constants'
import type { SupportTier } from '@/constants/support'

/** Someone in the household, as its members see them. */
export type HouseholdMember = {
  userId: number
  /** Their name as Google gives it. */
  name: string
  image: string
  owner: boolean
  /** Whether it's the person asking. */
  you: boolean
  joinedAt: string
}

/** An invitation the household has sent, waiting for an answer. */
export type HouseholdInvite = {
  id: number
  email: string
  /** The name of the member who sent it. */
  invitedBy: string
  expiresAt: string
  /** Whether the person asking can cancel it: the owner, or who sent it. */
  canCancel: boolean
}

/** The person's household, as only its members see it. */
export type Household = {
  id: number
  /** The name it was given, or '' when it has none. */
  name: string
  /** Its name, or its members' first names when it has none. */
  displayName: string
  /** The owner first, then in the order they joined. */
  members: HouseholdMember[]
  invites: HouseholdInvite[]
  /** Whether the person asking is the owner. */
  youOwn: boolean
  /** Whether members and invitations together are at the limit. */
  full: boolean
}

/** An invitation to the person asking, from another household. */
export type Invitation = {
  id: number
  /** The name of who sent it. */
  from: string
  /** The household's name, or '' when it has none, as its members aren't shown. */
  household: string
  expiresAt: string
}

/** A dish a notice says was planned: its recipe's title, at a meal of a day. */
export type PlanNoticeMeal = { date: string; slot: MealSlot; title: string }

/**
 * One entry in the bell: the dishes another member added to the household's
 * meal plan, at one save or a few soon after each other.
 */
export type PlanNoticeView = {
  id: number
  /** Who planned, by their first name when they did. */
  from: string
  /** The dishes added, earliest first, then breakfast, lunch and dinner. */
  meals: PlanNoticeMeal[]
  /** The Week page at the week of its first day, on the household's plan. */
  url: string
  /** When dishes were last added to it. */
  updatedAt: string
  /** Whether the person has seen it in the bell. */
  seen: boolean
}

/**
 * What GET /api/household gives: the person's household, invitations to
 * them, and what's been planned for the household lately.
 */
export type HouseholdState = {
  household?: Household
  invitations: Invitation[]
  /**
   * The person's notices about their household's plan, newest first, from
   * the last two weeks; none out of a household.
   */
  notices: PlanNoticeView[]
  /**
   * The server's time when the notices were read, to send back when they're
   * seen, so one changed since stays new.
   */
  noticesAt: string
  /** Whether the person is told when someone plans meals for the household. */
  planNotices: boolean
}

/** What a push notification carries, for the service worker to show. */
export type PushMessage = {
  title: string
  body: string
  /** The page to open when it's tapped, on this site. */
  url: string
}

/** A meal on someone's plan, as the API returns it. */
export type PlannedMeal = MealAssignment & {
  id: number
  /** The day it was cooked, once it has been, which takes it off the plan. */
  cookedOn?: string
  /**
   * Whether it's marked its meal's main dish, which the meal goes by. The API
   * leaves it out when it isn't: a meal with none marked goes by the dish
   * planned first.
   */
  main?: boolean
}

/**
 * A meal that was cooked, with its recipe's title, so it stays in history by
 * name once its recipe is out of sight, as when whoever it came from has
 * left the household with it.
 */
export type CookedMeal = PlannedMeal & { title: string }

/** Meals someone cooked, the latest first, and whether they cooked earlier ones. */
export type CookedMeals = { meals: CookedMeal[]; earlier: boolean }

/** A recipe someone had lately: the day they last had it, and how often. */
export type RecentMeal = { recipeId: number; lastHad: string; times: number }

/**
 * A dish of a meal as the meal's page shows it: with its recipe's title,
 * which shows whether or not the person can open the recipe, and the
 * recipe, as its own page has it, when they can.
 */
export type MealPageDish = PlannedMeal & {
  title: string
  recipe?: RecipeDetail
  /**
   * The swaps their kitchen keeps for the recipe, when it needs something
   * or they keep some for it.
   */
  yourSwaps?: YourSwapsView
}

/**
 * What a meal's page shows: the meal's dishes on a plan, cooked ones too,
 * its main dish first, and whose plan it is: the household's, or the
 * person's own, which is `justYou` when they're in a household as well.
 */
export type MealView = {
  scope: PlanScopeName
  justYou: boolean
  dishes: MealPageDish[]
}

/** A saved recipe, as the API returns it. */
export type RecipeDetail = RecipeInput & {
  id: number
  authorId: number
  /**
   * Whose it is, when it's another household member's: the first name of the
   * member who made it, or saved it when its maker isn't one. Absent or ''
   * for the person's own.
   */
  addedBy?: string
  /**
   * How the person asking can change it: as its `maker`, who can do
   * anything with it, or as a `member` of its maker's household, who can
   * edit it and change its photo but not delete it or make it public or
   * private. Absent when they can't change it, as with a recipe they, or a
   * member, only saved.
   */
  editAs?: 'maker' | 'member'
  /**
   * Imported from a site, so it stays private. Marked when it's saved with a
   * link to a site, and kept once the link is cleared.
   */
  imported?: boolean
  /**
   * Who shared it, by their first name, when it's a copy someone added from
   * a link they shared. A copy stays private.
   */
  sharedBy?: string
}

/**
 * A recipe as a share link gives it: as it was when the link was made, with
 * who shared it, by their first name.
 */
export type SharedRecipe = Pick<
  RecipeDetail,
  | 'title'
  | 'description'
  | 'sourceUrl'
  | 'sourceName'
  | 'imageUrl'
  | 'prepTime'
  | 'cookTime'
  | 'totalTime'
  | 'servings'
  | 'calories'
  | 'tags'
  | 'ingredients'
  | 'steps'
> & { sharedBy: string }

/** Who's opened a share link, as its page answers them. */
export type ShareViewer =
  /** Signed out, so asked to sign in to add it. */
  | { is: 'signed-out' }
  /** Whoever made the link, who can't add a copy of their own. */
  | { is: 'sharer' }
  /** Signed in, and yet to add it. */
  | { is: 'new' }
  /** Added a copy from it already, which is theirs to open. */
  | { is: 'added'; copyId: number }

/**
 * What a share link's page shows: the recipe and what the person can do
 * with it, or that it's gone, the same whether it ended, was stopped or
 * never was.
 */
export type ShareView =
  | { status: 'open'; recipe: SharedRecipe; viewer: ShareViewer }
  | { status: 'gone' }

/**
 * A link someone made to share a copy of a recipe, as they see it: its path
 * on Feast Planner, and when it stops working.
 */
export type ShareLink = { path: string; expiresAt: string }

/** The fields recipe lists and cards need. */
export type RecipeSummary = Pick<
  RecipeDetail,
  | 'id'
  | 'authorId'
  | 'title'
  | 'sourceUrl'
  | 'sourceName'
  | 'imageUrl'
  | 'public'
  | 'tags'
  | 'prepTime'
  | 'cookTime'
  | 'totalTime'
  | 'calories'
  | 'addedBy'
  | 'editAs'
>

/**
 * What changing labels across recipes does, as /api/recipe/tags says: how
 * many recipes change, as the person can edit them, and how many in their
 * library keep their labels, as they can't, such as one saved from someone
 * outside their household.
 */
export type RelabelCounts = { changed: number; kept: number }

/**
 * What adding labels to recipes does, as /api/recipe/tags/add says, of the
 * recipes asked for: how many get any of the labels (`changed`); how many
 * already have them all (`unchanged`); how many can't take them all, as a
 * recipe has 20 labels at most (`full`), of which `noRoom` have 20 already
 * and take none; and how many are left as they are as the person can't edit
 * them, such as one saved from someone outside their household (`kept`).
 */
export type AddLabelsCounts = {
  changed: number
  unchanged: number
  full: number
  noRoom: number
  kept: number
}

/** One thing to buy, as the API returns it. */
export type ShoppingListItem = {
  id: number
  /**
   * The same for every way the thing's name is written, as "Onion" and
   * "Onions" both are "onion", so it pairs with the same thing on another
   * list.
   */
  key: string
  /**
   * What it pairs by with the pantry's things, as At home and Put in pantry
   * pair them: its key, but kinds of salt are salt, and words such as
   * "boneless" or "baby" at the start go, so "Kosher salt" pairs with Salt.
   * Missing only from a copy made before matches came, as an older tab's or
   * the offline copy's, which pairs by key (matchOf).
   */
  match?: string
  name: string
  /** How much the meals need altogether, such as "3 cups". */
  amount: string
  /** The recipes that need it. */
  recipes: string[]
  checked: boolean
  uses: ItemUses
  /** Added by the person, not made from a recipe: no amount, recipes or uses. */
  custom: boolean
}

export type ShoppingList = {
  /** The days it covers, from the day it was made to the last planned meal. */
  firstDay: string
  lastDay: string
  /** How many planned meals it's for. */
  meals: number
  items: ShoppingListItem[]
}

/** Someone's list, and how it compares with their plan from a day on. */
export type ShoppingListState = {
  list?: ShoppingList
  /** How many meals are planned from that day on. */
  planned: number
  /** Whether meals were added to the plan or taken off since the list was made. */
  changed: boolean
}

/** Something in the pantry, as the API returns it. */
export type PantryItem = {
  id: number
  name: string
  /**
   * The key the shopping list gives a line with this name, but "Pepper" on
   * its own is black pepper, as pantries name it.
   */
  key: string
  /**
   * What it pairs by with the lists' lines, as their `match` does, so a
   * line with the same match is something the pantry has. Missing only from
   * a copy made before matches came, which pairs by key (matchOf).
   */
  match?: string
  /**
   * The day someone last said it's here, as their browser had it. A Still
   * have keeps the day after instead when a meal cooked that day used it,
   * so that meal stops flagging it. Meals had from it on flag it.
   */
  seenOn: string
  /** Whether it's always here, as salt is, so meals that use it don't flag it. */
  always?: boolean
  /**
   * The browser's day it went into the pantry. Missing only from a copy the
   * service worker saved before dates came.
   */
  storedOn?: string
  /** The day it expires, when someone set one. */
  expiresOn?: string
  /**
   * The meals that used it since `seenOn`, the latest first, so someone can
   * say whether it's still here. Only when there are some.
   */
  usedIn?: PantryUse[]
}

/**
 * All of something's dates in the pantry: the day it was stored, and the
 * day it expires, when it has one.
 */
export type PantryDates = { storedOn: string; expiresOn?: string }

/** What Undo puts back of something it takes back into the pantry. */
export type PantryPutBack = Pick<
  PantryItem,
  'always' | 'storedOn' | 'expiresOn'
>

/** A meal that used something in the pantry: its recipe, and the day it was had. */
export type PantryUse = { title: string; day: string }

/** The pantry someone uses: their household's when they're in one. */
export type PantryState = {
  /** From A to Z. */
  items: PantryItem[]
  scope: PlanScopeName
}

/** The pantry after an add, with what the add named. */
export type PantryAdded = PantryState & {
  /** The names added, as tidied. */
  added: string[]
  /** The pantry's names for the things named that it had already. */
  already: string[]
}

/** Something a recipe needs, named as the shopping list would. */
export type RecipeNeed = {
  /** What it pairs by with the pantry's things, as list rows' `match` does. */
  match: string
  name: string
  /** Whether Have it can add `name` so the pantry pairs it with this need. */
  canAdd: boolean
  /**
   * The matches of what will do instead, the first to try first, when there
   * are any: the swap the person's kitchen keeps for it, then the swaps the
   * recipe offers on every counted line behind it. A thing with one of them
   * counts as having it.
   */
  swaps?: string[]
}

/**
 * The swaps someone's kitchen keeps for a recipe, as its pages show them.
 * Never part of the recipe, so never saved with it, shared or copied.
 */
export type YourSwapsView = {
  /** Whether they're the household's, rather than the person's own. */
  household: boolean
  /** Each thing the recipe needs, once, in its order, with the swap kept. */
  needs: { match: string; name: string; use?: string }[]
  /**
   * Each line's kept swaps, by its place in the recipe. `for` names the
   * need, only on a line that gives more than one.
   */
  byLine: { use: string; for?: string }[][]
  /** Swaps for needs the recipe lacks now, by name when kept; Save drops them. */
  gone: { name: string; use: string }[]
}

/**
 * A swap a kitchen keeps for one thing a recipe needs, as it's sent to be
 * kept: the need by its match, and what they use instead.
 */
export type SwapToSave = { insteadOf: string; use: string }

/**
 * What swap ideas are asked for: healthier swaps or other options, for one
 * of a recipe's lines, counted from 0, or for the whole recipe without one.
 */
export type SwapIdeasAsk = {
  goal: (typeof SWAP_GOALS)[number]
  line?: number
}

/**
 * Swap ideas as they're asked for from a page: what's asked, with the names
 * of the lines it's about as the page has them, the one asked about or the
 * first ones for the whole recipe, so no answer is given for other lines
 * once the recipe's changed. They're only compared, never sent to AI.
 */
export type SwapIdeasRequest = SwapIdeasAsk & { names: string[] }

/** A swap AI suggested for one line of a recipe, as the app shows it. */
export type SwapIdea = {
  /** The line it's for, counted from 0. */
  line: number
  /** What to use instead, as a recipe names it. */
  use: string
  /** For healthier swaps, what makes it healthier. */
  reason?: (typeof SWAP_REASONS)[number]
  /** How much to use, against what the line asks for. */
  how?: (typeof SWAP_HOWS)[number]
  /** The need it can be kept for: the line's one counted need's match. */
  insteadOf?: string
  /** A lighter version of the line's own food: the need the pantry counts it as. */
  countsAs?: string
}

/** Swap ideas for a recipe, and whether it had lines past those sent. */
export type SwapIdeas = { ideas: SwapIdea[]; cut: boolean }

/** What each recipe in the library needs, to count against a pantry. */
export type RecipeNeeds = {
  /**
   * Newest first. `listed` says whether it has any ingredient lines;
   * `needs` is empty when none of them is counted.
   */
  recipes: { recipeId: number; listed: boolean; needs: RecipeNeed[] }[]
  /** Whether the oldest recipes weren't read, past a cap. */
  partial: boolean
}

/** Food or drink AI read on a receipt, to tick to add to the pantry. */
export type ReceiptItem = {
  /** Its everyday name, as a recipe says it, such as "Whole milk". */
  name: string
  /** Whether AI wasn't sure what the line is: it could be something else. */
  unsure: boolean
}

/** The food and drink AI read on a receipt. */
export type ReceiptRead = {
  /** Each once, up to as many as one add takes. */
  items: ReceiptItem[]
  /** Whether the receipt had more than those, which are left out. */
  more: boolean
}

/** Whether, and at what tier, the person supports Feast Planner. */
export type SupportState = {
  /** Whether support payments are set up, so they can be made. */
  available: boolean
  /** The tier they support it at, while they have a subscription. */
  tier?: SupportTier
}

/** Where to send the person's browser: a page at Stripe. */
export type StripePage = { url: string }
