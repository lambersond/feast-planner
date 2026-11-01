import type { BrowserWay } from './types'

const HINTS: Record<BrowserWay['kind'], string[]> = {
  extension: [
    'Your browser can still read it: open the recipe and click Feast Planner in your toolbar.',
  ],
  'add-extension': [
    'The Feast Planner extension can read it straight from your browser.',
    'Or use Save to Feast Planner in your bookmarks.',
  ],
  bookmark: [
    'Your browser can still send the recipe to Feast Planner, with Save to Feast Planner in your bookmarks.',
  ],
}

/** How the browser can read the page, under why Feast Planner couldn't. */
export function BrowserHintText({ way }: Readonly<{ way: BrowserWay }>) {
  return HINTS[way.kind].map(hint => <p key={hint}>{hint}</p>)
}
