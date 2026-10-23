import { FEAST_PLANNER } from './config.js'
import { addRecipe } from './quick-add.js'

/**
 * How each outcome reads: a heading, perhaps a line under it, and what to
 * do next. Text from the page is only ever set as text.
 */
const VIEWS = {
  adding: {
    heading: 'Adding to Feast Planner…',
    detail: 'Reading the recipe on this page.',
  },
  added: {
    tone: 'success',
    heading: 'Added to Feast Planner',
    detail: 'Saved as a private recipe.',
    action: 'View recipe',
  },
  saved: {
    tone: 'success',
    heading: 'Already in Feast Planner',
    detail: 'You saved this recipe before.',
    action: 'View recipe',
  },
  draft: {
    tone: 'warning',
    heading: 'Uh oh, there’s an issue importing',
    detail: 'It’s saved as a draft in My recipes, to finish any time.',
    action: 'Review recipe',
  },
  none: { tone: 'danger' },
  'signed-out': { tone: 'warning', action: 'Sign in to Feast Planner' },
  elsewhere: {},
  unreadable: { tone: 'danger' },
  offline: { tone: 'danger', retry: true },
  failed: { tone: 'danger', retry: true },
}

const ICONS = { success: '✓', warning: '!', danger: '×' }

function element(tag, className, text) {
  const made = document.createElement(tag)
  if (className) made.className = className
  if (text !== undefined) made.textContent = text
  return made
}

// Opens Feast Planner beside the page, and closes the popup
function open(url) {
  chrome.tabs.create({ url })
  window.close()
}

/**
 * Shows an outcome in the popup.
 *
 * @param {HTMLElement} status
 * @param {import('./quick-add.js').Outcome | { kind: 'adding' }} outcome
 * @param {() => void} [retry]
 */
export function render(status, outcome, retry) {
  const view = VIEWS[outcome.kind]
  const parts = []

  const heading = element('p', 'heading')
  if (outcome.kind === 'adding') {
    heading.append(element('span', 'spinner'))
  } else if (view.tone) {
    const icon = element('span', `icon ${view.tone}`, ICONS[view.tone])
    icon.setAttribute('aria-hidden', 'true')
    heading.append(icon)
  }
  heading.append(view.heading ?? outcome.message)
  parts.push(heading)

  if ('title' in outcome) {
    parts.push(element('p', 'recipe', outcome.title || 'Untitled recipe'))
  }
  if (outcome.kind === 'draft' && outcome.problems.length > 0) {
    const problems = element('ul', 'problems')
    for (const problem of outcome.problems) {
      problems.append(element('li', undefined, problem))
    }
    parts.push(problems)
  }
  const detail = view.heading ? view.detail : undefined
  if (detail) parts.push(element('p', 'detail', detail))

  let button
  if (view.action && 'link' in outcome) {
    button = element('button', 'action', view.action)
    button.type = 'button'
    button.addEventListener('click', () => open(outcome.link))
  } else if (view.retry && retry) {
    button = element('button', 'action secondary', 'Try again')
    button.type = 'button'
    button.addEventListener('click', retry)
  }
  if (button) parts.push(button)

  status.replaceChildren(...parts)
  button?.focus()
}

/**
 * Adds the recipe on the tab the popup opened over, showing how it goes.
 *
 * @param {HTMLElement} status
 */
export async function run(status) {
  render(status, { kind: 'adding' })
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  const outcome = await addRecipe(tab, {
    app: FEAST_PLANNER,
    executeScript: options => chrome.scripting.executeScript(options),
    fetch: (...args) => fetch(...args),
  })
  render(status, outcome, () => run(status))
}

// It starts as soon as it opens, from the toolbar button or the right-click menu
const status = document.querySelector('#status')
// eslint-disable-next-line unicorn/prefer-top-level-await -- Jest loads it as CommonJS
if (status) run(status)
