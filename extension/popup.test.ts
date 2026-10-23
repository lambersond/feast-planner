import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FEAST_PLANNER } from './config.js'

const chrome = {
  scripting: { executeScript: jest.fn() },
  tabs: { create: jest.fn(), query: jest.fn() },
}

const PAGE = {
  v: 1,
  url: 'https://soup.example.com/tomato',
  html: '<title>Tomato Soup</title>',
  text: 'Tomato Soup',
}

const fetchMock = jest.fn()

let popup: typeof import('./popup.js')

beforeAll(async () => {
  Object.assign(globalThis, { chrome, fetch: fetchMock })
  // Without #status, it waits to be run
  popup = await import('./popup.js')
})

beforeEach(() => {
  document.body.innerHTML = '<div id="status" role="status"></div>'
  chrome.tabs.query.mockResolvedValue([{ id: 7, url: PAGE.url }])
  chrome.scripting.executeScript.mockResolvedValue([{ result: PAGE }])
  jest.spyOn(globalThis, 'close').mockImplementation(() => {})
})

const status = () => screen.getByRole('status')

// jsdom has no Response
const reply = (code: number, body: unknown) =>
  fetchMock.mockResolvedValue({
    ok: code < 300,
    status: code,
    json: async () => body,
  })

async function run() {
  const done = popup.run(status())
  // It says it's adding straight away
  expect(status()).toHaveTextContent('Adding to Feast Planner…')
  await done
}

describe('extension/popup', () => {
  it('adds the recipe on the page and links to it', async () => {
    reply(201, { status: 'added', recipe: { id: 12, title: 'Tomato Soup' } })

    await run()

    expect(chrome.tabs.query).toHaveBeenCalledWith({
      active: true,
      currentWindow: true,
    })
    expect(fetchMock).toHaveBeenCalledWith(
      `${FEAST_PLANNER}/api/recipe/import/quick`,
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    )
    expect(status()).toHaveTextContent('Added to Feast Planner')
    expect(status()).toHaveTextContent('Tomato Soup')
    expect(status()).toHaveTextContent('Saved as a private recipe.')

    const view = screen.getByRole('button', { name: 'View recipe' })
    expect(view).toHaveFocus()
    await userEvent.click(view)
    expect(chrome.tabs.create).toHaveBeenCalledWith({
      url: `${FEAST_PLANNER}/recipes/12`,
    })
    expect(globalThis.close).toHaveBeenCalled()
  })

  it('warns about a draft and lists what it’s missing', async () => {
    reply(201, {
      status: 'draft',
      draft: { id: 5, title: '' },
      problems: ['No steps found', 'Servings must be a number'],
    })

    await run()

    expect(status()).toHaveTextContent('Uh oh, there’s an issue importing')
    expect(status()).toHaveTextContent('Untitled recipe')
    expect(
      within(status())
        .getAllByRole('listitem')
        .map(item => item.textContent),
    ).toEqual(['No steps found', 'Servings must be a number'])
    expect(status()).toHaveTextContent('saved as a draft in My recipes')

    await userEvent.click(screen.getByRole('button', { name: 'Review recipe' }))
    expect(chrome.tabs.create).toHaveBeenCalledWith({
      url: `${FEAST_PLANNER}/my-recipes?draft=5`,
    })
  })

  it('says when there’s no recipe, with nothing to do', async () => {
    reply(422, { error: 'NOT_A_RECIPE', message: 'No recipe.' })

    await run()

    expect(status()).toHaveTextContent('No recipe found on this page.')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('asks to sign in', async () => {
    reply(401, { error: 'UNAUTHORIZED' })

    await run()

    expect(status()).toHaveTextContent(
      'Sign in to Feast Planner to add recipes.',
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Sign in to Feast Planner' }),
    )
    expect(chrome.tabs.create).toHaveBeenCalledWith({
      url: `${FEAST_PLANNER}/`,
    })
  })

  it('tries again when it didn’t work', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

    await run()
    expect(status()).toHaveTextContent("couldn't be reached")

    reply(200, { status: 'saved', recipe: { id: 3, title: 'Tomato Soup' } })
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    await waitFor(() =>
      expect(status()).toHaveTextContent('Already in Feast Planner'),
    )
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('only ever shows the page’s title as text', () => {
    popup.render(status(), {
      kind: 'added',
      title: '<img src=x onerror=alert(1)>',
      link: `${FEAST_PLANNER}/recipes/1`,
    })

    expect(status().querySelector('img')).toBeNull()
    expect(status()).toHaveTextContent('<img src=x onerror=alert(1)>')
  })
})
