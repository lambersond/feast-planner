import { ASSISTANT_LINK, SITE_URL } from '@/constants'
import { zipText } from '@/utils/zipped-text'
import type { AssistantRecipe } from '@/schemas/assistant-recipe-schema'

/**
 * The link that opens the recipe in Feast Planner's review, with the recipe
 * zipped into the part after `#`, which browsers never send to the server.
 */
export async function recipeLinkFor(recipe: AssistantRecipe): Promise<string> {
  const data = await zipText(
    JSON.stringify({ v: ASSISTANT_LINK.version, recipe }),
  )
  return `${SITE_URL}${ASSISTANT_LINK.path}#${ASSISTANT_LINK.key}=${data}`
}
