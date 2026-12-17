import { WARNING_ORDER } from './constants'
import { RECIPE_LIMITS } from '@/constants'
import { hasAmount } from '@/utils/ingredient-amount'
import type {
  PasteCheck,
  PasteFacts,
  PasteProblemCode,
  PasteWarning,
} from './types'
import type { RecipeInput } from '@/schemas/recipe-schema'

type Counts = { ingredients: number; steps: number }

// A step that uses the oven: "Bake", "Roast", "the oven", though not
// "baking powder", "a roasting pan" or "a Dutch oven"
const USES_OVEN = [
  /\b(?:bake|roast)\b/i,
  /\bbaking\b(?!\s+(?:powder|soda|dish|sheet|pan|tray|tin|paper|parchment|mat|stone|steel))/i,
  /\broasting\b(?!\s+(?:pan|tin|tray|rack))/i,
  /(?<!dutch |toaster |microwave )\boven\b/i,
]
// A temperature: "350°F", "180 C", "350 degrees", "gas mark 4"
const TEMPERATURE = [
  /\b\d{2,3}\s*[°º˚]/,
  /\b\d{2,3}\s*degrees?\b/i,
  /\b\d{2,3}\s*[FC]\b/,
  /\bgas mark\s*\d/i,
]

const matchesAny = (patterns: RegExp[], text: string) =>
  patterns.some(pattern => pattern.test(text))

/**
 * The worst thing that keeps a paste from being a recipe to review, in the
 * order they're told: a link to a chat, an assistant still asking, with
 * no steps written yet, the
 * prompt on its own, a line too long to read, and then what the recipe
 * lacks or has too much of (§4.2). Too much text is turned away before
 * it's read.
 */
function problemOf(
  { ingredients, steps }: Counts,
  facts: PasteFacts,
): PasteProblemCode | undefined {
  const nothing = ingredients === 0 && steps === 0
  if (nothing && facts.chatLink) return 'chat-link'
  // A recap of the ingredients, then questions, is no recipe yet
  if (steps === 0 && facts.asking && (nothing || !facts.usedFormat)) {
    return 'still-asking'
  }
  if (nothing && facts.promptRemoved && facts.onlyChat) return 'pasted-prompt'
  if (facts.longLine) return 'line-too-long'
  if (nothing) return 'no-recipe'
  if (ingredients === 0) return 'no-ingredients'
  if (steps === 0) return 'no-steps'
  if (ingredients > RECIPE_LIMITS.ingredients) return 'too-many-ingredients'
  if (steps > RECIPE_LIMITS.steps) return 'too-many-steps'
}

/** Whether steps use the oven without saying how hot. */
export function lacksOvenTemperature(steps: string[]) {
  return (
    steps.some(step => matchesAny(USES_OVEN, step)) &&
    !steps.some(step => matchesAny(TEMPERATURE, step))
  )
}

// What the recipe doesn't say: how many it serves, and any time
function notGiven(recipe: RecipeInput): PasteWarning[] {
  const names = [
    ...(recipe.servings ? [] : ['servings']),
    ...(recipe.prepTime || recipe.cookTime || recipe.totalTime
      ? []
      : ['times']),
  ]
  return names.length > 0 ? [{ code: 'not-given', names }] : []
}

/** Warnings in the order the review shows them, each once. */
export function orderedWarnings(warnings: PasteWarning[]) {
  return warnings
    .filter(
      (warning, index) =>
        warnings.findIndex(other => other.code === warning.code) === index,
    )
    .toSorted(
      (a, b) => WARNING_ORDER.indexOf(a.code) - WARNING_ORDER.indexOf(b.code),
    )
}

/**
 * Checks a recipe read from a paste (§4): the problem that keeps it from
 * the review, if any, the ingredients without an amount, by name, and its
 * warnings, the reader's with the check's own, in the review's order.
 */
export function checkPastedRecipe(
  recipe: RecipeInput,
  facts: PasteFacts,
): PasteCheck {
  const ingredients = recipe.ingredients.filter(
    row => row.quantity.trim() || row.name.trim(),
  )
  const steps = recipe.steps.map(step => step.text.trim()).filter(Boolean)
  const problem = problemOf(
    { ingredients: ingredients.length, steps: steps.length },
    facts,
  )
  const missingAmounts = ingredients
    .filter(row => !hasAmount(row))
    .map(row => row.name.trim())

  const warnings: PasteWarning[] = [
    ...facts.warnings,
    ...(recipe.title.trim() ? [] : [{ code: 'no-title' } as const]),
    ...notGiven(recipe),
    ...(lacksOvenTemperature(steps) ? [{ code: 'oven' } as const] : []),
  ]
  return { problem, warnings: orderedWarnings(warnings), missingAmounts }
}
