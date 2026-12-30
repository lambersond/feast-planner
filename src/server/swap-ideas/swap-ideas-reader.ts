import 'server-only'
import { generateText, Output } from 'ai'
import { z } from 'zod'
import { MAX_OUTPUT_TOKENS, TIMEOUT_MS } from './constants'
import { instructionsOf, promptOf } from './ideas'
import { SWAP_HOWS, SWAP_REASONS } from '@/constants'
import type { RawIdeas, SentRecipe } from './types'
import type { SwapIdeasAsk } from '@/schemas/types'

/**
 * AI's answer: fixed choices, but for each swap's name. No minimum, maximum
 * or length limits, which Anthropic's structured outputs turn down, as for
 * recipes, so the line is only a number, rounded after. Kept answers are
 * read with it too.
 */
export const swapIdeasSchema = z.object({
  ideas: z.array(
    z.object({
      line: z.number().describe('The number of the line it stands in for'),
      use: z
        .string()
        .describe(
          'What to use instead, as a recipe names it, such as "Ground turkey"',
        ),
      reason: z
        .enum([...SWAP_REASONS, 'none'])
        .describe(
          'For healthier swaps, what makes it healthier; otherwise "none"',
        ),
      how: z
        .enum([...SWAP_HOWS, 'none'])
        .describe('How much to use, compared with what the line asks for'),
    }),
  ),
}) satisfies z.ZodType<RawIdeas>

const OUTPUT = Output.object({
  schema: swapIdeasSchema,
  name: 'swapIdeas',
  description: 'Ingredient swaps for the recipe',
})

/**
 * Asks the given AI Gateway model for swap ideas for a recipe as it's
 * sent: for one of its lines or the whole recipe, healthier or other
 * options. Throws when the model can't be reached or gives no answer that
 * fits. Recipes can be private, so they go only to AI companies that don't
 * train on them.
 */
export async function askForSwapIdeas(
  sent: SentRecipe,
  ask: SwapIdeasAsk,
  model: string,
): Promise<RawIdeas> {
  const { output } = await generateText({
    model,
    instructions: instructionsOf(ask),
    prompt: promptOf(sent),
    output: OUTPUT,
    timeout: TIMEOUT_MS,
    maxRetries: 1,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    // Naming a few swaps needs no thought, and thinking is paid for
    reasoning: 'none',
    // A private recipe is someone's own, so AI Gateway sends it only to AI
    // companies that have agreed with Vercel not to train on it. With none
    // for the model, the ask fails.
    providerOptions: { gateway: { disallowPromptTraining: true } },
  })

  return output
}
