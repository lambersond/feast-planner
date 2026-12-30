import { z } from 'zod'
import { RECIPE_LIMITS, SWAP_GOALS, SWAP_IDEA_LIMITS } from '@/constants'
import type { SwapIdeasRequest } from './types'

/**
 * What swap ideas are asked for: a goal, and one of the lines sent, counted
 * from 0, or none for the whole recipe, with the names of the lines it's
 * about as the page has them, that line's or the first ones'. The app's own
 * input, so a whole number is checked here, unlike in what AI is asked to
 * give.
 */
export const swapIdeasRequestSchema = z
  .object({
    goal: z.enum(SWAP_GOALS),
    line: z
      .number()
      .int()
      .min(0)
      .max(SWAP_IDEA_LIMITS.lines - 1)
      .optional(),
    names: z
      .array(z.string().max(RECIPE_LIMITS.ingredientName))
      .max(SWAP_IDEA_LIMITS.lines),
  })
  // One line's ask is about its name alone
  .refine(
    ({ line, names }) => line === undefined || names.length === 1,
  ) satisfies z.ZodType<SwapIdeasRequest>
