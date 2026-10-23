/** @jest-environment node */
import { randomBytes } from 'node:crypto'
import { capturePage } from './capture.js'
import { FEAST_PLANNER } from './config.js'
import { readCapturedPage } from '@/utils/captured-page'

type Listener = (...args: any[]) => Promise<unknown>

// What the service worker listens to, as it adds its listeners
const on: Record<string, Listener> = {}
const event = (name: string) => ({
  addListener: (listener: Listener) => {
    on[name] = listener
  },
})

const chrome = {
  action: {
    openPopup: jest.fn(),
    setBadgeBackgroundColor: jest.fn(),
    setBadgeText: jest.fn(),
    setTitle: jest.fn(),
  },
  contextMenus: {
    onClicked: event('menu'),
    create: jest.fn(),
    removeAll: jest.fn(),
  },
  runtime: { onInstalled: event('installed') },
  scripting: { executeScript: jest.fn() },
  tabs: { create: jest.fn(), query: jest.fn() },
}

const PAGE = {
  v: 1,
  url: 'https://soup.example.com/tomato',
  html: '<title>Tomato Soup</title>',
  text: 'Tomato Soup',
}

const tab = { id: 7, index: 2, windowId: 1, url: PAGE.url }

const MENU = { menuItemId: 'save-recipe' }

beforeAll(async () => {
  Object.assign(globalThis, { chrome })
  await import('./background.js')
})

beforeEach(() => {
  chrome.scripting.executeScript.mockResolvedValue([{ result: PAGE }])
  // As in Chrome before 127, so the menu saves in a tab
  chrome.action.openPopup.mockRejectedValue(new Error('Not supported'))
})

// The page in the tab Feast Planner opened
async function opened() {
  const [{ url }] = chrome.tabs.create.mock.calls[0]
  expect(url.startsWith(`${FEAST_PLANNER}/save#`)).toBe(true)
  return readCapturedPage(url.split('#', 2)[1])
}

const explained = () => chrome.action.setTitle.mock.calls.at(-1)?.[0]

describe('extension/background', () => {
  it('opens the popup from the right-click menu, under its button', async () => {
    chrome.action.openPopup.mockImplementation(async () => {})

    await on.menu({ menuItemId: 'something-else' }, tab)
    expect(chrome.action.openPopup).not.toHaveBeenCalled()

    await on.menu(MENU, tab)
    expect(chrome.action.openPopup).toHaveBeenCalledWith({ windowId: 1 })
    expect(chrome.scripting.executeScript).not.toHaveBeenCalled()
    expect(chrome.tabs.create).not.toHaveBeenCalled()
  })

  it('saves in a tab beside the page where it can’t open the popup', async () => {
    await on.menu(MENU, tab)

    expect(chrome.scripting.executeScript).toHaveBeenCalledWith({
      target: { tabId: 7 },
      func: capturePage,
    })
    expect(chrome.tabs.create).toHaveBeenCalledWith({
      url: expect.any(String),
      index: 3,
      openerTabId: 7,
    })
    await expect(opened()).resolves.toEqual({
      url: PAGE.url,
      html: PAGE.html,
      text: PAGE.text,
    })
    expect(chrome.action.setBadgeText).toHaveBeenCalledWith({
      tabId: 7,
      text: '',
    })
  })

  it('says when Chrome won’t let it read the page', async () => {
    chrome.scripting.executeScript.mockRejectedValue(
      new Error('Cannot access a chrome:// URL'),
    )

    await on.menu(MENU, { ...tab, url: 'chrome://settings' })

    expect(chrome.action.setBadgeText).toHaveBeenCalledWith({
      tabId: 7,
      text: '!',
    })
    expect(explained()).toEqual({
      tabId: 7,
      title: "Feast Planner can't read this page.",
    })
    expect(chrome.tabs.create).not.toHaveBeenCalled()
  })

  it('doesn’t save Feast Planner’s own pages', async () => {
    await on.menu(MENU, { ...tab, url: `${FEAST_PLANNER}/my-recipes` })

    expect(explained()).toEqual({
      tabId: 7,
      title: 'Open a recipe on another site, then click here to save it.',
    })
    expect(chrome.scripting.executeScript).not.toHaveBeenCalled()
  })

  it('says when a page is too big to send', async () => {
    // Random, so it can't be zipped smaller
    const html = randomBytes(1_600_000).toString('base64')
    chrome.scripting.executeScript.mockResolvedValue([
      { result: { ...PAGE, html } },
    ])

    await on.menu(MENU, tab)

    expect(explained()).toEqual({
      tabId: 7,
      title: 'This page is too big to send to Feast Planner.',
    })
    expect(chrome.tabs.create).not.toHaveBeenCalled()
  })

  it('adds its menu once installed, and tells Feast Planner tabs open then', async () => {
    chrome.tabs.query.mockResolvedValue([{ id: 3 }, { id: 4 }])

    await on.installed({ reason: 'install' })

    expect(chrome.contextMenus.removeAll).toHaveBeenCalled()
    expect(chrome.contextMenus.create).toHaveBeenCalledWith({
      id: 'save-recipe',
      title: 'Add recipe to Feast Planner',
      contexts: ['page'],
    })
    expect(chrome.tabs.query).toHaveBeenCalledWith({
      url: `${FEAST_PLANNER}/*`,
    })
    expect(chrome.scripting.executeScript).toHaveBeenCalledWith({
      target: { tabId: 4 },
      files: ['feast-planner.js'],
    })
  })

  it('only adds its menu again when updated', async () => {
    await on.installed({ reason: 'update' })

    expect(chrome.contextMenus.create).toHaveBeenCalled()
    expect(chrome.tabs.query).not.toHaveBeenCalled()
  })
})
