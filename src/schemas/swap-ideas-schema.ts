import { z } from 'zod'
import { SWAP_GOALS, SWAP_IDEA_LIMITS } from '@/constants'
import type { SwapIdeasAsk } from './types'

/**
 * What swap ideas are asked for: a goal, and one of the lines sent, counted
 * from 0, or none for the whole recipe. The app's own input, so a whole
 * number is checked here, unlike in what AI is asked to give.
 */
export const swapIdeasAskSchema = z.object({
  goal: z.enum(SWAP_GOALS),
  line: z
    .number()
    .int()
    .min(0)
    .max(SWAP_IDEA_LIMITS.lines - 1)
    .optional(),
}) satisfies z.ZodType<SwapIdeasAsk>
