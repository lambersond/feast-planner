import { z } from 'zod'
import { ASSISTANT_LINK, RECIPE_LIMITS as LIMITS } from '@/constants'

// A recipe someone's AI assistant sends to Feast Planner's recipe checker,
// and that the link to Feast Planner carries. Every field is optional here:
// a recipe still missing parts reaches the check, which says what to ask
// for, where a required field would push the assistant to make one up. The
// messages go back to the assistant after the field's path, so they don't
// name the field. Unknown keys, such as a picture or a source link, are
// dropped

const count = (limit: number) => limit.toLocaleString('en-US')

const section = z
  .string()
  .max(
    LIMITS.section,
    `Keep a section name under ${count(LIMITS.section)} characters.`,
  )
  .optional()
  .describe('Only for a recipe in parts, like "For the sauce".')

const MINUTES = 'Give minutes as a whole number, like 20.'
const minutes = z
  .number({ error: MINUTES })
  .int()
  .min(0)
  .max(LIMITS.minutes)
  .optional()

const ingredientsType =
  'Give ingredients as a list like [{"amount": "2 cups", "name": "flour"}], one per ingredient.'

const ingredient = z.object(
  {
    amount: z
      .string()
      .max(
        LIMITS.quantity,
        `An amount is over ${count(LIMITS.quantity)} characters. Put notes in the ingredient's name.`,
      )
      .optional()
      .describe(
        'With its unit, as the user said: "1 1/2 cups", "2 cloves", "to taste". Leave out until they say.',
      ),
    name: z
      .string({ error: "Give each ingredient's name as text." })
      .max(LIMITS.ingredientName)
      .optional()
      .describe('With its preparation: "onion, diced".'),
    section,
  },
  { error: ingredientsType },
)

const stepsType =
  'Give steps as a list like [{"text": "Heat the oven to 350°F."}], in order.'

const step = z.object(
  {
    text: z
      .string()
      .max(
        LIMITS.step,
        `A step is over ${count(LIMITS.step)} characters. Split it into steps of one action each.`,
      )
      .optional()
      .describe('One action, with its times and temperatures.'),
    section,
  },
  { error: stepsType },
)

const LABELS = 'Give labels as a list of short words, like ["dinner"].'

export const assistantRecipeSchema = z.object({
  title: z
    .string()
    .max(
      LIMITS.title,
      `Keep the title under ${count(LIMITS.title)} characters.`,
    )
    .optional(),
  servings: z
    .number({
      error:
        'Give servings as a whole number, like 4. Ask the user how many people it serves.',
    })
    .int()
    .min(0)
    .max(LIMITS.servings)
    .optional()
    .describe('How many people it serves. Leave out until the user says.'),
  description: z
    .string()
    .max(
      LIMITS.description,
      `Keep the description under ${count(LIMITS.description)} characters.`,
    )
    .optional(),
  prepMinutes: minutes,
  cookMinutes: minutes,
  totalMinutes: minutes,
  // One fewer than a recipe can have, leaving room for "ai drafted"
  labels: z
    .array(z.string({ error: LABELS }).max(LIMITS.tag), { error: LABELS })
    .max(LIMITS.tags - 1)
    .optional()
    .describe('The meal, like "dinner", and labels the user asks for.'),
  ingredients: z
    .array(ingredient, { error: ingredientsType })
    .max(
      LIMITS.ingredients,
      `More than ${count(LIMITS.ingredients)} ingredients. Ask the user whether this is several recipes, and send them one at a time.`,
    )
    .optional(),
  steps: z
    .array(step, { error: stepsType })
    .max(
      LIMITS.steps,
      `More than ${count(LIMITS.steps)} steps. Ask the user whether this is several recipes, and send them one at a time.`,
    )
    .optional(),
})

/** What a link from an assistant holds: the recipe, and its version. */
export const assistantRecipeLinkSchema = z.object({
  v: z.literal(ASSISTANT_LINK.version),
  recipe: assistantRecipeSchema,
})

/** A recipe from someone's AI assistant, any part of which may be missing. */
export type AssistantRecipe = z.output<typeof assistantRecipeSchema>
