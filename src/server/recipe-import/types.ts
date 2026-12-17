import type { RecipeInput } from '@/schemas/recipe-schema'

export type ExtractedStep = {
  text: string
  section?: string
}

export type ExtractedIngredient = {
  text: string
  section?: string
}

/** Recipe data read from a page, before it is shaped into a recipe draft. */
export type ExtractedRecipe = {
  title: string
  description: string
  imageUrl: string
  sourceName: string
  canonicalUrl: string
  /** Minutes and servings are undefined when the page doesn't say. */
  prepTime?: number
  cookTime?: number
  totalTime?: number
  servings?: number
  /** Calories per serving, when the page gives them. */
  calories?: number
  tags: string[]
  ingredients: ExtractedIngredient[]
  steps: ExtractedStep[]
}

/** Which kind of markup the recipe details came from. */
export type RecipeSource = 'json-ld' | 'microdata' | 'none'

/** The ingredients and steps read from a page's text. */
export type TextRecipe = {
  ingredients: ExtractedIngredient[]
  steps: ExtractedStep[]
  /**
   * The dish's name, when a line above the ingredients is part of the
   * page's headline, as "Spiced Pumpkin Snickerdoodles" is of "Fall Hasn't
   * Started Until You've Made These Spiced Pumpkin Snickerdoodles".
   */
  title?: string
}

/** A photo of a recipe, as JPEG, PNG or WebP data in base64. */
export type RecipePhoto = {
  type: 'image/jpeg' | 'image/png' | 'image/webp'
  data: string
}

/** What AI read from a page, in the shape the importer's markup reader uses. */
export type AiRecipe = Pick<
  ExtractedRecipe,
  | 'title'
  | 'description'
  | 'prepTime'
  | 'cookTime'
  | 'totalTime'
  | 'servings'
  | 'calories'
  | 'tags'
  | 'ingredients'
  | 'steps'
>

export type PageFetchErrorCode =
  | 'INVALID_URL'
  | 'BLOCKED_ADDRESS'
  | 'TIMEOUT'
  | 'HTTP_ERROR'
  /** The site turned the import away, as some do with apps and crawlers. */
  | 'REFUSED'
  | 'NOT_HTML'
  | 'TOO_LARGE'
  | 'TOO_MANY_REDIRECTS'
  | 'FETCH_FAILED'
  /** A Feast Planner share link, whose page adds its recipe instead. */
  | 'SHARE_LINK'
  /** A link to a chat with an AI assistant, whose answer is pasted instead. */
  | 'CHAT_LINK'

export type FetchedPage = { html: string; url: URL }

export type FetchPage = (url: string) => Promise<FetchedPage>

/** How the recipe was read from its page. */
export type ReadMethod = 'markup' | 'ai'

export type CachedImport = {
  id: number
  /** Every link known to lead to the page. */
  urls: string[]
  recipe: RecipeInput
  method: ReadMethod
  /**
   * Whether it can be reused as it is: the server read the page, or the
   * person importing it sent it from their browser. Otherwise someone
   * else's browser sent it, and it could say anything, so it's reused only
   * when the person's own page shows the same recipe.
   */
  trusted: boolean
}

/** A recipe read from a page, to keep for whoever imports the page next. */
export type ImportEntry = {
  /** Every link known to lead to the page. */
  urls: string[]
  recipe: RecipeInput
  method: ReadMethod
}

/** Why AI read no recipe, as from a photo. */
export type ReadErrorCode =
  'NOT_A_RECIPE' | 'AI_UNAVAILABLE' | 'AI_LIMIT' | 'AI_FAILED'

/**
 * What stopped AI reading a page: the day's limit, AI Gateway turning the
 * model away, or anything else, such as taking too long.
 */
export type AiProblemCode = Exclude<ReadErrorCode, 'NOT_A_RECIPE'>

export type ImportResult =
  | {
      ok: true
      recipe: RecipeInput
      warnings: string[]
      /** False when nothing found the recipe, only a title and image. */
      found: boolean
      /**
       * Why AI didn't read the recipe, when that's why it wasn't found: AI
       * was asked, something stopped it, and the page's text had no recipe
       * either. Its message is the one in `warnings`.
       */
      aiProblem?: { error: AiProblemCode; message: string }
    }
  | {
      ok: false
      error: PageFetchErrorCode | ReadErrorCode
      message: string
      /**
       * Whether the person's browser may still get the page the server
       * couldn't, as when the site was slow or turned it away, so it can be
       * saved from there. Only for a page that couldn't be fetched.
       */
      browserMayReach?: boolean
    }

/** Recipes read from pages before, for anyone who imports them again. */
export type ImportCache = {
  lookup: (urls: string[]) => Promise<CachedImport | undefined>
  /** Adds links that also lead to a page already kept. */
  addUrls: (found: CachedImport, urls: string[]) => Promise<void>
  save: (entry: ImportEntry) => Promise<void>
}

/** What came of asking AI to read a page. */
export type AiRead =
  | { recipe: AiRecipe }
  /** AI read the page and found no recipe on it. */
  | { warning?: undefined; reason?: undefined }
  /** Something stopped AI reading it: what to tell the person, and which. */
  | { warning: string; reason: AiProblemCode }

/** Reads the recipe on a page from its text with AI. */
export type ReadWithAi = (text: string, pageUrl: URL) => Promise<AiRead>

export type ImportOptions = {
  fetchPage?: FetchPage
  cache?: ImportCache
  /**
   * The page's text, for AI and for reading the recipe from it when the
   * markup doesn't have it all: by default, read from its HTML, but a
   * browser can send the text it shows.
   */
  readText?: (html: string) => string
  /** Reads the recipe with AI when the page's markup doesn't have it all. */
  readWithAi?: ReadWithAi
}

/** A recipe page as someone's browser loaded it. */
export type BrowserPage = {
  url: string
  /** The parts of the page the importer reads: its metadata and markup. */
  html: string
  /** The page's text as the browser showed it, to read the recipe from. */
  text?: string
}
