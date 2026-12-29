/** @jest-environment node */
import { capturePage } from './capture.js'
import { addRecipe } from './quick-add.js'

const APP = 'https://feast.example.com'

const PAGE = {
  v: 1,
  url: 'https://soup.example.com/tomato',
  html: '<title>Tomato Soup</title>',
  text: 'Tomato Soup',
}

type Tab = { id?: number; url?: string }

const tab: Tab = { id: 7, url: PAGE.url }

const executeScript = jest.fn()
const fetch = jest.fn()

const reply = (status: number, body?: unknown) =>
  fetch.mockResolvedValue(
    new Response(body === undefined ? '' : JSON.stringify(body), { status }),
  )

const add = (on: Tab | undefined = tab) =>
  addRecipe(on as never, { app: APP, executeScript, fetch } as never)

beforeEach(() => {
  executeScript.mockResolvedValue([{ result: PAGE }])
})

describe('extension/quick-add', () => {
  it('sends the page to Feast Planner, which adds the recipe', async () => {
    reply(201, { status: 'added', recipe: { id: 12, title: 'Tomato Soup' } })

    await expect(add()).resolves.toEqual({
      kind: 'added',
      title: 'Tomato Soup',
      link: `${APP}/recipes/12`,
    })
    expect(executeScript).toHaveBeenCalledWith({
      target: { tabId: 7 },
      func: capturePage,
    })
    expect(fetch).toHaveBeenCalledWith(`${APP}/api/recipe/import/quick`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        url: PAGE.url,
        html: PAGE.html,
        text: PAGE.text,
      }),
    })
  })

  it('says when the recipe was saved before', async () => {
    reply(200, { status: 'saved', recipe: { id: 3, title: 'Tomato Soup' } })

    await expect(add()).resolves.toEqual({
      kind: 'saved',
      title: 'Tomato Soup',
      link: `${APP}/recipes/3`,
    })
  })

  it('links to the draft when the recipe is missing something', async () => {
    reply(201, {
      status: 'draft',
      draft: { id: 5, title: 'Tomato Soup' },
      problems: ['No steps found'],
    })

    await expect(add()).resolves.toEqual({
      kind: 'draft',
      title: 'Tomato Soup',
      problems: ['No steps found'],
      link: `${APP}/my-recipes?draft=5`,
    })
  })

  it('says when there’s no recipe on the page', async () => {
    reply(422, { error: 'NOT_A_RECIPE', message: 'No recipe found here.' })

    await expect(add()).resolves.toEqual({
      kind: 'none',
      message: 'No recipe found on this page.',
    })
  })

  it('passes on what went wrong otherwise', async () => {
    reply(422, { error: 'AI_LIMIT', message: 'That’s all for today.' })
    await expect(add()).resolves.toEqual({
      kind: 'failed',
      message: 'That’s all for today.',
    })

    reply(500)
    await expect(add()).resolves.toEqual({
      kind: 'failed',
      message: 'This recipe couldn’t be added. Try again.',
    })
  })

  it('asks to sign in first', async () => {
    reply(401, { error: 'UNAUTHORIZED' })

    await expect(add()).resolves.toEqual({
      kind: 'signed-out',
      message: 'Sign in to Feast Planner to add recipes.',
      link: `${APP}/`,
    })
  })

  it('says when Feast Planner can’t be reached', async () => {
    fetch.mockRejectedValue(new TypeError('Failed to fetch'))

    await expect(add()).resolves.toMatchObject({ kind: 'offline' })
  })

  it('says when Chrome won’t let it read the page', async () => {
    executeScript.mockRejectedValue(new Error('Cannot access a chrome:// URL'))

    await expect(add({ ...tab, url: 'chrome://settings' })).resolves.toEqual({
      kind: 'unreadable',
      message: 'Feast Planner can’t read this page.',
    })
    // No tab at all, as when Chrome gives none
    await expect(
      addRecipe(undefined, { app: APP, executeScript, fetch } as never),
    ).resolves.toMatchObject({ kind: 'unreadable' })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('doesn’t add Feast Planner’s own pages', async () => {
    await expect(add({ ...tab, url: `${APP}/my-recipes` })).resolves.toEqual({
      kind: 'elsewhere',
      message: 'Open a recipe on another site to add it.',
    })
    expect(executeScript).not.toHaveBeenCalled()
  })
})
