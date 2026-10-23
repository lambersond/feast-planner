import { capturePage, linkFor, MAX_LINK } from './capture.js'
import { FEAST_PLANNER } from './config.js'

const MENU = 'save-recipe'
const TITLE = 'Add this recipe to Feast Planner'

// Shown on the toolbar button, for that tab, when its page couldn't be sent
async function explain(tabId, reason) {
  await chrome.action.setBadgeBackgroundColor({ tabId, color: '#d93025' })
  await chrome.action.setBadgeText({ tabId, text: '!' })
  await chrome.action.setTitle({ tabId, title: reason })
}

async function read(tabId) {
  try {
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId },
      func: capturePage,
    })
    return injection?.result
  } catch {
    // Chrome's own pages and the Chrome Web Store can't be read
  }
}

/**
 * Saves the recipe on a tab the old way, for Chrome before 127, which can't
 * open the popup from the menu: reads its page and opens Feast Planner's
 * /save page with it, in a new tab beside it.
 *
 * @param {chrome.tabs.Tab} tab
 */
export async function saveTab(tab) {
  if (tab.id === undefined) return
  if (tab.url?.startsWith(`${FEAST_PLANNER}/`)) {
    return explain(
      tab.id,
      'Open a recipe on another site, then click here to save it.',
    )
  }

  const page = await read(tab.id)
  if (!page) return explain(tab.id, "Feast Planner can't read this page.")

  const link = await linkFor(FEAST_PLANNER, page)
  if (link.length > MAX_LINK) {
    return explain(tab.id, 'This page is too big to send to Feast Planner.')
  }

  await chrome.action.setBadgeText({ tabId: tab.id, text: '' })
  await chrome.action.setTitle({ tabId: tab.id, title: TITLE })
  await chrome.tabs.create({
    url: link,
    index: tab.index + 1,
    openerTabId: tab.id,
  })
}

// The toolbar button opens the popup, which adds the recipe. The menu item
// opens it too, under the button.
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU || !tab) return
  try {
    await chrome.action.openPopup({ windowId: tab.windowId })
  } catch {
    await saveTab(tab)
  }
})

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  await chrome.contextMenus.removeAll()
  chrome.contextMenus.create({
    id: MENU,
    title: 'Add recipe to Feast Planner',
    contexts: ['page'],
  })
  if (reason !== 'install') return

  // Feast Planner tabs already open stop offering the extension straight away
  const tabs = await chrome.tabs.query({ url: `${FEAST_PLANNER}/*` })
  await Promise.allSettled(
    tabs.map(({ id }) =>
      chrome.scripting.executeScript({
        target: { tabId: id },
        files: ['feast-planner.js'],
      }),
    ),
  )
})
