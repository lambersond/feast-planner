import 'server-only'

/**
 * Whether the recipe checker people add to their own AI assistant is on:
 * only the exact word "on" turns it on. Pages read it when the site is
 * built; the checker reads it on every request.
 */
export const connectorIsOn = () => process.env.RECIPE_CONNECTOR?.trim() === 'on'
