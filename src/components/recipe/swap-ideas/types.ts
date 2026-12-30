import type { SwapIdea, SwapIdeas, SwapIdeasAsk } from '@/schemas/types'
import type { ReactNode, RefCallback } from 'react'

/** What swap ideas are asked for: healthier swaps, or other options. */
export type SwapGoal = SwapIdeasAsk['goal']

/** An answer as it's shown: what was asked, and the ideas AI gave. */
export type ShownIdeas = SwapIdeasAsk & SwapIdeas

/** An answer kept for a visit, or the ask that's still waiting for it. */
export type KeptAnswer = ShownIdeas | Promise<SwapIdeasState>

/** Answers kept for a visit, by what was asked, as `askKey` gives it. */
export type SwapAnswers = Map<string, KeptAnswer>

/** How far asking for swap ideas has got. */
export type SwapIdeasState =
  | { status: 'ready' }
  | { status: 'asking'; goal: SwapGoal }
  | { status: 'shown'; shown: ShownIdeas }
  | { status: 'failed'; message: string }

/** Asking for a recipe's swap ideas, and what's shown of them. */
export type SwapIdeasApi = {
  /** What's being asked for, while it is. */
  asking?: SwapGoal
  /** The answer shown, if any. */
  shown?: ShownIdeas
  /** Why the last ask got no answer. */
  error?: string
  offline: boolean
  /**
   * Asks for one line's ideas, counted from 0, or without one the recipe's,
   * with the names of the lines that's about, as the page has them.
   */
  ask: (goal: SwapGoal, names: string[], line?: number) => Promise<void>
  /** Takes away what's shown, as when what's asked about changes. */
  clear: VoidFunction
  /** Each goal's button, to put focus back on once its ask is answered. */
  goalRef: (goal: SwapGoal) => RefCallback<HTMLButtonElement>
}

export type SwapGoalButtonsProps = Pick<
  SwapIdeasApi,
  'asking' | 'offline' | 'goalRef'
> & {
  /** The goal whose answer is shown. */
  pressed?: SwapGoal
  /** Whether they wait for something else to finish, as a Keep saving. */
  waiting?: boolean
  onAsk: (goal: SwapGoal) => void
}

export type SwapIdeaProps = {
  idea: SwapIdea
  /** The name of the line it's for, when it's named with the idea. */
  lineName?: string
  /** What can be done with it, such as keep it. */
  children?: ReactNode
}
