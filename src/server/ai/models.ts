import 'server-only'

/**
 * The AI Gateway model that reads pages without recipe markup, such as
 * `anthropic/claude-haiku-5.5`. Leaving it unset turns AI reading off.
 */
export function aiModel() {
  return process.env.RECIPE_AI_MODEL?.trim() || undefined
}

/**
 * The AI Gateway model that reads recipe photos, which has to read images.
 * Handwriting and cookbook pages are harder to read than a page's text, so
 * it can be a stronger model than pages get, such as
 * `anthropic/claude-sonnet-5.5`. Unset, photos use the page model. Receipts
 * use it too, so it sets what each receipt costs the app: about a tenth of
 * a cent on Haiku 5.5, and 1 to 4 cents on Sonnet.
 */
export function photoModel() {
  return process.env.RECIPE_PHOTO_MODEL?.trim() || aiModel()
}
