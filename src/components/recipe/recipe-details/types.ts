import type { PickedPhoto } from '../utils/types'
import type { RecipeDetail } from '@/schemas/types'
import type { RecipeMethods } from '@/utils/types'
import type { ReactNode, Ref } from 'react'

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

export type StepListProps = {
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

export type StepsProps = { recipe: RecipeDetail; choice?: RecipeMethodChoice }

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
  /** Only the recipe's author can add a photo. */
  isAuthor: boolean
}

export type RecipeHeaderProps = {
  recipe: RecipeDetail
  isAuthor: boolean
}

export type RecipeDetailsProps = {
  recipe: RecipeDetail
  isAuthor: boolean
  /** Whether someone's signed in, so has recipes of their own to go back to. */
  signedIn: boolean
}
