import { ASSISTANT_LINK } from '@/constants'
import {
  type AssistantRecipe,
  assistantRecipeLinkSchema,
} from '@/schemas/assistant-recipe-schema'
import { unzipText } from '@/utils/zipped-text'
import type { RecipeInput } from '@/schemas/recipe-schema'

// What base64url can't hold, such as the spaces, line breaks and trailing
// ")" that chat apps add to a link
const NOT_BASE64URL = /[^\w-]/g

// The link's data as it was written, when it came percent-encoded, as a
// space does as "%20"
function unescaped(data: string) {
  try {
    return decodeURIComponent(data)
  } catch {
    return data
  }
}

/**
 * The recipe a link from someone's AI assistant holds, from the part after
 * `#r=`, or undefined when the link was cut short or changed, or doesn't
 * hold one. Its gzip checksum makes a miscopied link fail rather than read
 * as another recipe.
 */
export async function readAssistantLink(
  data: string,
): Promise<AssistantRecipe | undefined> {
  const cleaned = unescaped(data).replaceAll(NOT_BASE64URL, '')
  // No whole link is longer, so a longer one is refused before it's unzipped
  if (!cleaned || cleaned.length > ASSISTANT_LINK.cardMax) return
  try {
    const text = await unzipText(cleaned, ASSISTANT_LINK.maxUnzippedBytes)
    const parsed = assistantRecipeLinkSchema.safeParse(JSON.parse(text))
    return parsed.success ? parsed.data.recipe : undefined
  } catch {
    return undefined
  }
}

/** Whether this browser can unzip what a link from an assistant holds. */
export const canReadLinks = () => 'DecompressionStream' in globalThis

// "1 step", "8 steps"
const counted = (count: number, thing: string) =>
  `${count} ${thing}${count === 1 ? '' : 's'}`

/**
 * A recipe's size on one line, such as "Serves 6 · 15 ingredients · 8
 * steps", without the servings when it doesn't say.
 */
export function summaryOf({
  servings,
  ingredients,
  steps,
}: Pick<RecipeInput, 'servings' | 'ingredients' | 'steps'>) {
  return [
    servings > 0 ? `Serves ${servings}` : '',
    counted(ingredients.length, 'ingredient'),
    counted(steps.length, 'step'),
  ]
    .filter(Boolean)
    .join(' · ')
}
