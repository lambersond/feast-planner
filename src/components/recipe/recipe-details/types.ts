import type { PickedPhoto } from '../utils/types'
import type {
  RecipeDetail,
  SharedRecipe,
  SwapIdea,
  YourSwapsView,
} from '@/schemas/types'
import type { RecipeMethods } from '@/utils/types'
import type { ReactNode, Ref, RefCallback } from 'react'

export type Step = RecipeDetail['steps'][number]

export type SectionGroup<T> = { section?: string; items: T[] }

/** Why the screen stopped being kept on, without being turned off. */
export type WakeLockEnd =
  // The browser wouldn't keep it on, as under battery saver
  | 'refused'
  // It stopped keeping it on, and wouldn't again
  | 'lost'
  // No one touched the page for too long
  | 'idle'

/**
 * The heading level of a recipe's parts, its Ingredients and Steps: one under
 * its title's, so 2 on its own page and 3 as a dish on a meal's page.
 */
export type PartLevel = 2 | 3

/** What shows in one of a recipe's parts, for the headings in it. */
export type InPart = {
  /**
   * The heading level of the part, 2 unless it's under a dish's title on a
   * meal's page; the headings of its sections are one under it.
   */
  level?: PartLevel
}

export type StepListProps = InPart & {
  steps: Step[]
  /** The number of the first, when steps come before these. */
  first?: number
  /**
   * The section the steps open in that's already named, as a method's is
   * by the method chosen, so it isn't named again over them.
   */
  named?: string
}

export type MethodChoiceProps = {
  names: string[]
  chosen: string
  onChoose: (name: string) => void
}

export type MethodStepsProps = {
  recipeId: number
  methods: RecipeMethods<Step>
  /** The method shown until another's chosen on this device. */
  defaultMethod: string
}

export type ShownStepCountProps = {
  recipeId: number
  /** How many steps show with each method, by its name. */
  counts: { name: string; count: number }[]
  defaultMethod: string
}

/** A recipe's ways to cook it, when it gives more than one. */
export type RecipeMethodChoice = {
  methods: RecipeMethods<Step>
  /** The one the recipe's title names, or else its first. */
  defaultMethod: string
}

/**
 * A recipe's steps, with its ways to cook it when it gives more than one,
 * for the person to choose between.
 */
export type StepsProps = InPart & {
  steps: Step[]
  methods?: MethodStepsProps
}

/** What a recipe's page lists of it: its ingredients. */
export type IngredientsRecipe = Pick<RecipeDetail, 'ingredients'>

/** Each line's swaps that someone's kitchen keeps, by its place. */
export type LinesSwaps = YourSwapsView['byLine']

export type IngredientsProps = InPart & {
  recipe: IngredientsRecipe
  /** The swaps the person's kitchen keeps, shown under their lines. */
  yours?: LinesSwaps
  /** Last in its part, such as a way to change those swaps. */
  children?: ReactNode
}

export type YourSwapsProps = {
  recipeId: number
  view: YourSwapsView
  /** Whether the person can edit the recipe, so offer swaps on it too. */
  editable: boolean
  /** The level of the Ingredients heading it's under. */
  level: PartLevel
}

/**
 * One of a recipe's first lines, as swap ideas are asked about it: as the
 * page shows it, amount and name, and its name alone.
 */
export type IdeaLine = { label: string; name: string }

export type SwapIdeasPanelProps = {
  recipeId: number
  /** The recipe's first lines, those AI is sent. */
  lines: IdeaLine[]
  /** How many lines the recipe has, to say when only the first are sent. */
  lineCount: number
  /** The swaps the person's kitchen keeps for it, when it needs something. */
  yourSwaps: YourSwapsView
  /** The level of the Ingredients heading it's under. */
  level: PartLevel
}

/**
 * What a swap idea can be to the person's kitchen: one to keep for its
 * line's need, with nothing kept for it, or in place of the swap kept, the
 * swap kept already, a lighter version of the line's own food, which the
 * pantry counts as it already, or none, on a line without one need.
 */
export type KeepState = 'keep' | 'instead' | 'kept' | 'counts' | 'none'

/** Why the idea told apart by `key` wasn't kept. */
export type KeepFailure = { key: string; message: string }

/** Keeping swap ideas as the person's swaps, one at a time. */
export type IdeaKeeper = {
  /**
   * Each thing the recipe needs, with the swap kept, including one just
   * kept that the page's data doesn't have yet.
   */
  needs: YourSwapsView['needs']
  /** The idea being kept, by its key, while it is. */
  keeping?: string
  failure?: KeepFailure
  offline: boolean
  /** Where focus goes for an idea once Keep is done: its Keep, or that it's kept. */
  actionRef: (key: string) => RefCallback<HTMLElement>
  keep: (idea: SwapIdea) => Promise<void>
  /** Takes away why the last Keep failed, as when another answer's shown. */
  clearFailure: VoidFunction
}

export type KeepIdeaProps = {
  idea: SwapIdea
  state: KeepState
  /** The name of the line it's for. */
  lineName?: string
  keeper: IdeaKeeper
}

/** What's typed in each Your swaps box, by its need's match. */
export type SwapValues = Record<string, string>

/** What a save said is wrong with one Your swaps box. */
export type BoxProblem = { match: string; message: string }

export type SwapBoxProps = {
  id: string
  /** The need it's for, as the shopping list names it. */
  label: string
  /** The panel's hint, which says what to write in every box. */
  hintId: string
  value: string
  /** What's wrong with what's in it, as the save said. */
  problem?: string
  disabled: boolean
  boxRef: Ref<HTMLInputElement>
  onChange: (value: string) => void
}

/** The facts a recipe's page gives, such as its times and servings. */
export type FactsRecipe = Pick<
  RecipeDetail,
  'prepTime' | 'cookTime' | 'totalTime' | 'servings' | 'calories'
>

/**
 * What the top of a recipe's page shows of it, whichever recipe it is: one
 * saved, or the one a share link gives.
 */
export type HeaderRecipe = FactsRecipe &
  Pick<
    RecipeDetail,
    | 'title'
    | 'addedBy'
    | 'sharedBy'
    | 'sourceUrl'
    | 'sourceName'
    | 'description'
    | 'tags'
  >

export type CookingModeProps = {
  /** Signed in, there's the tab bar on phones and Save from anywhere. */
  signedIn: boolean
}

export type Tab = 'ingredients' | 'steps'

export type RecipeTabsProps = {
  ingredients: ReactNode
  steps: ReactNode
  ingredientCount: number
  /**
   * How many steps there are, or what says how many show, when that depends
   * on a choice made in the browser, as a recipe's way to cook it is.
   */
  stepCount: ReactNode
}

/** How far adding a photo has got. */
export type Adding =
  | { step: 'preparing' }
  | { step: 'saving'; photo: PickedPhoto }
  | { step: 'saved'; photo: PickedPhoto }
  | { step: 'failed'; photo?: PickedPhoto; message: string }

export type NotAddedProps = {
  message: string
  retryRef: Ref<HTMLButtonElement>
  onRetry: VoidFunction
  onChooseAnother: VoidFunction
}

export type AddPromptProps = {
  /** While a photo picked is got ready to send. */
  preparing: boolean
  /** Why the last photo picked couldn't be opened. */
  problem?: string
  chooseRef: Ref<HTMLButtonElement>
  onTake: VoidFunction
  onChoose: VoidFunction
}

export type AuthorsPhotoProps = {
  recipeId: number
  imageUrl: string
}

export type RecipePhotoProps = {
  recipeId: number
  /** The photo the recipe shows, or nothing. */
  imageUrl: string
  /** Whoever can edit the recipe can add a photo: its author's household. */
  canEdit: boolean
}

/**
 * The heading level of a recipe's title: 1 as its own page's heading, or 2
 * under a page's own, as a dish on a meal's page.
 */
export type TitleLevel = 1 | 2

export type RecipeHeaderProps = {
  recipe: HeaderRecipe
  /** The photo, or what to show in its place, such as a way to add one. */
  photo: ReactNode
  /** Its title's heading level; 1 unless it's under a page's own heading. */
  titleLevel?: TitleLevel
  /** What can be done with it, under its details. */
  children: ReactNode
}

export type SharedRecipeDetailsProps = {
  recipe: SharedRecipe
  /** What the person can do with it, such as add a copy. */
  children: ReactNode
}

export type RecipeDetailsProps = {
  recipe: RecipeDetail
  isAuthor: boolean
  /** Whether someone's signed in, so has recipes of their own to go back to. */
  signedIn: boolean
  /**
   * The swaps their kitchen keeps for it, when it needs something or they
   * keep some for it.
   */
  yourSwaps?: YourSwapsView
}

export type RecipeArticleProps = {
  recipe: RecipeDetail
  isAuthor: boolean
  /**
   * The swaps their kitchen keeps for it, when it needs something or they
   * keep some for it.
   */
  yourSwaps?: YourSwapsView
  /** Its title's heading level; 1 unless it's under a page's own heading. */
  titleLevel?: TitleLevel
  /** Above it, such as a link back to where it was opened from. */
  above?: ReactNode
  /**
   * What else can be done with it where it's shown, first of its actions,
   * such as making it a meal's main dish.
   */
  action?: ReactNode
  /** After its steps, such as a way on to the next of a meal's dishes. */
  after?: ReactNode
}

export type PreloadedPhotosProps = {
  /** The photos' addresses, each a recipe's that has one. */
  srcs: readonly string[]
}

export type PrintableRecipeProps = {
  recipe: RecipeDetail
  /** The swaps the person's kitchen keeps, printed under their lines. */
  yours?: LinesSwaps
  /** The page it's on, which its printout prints in place of. */
  children: ReactNode
}

export type RecipePrintProps = {
  recipe: RecipeDetail
  /** The swaps the person's kitchen keeps, printed under their lines. */
  yours?: LinesSwaps
  /** Its ways to cook it, when it gives more than one, to print one of. */
  methods?: MethodStepsProps
}

export type PrintProviderProps = {
  /** Its ways to cook it, when it gives more than one, to ask which to print. */
  methods?: MethodStepsProps
  /** The page, and what prints in its place. */
  children: ReactNode
}

export type PrintMethodDialogProps = MethodStepsProps & {
  onPrint: (method: string) => void
  onClose: VoidFunction
}
