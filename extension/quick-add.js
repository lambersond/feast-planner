import { capturePage } from './capture.js'

/**
 * What came of adding the recipe on a tab, for the popup to show.
 *
 * @typedef {{ kind: 'added' | 'saved', title: string, link: string }
 *   | { kind: 'draft', title: string, link: string, problems: string[] }
 *   | { kind: 'signed-out', message: string, link: string }
 *   | {
 *       kind: 'none' | 'elsewhere' | 'unreadable' | 'offline' | 'failed',
 *       message: string,
 *     }} Outcome
 */

/**
 * @typedef {{
 *   app: string,
 *   executeScript: typeof chrome.scripting.executeScript,
 *   fetch: typeof fetch,
 * }} Tools
 */

// Chrome's own pages and the Chrome Web Store can't be read
async function read(tabId, executeScript) {
  try {
    const [injection] = await executeScript({
      target: { tabId },
      func: capturePage,
    })
    return injection?.result
  } catch {
    // Not readable, as the popup says
  }
}

const sent = page =>
  JSON.stringify({ url: page.url, html: page.html, text: page.text })

/**
 * Adds the recipe on a tab to Feast Planner without leaving it: reads the
 * page, sends it to Feast Planner, and says what happened there. A whole
 * recipe is saved, privately; one missing something is kept as a draft to
 * finish; a page with no recipe isn't kept.
 *
 * @param {chrome.tabs.Tab | undefined} tab
 * @param {Tools} tools
 * @returns {Promise<Outcome>}
 */
export async function addRecipe(tab, { app, executeScript, fetch }) {
  if (tab?.id === undefined) {
    return {
      kind: 'unreadable',
      message: "Feast Planner can't read this page.",
    }
  }
  if (tab.url?.startsWith(`${app}/`)) {
    return {
      kind: 'elsewhere',
      message: 'Open a recipe on another site to add it.',
    }
  }

  const page = await read(tab.id, executeScript)
  if (!page) {
    return {
      kind: 'unreadable',
      message: "Feast Planner can't read this page.",
    }
  }

  let response
  try {
    response = await fetch(`${app}/api/recipe/import/quick`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: sent(page),
    })
  } catch {
    return {
      kind: 'offline',
      message: "Feast Planner couldn't be reached. Check your connection.",
    }
  }

  if (response.status === 401) {
    return {
      kind: 'signed-out',
      message: 'Sign in to Feast Planner to add recipes.',
      link: `${app}/`,
    }
  }

  const result = await response.json().catch(() => ({}))
  if (response.ok && result.status === 'draft') {
    return {
      kind: 'draft',
      title: result.draft.title,
      problems: result.problems ?? [],
      link: `${app}/my-recipes?draft=${result.draft.id}`,
    }
  }
  if (response.ok && (result.status === 'added' || result.status === 'saved')) {
    return {
      kind: result.status,
      title: result.recipe.title,
      link: `${app}/recipes/${result.recipe.id}`,
    }
  }
  if (result.error === 'NOT_A_RECIPE') {
    return { kind: 'none', message: 'No recipe found on this page.' }
  }
  return {
    kind: 'failed',
    message: result.message ?? "This recipe couldn't be added. Try again.",
  }
}
