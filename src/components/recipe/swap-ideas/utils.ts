import {
  ASKING,
  HOW_WORDS,
  NONE_FOR_LINE,
  NONE_FOR_RECIPE,
  REASON_WORDS,
} from './constants'
import { namesPhrase } from '@/utils/pantry-messages'
import type { ShownIdeas, SwapGoal } from './types'
import type { SwapIdea } from '@/schemas/types'

/**
 * What an idea's second line says, in the app's words: what makes it
 * healthier and how much to use, as "Less saturated fat · Use the same
 * amount.", either one alone, or nothing with neither.
 */
export function ideaDetail({ reason, how }: SwapIdea) {
  const said = [reason && REASON_WORDS[reason], how && HOW_WORDS[how]]
  return said.filter(Boolean).join(' · ')
}

/**
 * An idea as its list names it: with the line it's for, mid-sentence, as
 * "Ground turkey for ground beef", or alone without one.
 */
export const ideaName = ({ use }: SwapIdea, lineName?: string) =>
  lineName ? `${use} for ${namesPhrase([lineName])}` : use

/** What an idea is told apart by in a list: its line and its name. */
export const ideaKey = ({ line, use }: SwapIdea) => `${line}:${use}`

/** What an answer is kept by for the visit: its goal, and its line or none. */
export const askKey = (goal: SwapGoal, line?: number) =>
  `${goal}:${line ?? 'whole'}`

/** How many ideas there are, as "3 swap ideas" or "1 swap idea". */
export const ideasCount = (count: number) =>
  count === 1 ? '1 swap idea' : `${count} swap ideas`

/**
 * What's said of asking as it goes: that it's asking, how many ideas the
 * answer shown has, or that it has none, for the recipe or the one line
 * asked about. Nothing before anything's asked.
 */
export function ideasSaid(asking: boolean, shown?: ShownIdeas) {
  if (asking) return ASKING
  if (!shown) return ''
  if (shown.ideas.length > 0) return ideasCount(shown.ideas.length)
  return shown.line === undefined ? NONE_FOR_RECIPE : NONE_FOR_LINE
}
