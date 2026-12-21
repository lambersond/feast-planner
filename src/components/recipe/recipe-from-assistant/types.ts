import type { ImportedRecipe } from '../recipe-import'
import type { RecipeInput } from '@/schemas/recipe-schema'
import type { ReactNode } from 'react'

/** Why a link from an assistant shows no recipe. */
export type LinkProblem =
  /** No link was opened, and none was kept from before signing in. */
  | 'none'
  /** The browser can't unzip what the link holds. */
  | 'unsupported'
  /** The link was cut short or changed, or holds no recipe to review. */
  | 'damaged'

/** How reading the link from an assistant is going. */
export type LinkState =
  | { status: 'reading' }
  | { status: LinkProblem }
  | {
      status: 'ready'
      /** What the link held after `#r=`, to open its review once. */
      data: string
      imported: ImportedRecipe
      /** Whether the tab kept it, so it lasts through signing in. */
      kept: boolean
    }

/** What the link held after `#r=`, and whether the tab kept it. */
export type TakenLink = { data?: string; kept: boolean }

export type LinkMessageProps = { problem: LinkProblem }

/** What a link message says. */
export type LinkMessageWords = {
  title: string
  text: string
  /** Whether the text is an error, shown in an alert. */
  error?: boolean
}

export type AssistantRecipeCardProps = {
  recipe: RecipeInput
  /** What can be done with it, such as opening its review. */
  children?: ReactNode
}
