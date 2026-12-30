/** How many recipes each user can make public. The rest stay private. */
export const MAX_PUBLIC_RECIPES = 3

export const RECIPE_LIMITS = {
  title: 200,
  description: 2000,
  sourceName: 120,
  url: 2048,
  minutes: 10_080,
  servings: 1000,
  calories: 10_000,
  tags: 20,
  tag: 40,
  ingredients: 200,
  quantity: 100,
  ingredientName: 300,
  steps: 100,
  step: 4000,
  section: 120,
  // The other ingredients a line offers instead, and each one's length, as
  // long as a pantry thing's name
  swaps: 3,
  swap: 80,
} as const

/**
 * What a recipe's review says when its method came as one paragraph and was
 * split into steps where each part seemed to end.
 */
export const SPLIT_WARNING =
  'The method was one paragraph, so it was split into steps. Check them.'

/** What a recipe's review says when its page had no ingredients to read. */
export const NO_INGREDIENTS_ON_PAGE =
  'We couldn’t find the ingredients on this page. Add them below.'

/** What a recipe's review says when its page had no steps to read. */
export const NO_STEPS_ON_PAGE =
  'We couldn’t find the steps on this page. Add them below.'

/** What a recipe's review says when its photos had no ingredients to read. */
export const NO_INGREDIENTS_IN_PHOTO =
  'We couldn’t find the ingredients in the photo. Add them below.'

/** What a recipe's review says when its photos had no steps to read. */
export const NO_STEPS_IN_PHOTO =
  'We couldn’t find the steps in the photo. Add them below.'

/** How many labels someone can change at once across their recipes. */
export const MAX_LABELS_CHANGED = 50

/** How many recipes someone can add labels to at once. */
export const MAX_RECIPES_LABELED = 500

/** The largest id the database's int columns hold. */
export const MAX_ID = 2_147_483_647

/** The most meals the planner picks and plans at once: three a day for a week. */
export const MAX_MEALS = 21

/**
 * The media query for screens from Tailwind's md breakpoint up, where `md:`
 * styles apply: tablets and larger, which have room to lay out side by side
 * what phones show one at a time.
 */
export const WIDE_SCREEN = '(min-width: 48rem)'

/**
 * The media query for a finger rather than a mouse: phones and tablets,
 * which have a camera to take a photo with, and an on-screen keyboard that
 * opens over what's focused.
 */
export const TOUCH = '(pointer: coarse)'

/** The meals of the day, in the order they're eaten. */
export const MEAL_SLOTS = ['breakfast', 'lunch', 'dinner'] as const

export type MealSlot = (typeof MEAL_SLOTS)[number]

/**
 * How the planner can narrow the recipes it picks from by what's in the
 * pantry, loosest to strictest: any recipe; those using something at home;
 * those missing a few things at most; and those with everything at home.
 */
export const PANTRY_FILTERS = [
  'any',
  'some-at-home',
  'few-missing',
  'all-at-home',
] as const

/**
 * How many pages, photos and receipts AI may read for one person in a day,
 * to keep its cost down.
 */
export const AI_READS_PER_DAY = 20

/**
 * How many pages, photos and receipts AI may read for everyone together in
 * a day. At that, AI reading pauses for everyone, so a flood of new
 * accounts can't run up a big bill.
 */
export const AI_READS_SITE_PER_DAY = 1000

/** Swap ideas from AI: what's sent, what's kept, and how many a day. */
export const SWAP_IDEA_LIMITS = {
  /** Lines sent, from the top. */
  lines: 60,
  /** Each line as sent, amount and name, in characters. */
  lineLength: 150,
  /** An idea's name, in characters and words. */
  nameLength: 60,
  nameWords: 5,
  /** Ideas for one ingredient, and for the whole recipe. */
  perLine: 4,
  perRecipe: 5,
  /** New asks a day, for one person and for everyone. Kept answers don't count. */
  perDay: 30,
  sitePerDay: 2000,
} as const

/** What swap ideas can be asked for: healthier swaps, or other options. */
export const SWAP_GOALS = ['healthier', 'other'] as const

/** What can make a swap idea healthier, as the app names it. */
export const SWAP_REASONS = [
  'less-saturated-fat',
  'less-added-sugar',
  'less-salt',
  'more-fiber',
  'more-vegetables',
  'whole-grain',
] as const

/** How much of a swap idea to use, against what the line asks for. */
export const SWAP_HOWS = [
  'same-amount',
  'a-little-less',
  'a-little-more',
] as const

/**
 * How many photos people can add to recipes, and how big they can be.
 * Vercel Blob's free plan turns off for 30 days once its monthly allowances
 * run out, so uploads pause for everyone well before they would.
 */
export const RECIPE_PHOTO_LIMITS = {
  /** The biggest photo the server takes, in bytes. Browsers shrink them first. */
  bytes: 1_000_000,
  /** The longest side photos are kept to, in pixels, by browsers and the server. */
  side: 1600,
  /** Uploads for one person in a day. */
  perDay: 20,
  /** Photos one person keeps, on recipes or waiting for one to be saved. */
  kept: 300,
  /** Uploads for everyone in 30 days, under Blob's 2,000 operations a month. */
  perMonth: 1500,
  /** Bytes kept for everyone, under Blob's 1 GB. */
  keptBytes: 800_000_000,
} as const

/** How many things people can add to their shopping list themselves. */
export const SHOPPING_ITEM_LIMITS = {
  /** Things added at once, as when several are typed or said together. */
  perAdd: 20,
  /** Things added and kept on one list. */
  kept: 100,
  /** The longest one can be, in characters. */
  length: 80,
} as const

/** How many things a pantry can keep, by name. */
export const PANTRY_LIMITS = {
  /** Things kept in one pantry. */
  kept: 300,
  /** Things added at once, which fits most receipts. */
  perAdd: 50,
  /** The longest one can be, in characters, as on the shopping list. */
  length: 80,
  /**
   * Swaps kept for recipes by one kitchen: a household, or a person in
   * none. Each is one ingredient's, and as long as a thing's name.
   */
  swaps: 300,
} as const

/** The days a date the app takes can fall on, such as a pantry item's. */
export const DAY_RANGE = { first: '2000-01-01', last: '2099-12-31' } as const

/** How big a household can be, and how its invitations work. */
export const HOUSEHOLD_LIMITS = {
  /** People in a household, counting invitations waiting for an answer. */
  members: 5,
  /** The longest a household's name can be, in characters. */
  nameLength: 50,
  /** How long an invitation waits for an answer, in days. */
  inviteDays: 14,
  /** Invitations one household can send in a day, so it can't pester people. */
  invitesPerDay: 20,
  /** Devices one person can get notifications on. */
  pushDevices: 10,
} as const

/** How a household's members are told when someone plans meals for it. */
export const PLAN_NOTICE_LIMITS = {
  /** Notices each person keeps. Past this, the oldest go. */
  kept: 30,
  /** How long a notice is kept after dishes were last added to it, in days. */
  keptDays: 14,
  /**
   * How soon after the last dishes the same person's next ones are added to
   * a notice not yet seen, in minutes, so a main and its side make one.
   */
  mergeMinutes: 60,
  /** Dishes one notice holds. Past this, the rest aren't added to it. */
  dishes: 100,
} as const

/** How links to share a copy of a recipe work, and how many can be made. */
export const SHARE_LIMITS = {
  /** How long a link works, in days. */
  days: 30,
  /** Links one person can make in a day, however many they stop. */
  perDay: 20,
} as const

/** How many drafts each person keeps. Past this, the oldest go. */
export const MAX_DRAFTS = 50

/**
 * How much of a page a browser may send to be imported: the parts of its
 * markup the importer reads, and its text for AI.
 */
export const PAGE_LIMITS = { html: 1_000_000, text: 100_000 } as const

/**
 * How many photos of a recipe or a receipt can be read at once, and how big
 * they can be in bytes. Browsers shrink them first, and all of them together
 * stay under the 4.5 MB a request to Vercel can carry, once in base64.
 */
export const PHOTO_LIMITS = {
  count: 4,
  bytes: 1_500_000,
  total: 3_000_000,
} as const

/**
 * Where Feast Planner lives, for the links it shares and the sites it reads.
 * It's written out, not taken from VERCEL_PROJECT_PRODUCTION_URL: Vercel sets
 * that to the project's shortest production domain, the bare
 * feastplanner.app, which only redirects here.
 */
export const SITE_URL = 'https://www.feastplanner.app'

/**
 * The link that opens a recipe someone's AI assistant sent: SITE_URL, the
 * path, then `#r=` and the recipe, zipped. The part after `#` never reaches
 * the server.
 */
export const ASSISTANT_LINK = {
  path: '/from-assistant',
  /** The name of the recipe in the link's hash: `#r=…`. */
  key: 'r',
  /** The version of what the link holds. */
  version: 1,
  /** The longest link Claude's card takes; past it, the recipe is pasted. */
  cardMax: 8000,
  /** The longest link an assistant is asked to copy into its reply. */
  textMax: 3500,
  /** The most a link's recipe may unzip to, in bytes. */
  maxUnzippedBytes: 65_536,
} as const

/** Who to write to about privacy, and to have an account deleted. */
export const PRIVACY_CONTACT = 'lamberson.david.ray@gmail.com'

/** The logo, for links shared without a photo of their own. */
export const SHARE_LOGO = {
  url: '/logo.png',
  width: 1024,
  height: 1024,
  alt: 'Feast Planner',
}
