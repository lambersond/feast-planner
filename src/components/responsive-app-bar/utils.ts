import type { AppBarItem, Page } from './sections/types'

// Pages that belong under a tab, though the tab doesn't lead to them
const WITHIN: Partial<Record<Page, string>> = { 'my-recipes': '/recipes/' }

/**
 * Whether a tab is the page shown, or the one the page shown belongs under,
 * as `aria-current` says it.
 */
export function currentFor({ key, href }: AppBarItem<Page>, path: string) {
  if (path === href) return 'page'
  if (WITHIN[key] && path.startsWith(WITHIN[key])) return 'true'
}
