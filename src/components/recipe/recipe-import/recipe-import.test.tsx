import { useState } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OUR_FORMAT_WITH_CHAT } from './paste-reader/samples'
import { RecipeImport } from './recipe-import'
import { NO_STEPS_ON_PAGE } from '@/constants'
import type { RecipeImportProps, Way } from './types'

// What the server sends for a recipe it read, and how the review opens it
const imported = {
  recipe: { title: 'Soup' },
  warnings: [NO_STEPS_ON_PAGE],
  found: true,
}
const reviewed = {
  ...imported,
  warnings: [{ part: 'steps', text: NO_STEPS_ON_PAGE }],
}

// Add a recipe as its modal holds it, which keeps the way opened last
function AddRecipe(props: Readonly<Partial<RecipeImportProps>>) {
  const [opened, setOpened] = useState<Way>()
  return (
    <RecipeImport
      onImported={jest.fn()}
      onManual={jest.fn()}
      opened={opened}
      onOpen={setOpened}
      {...props}
    />
  )
}

function mockFetch(status: number, body: unknown) {
  const fetchMock = jest.fn().mockResolvedValue({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })
  globalThis.fetch = fetchMock
  return fetchMock
}

// Phones and tablets match "(pointer: coarse)"; computers don't
function screenIsTouch(touch: boolean) {
  jest.mocked(globalThis.matchMedia).mockImplementation(
    (query: string) =>
      ({
        matches: touch && query === '(pointer: coarse)',
        media: query,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      }) as never,
  )
}

const STORE = 'https://chromewebstore.google.com/detail/feast-planner/abc'
const KROGER = 'https://www.kroger.com/r/apple-cider-chicken'
const TOO_SLOW = {
  error: 'TIMEOUT',
  message: 'www.kroger.com took too long to respond. Try again in a moment.',
  browserMayReach: true,
}

// Chrome or Edge on a computer, where the extension can be added
function chromeOnComputer() {
  Object.defineProperty(navigator, 'userAgentData', {
    configurable: true,
    value: { brands: [{ brand: 'Chromium' }], mobile: false },
  })
  process.env.NEXT_PUBLIC_CHROME_EXTENSION_URL = STORE
}

// The extension's script answering, once asked, that it's installed
function extensionAnswers() {
  act(() => {
    globalThis.dispatchEvent(
      new MessageEvent('message', {
        data: { type: 'feast-planner:extension', version: '1.0.0' },
        source: globalThis.window,
      }),
    )
  })
}

// An import still being read
function neverAnswers() {
  globalThis.fetch = jest.fn(() => new Promise(() => {})) as never
}

// An import that fails when the returned function is called
function failsWhenTold() {
  let answer: ((response: unknown) => void) | undefined
  globalThis.fetch = jest.fn(
    () => new Promise(resolve => (answer = resolve)),
  ) as never
  return () =>
    act(async () =>
      answer?.({
        ok: false,
        status: 422,
        json: () => Promise.resolve(TOO_SLOW),
      }),
    )
}

// Long enough for the extension to have answered, were it installed
const waitForTheExtension = () =>
  act(() => new Promise(resolve => setTimeout(resolve, 600)))

const button = (name: string) => screen.getByRole('button', { name })
const heading = (name: string) => () => screen.getByRole('heading', { name })
const linkField = () => screen.getByRole('textbox', { name: 'Recipe link' })

// Opens one of the ways to add a recipe from its tile
const openWay = (
  name: string,
  user: Pick<ReturnType<typeof userEvent.setup>, 'click'> = userEvent,
) => user.click(button(name))

async function importLink(
  user: ReturnType<typeof userEvent.setup>,
  link: string,
) {
  await openWay('Recipe link', user)
  await user.type(linkField(), link)
  await user.click(button('Import recipe'))
}

const answer = () =>
  screen.queryByRole('textbox', { name: 'Paste your assistant’s answer' })

// The info alert under the paste box with this text in it
const notice = (text: string) => screen.getByText(text).closest('[role]')

// Each tile's line, which describes it
const LINES: Record<string, string> = {
  'Recipe link': 'From a blog, Pinterest or any recipe site.',
  Photos: 'Cookbook pages and handwritten cards.',
  'Your AI assistant': 'Tell it the recipe, then paste its answer.',
  'Write it yourself': 'Start with an empty recipe.',
}

describe('components/recipe/recipe-import', () => {
  afterEach(() => {
    screenIsTouch(false)
    jest.useRealTimers()
    delete (navigator as { userAgentData?: unknown }).userAgentData
    delete process.env.NEXT_PUBLIC_CHROME_EXTENSION_URL
  })

  it.each([
    [
      'a computer',
      false,
      ['Recipe link', 'Photos', 'Your AI assistant', 'Write it yourself'],
    ],
    [
      'a phone or tablet',
      true,
      ['Photos', 'Recipe link', 'Your AI assistant', 'Write it yourself'],
    ],
  ])(
    'offers a tile for each way, in the order they show on %s',
    (_, touch, names) => {
      screenIsTouch(touch)
      render(<AddRecipe />)

      expect(screen.getAllByRole('button')).toEqual(
        names.map(name => button(name)),
      )
      for (const name of names) {
        expect(button(name)).toHaveAccessibleDescription(LINES[name])
      }
    },
  )

  it.each([
    ['no tile on first open', undefined, () => document.body],
    ['the tile opened last', 'photos' as const, () => button('Photos')],
  ])('gives the focus to %s', (_, opened, focused) => {
    render(
      <RecipeImport
        onImported={jest.fn()}
        onManual={jest.fn()}
        opened={opened}
        onOpen={jest.fn()}
      />,
    )

    expect(focused()).toHaveFocus()
  })

  it('opens an empty recipe from Write it yourself, leaving out a link typed before', async () => {
    const onManual = jest.fn()
    const user = userEvent.setup()
    render(<AddRecipe onManual={onManual} />)

    await openWay('Recipe link', user)
    await user.type(linkField(), 'grandma.example.com/pie')
    await user.click(button('All ways'))
    await openWay('Write it yourself', user)

    expect(onManual).toHaveBeenCalledWith('')
  })

  it.each([
    ['Recipe link', 'a computer', false, linkField],
    ['Recipe link', 'a phone', true, heading('Recipe link')],
    ['Photos', 'a computer', false, heading('Photos')],
    ['Photos', 'a phone', true, heading('Photos')],
    ['Your AI assistant', 'a computer', false, heading('Your AI assistant')],
    ['Your AI assistant', 'a phone', true, heading('Your AI assistant')],
  ])('puts the focus where %s opens on %s', async (way, _, touch, focused) => {
    screenIsTouch(touch)
    render(<AddRecipe />)

    await openWay(way)

    expect(focused()).toHaveFocus()
  })

  it('waits to go back to the tiles while a link is read, then puts the focus on its tile', async () => {
    const fail = failsWhenTold()
    const user = userEvent.setup()
    render(<AddRecipe />)

    await importLink(user, KROGER)
    expect(button('All ways')).toBeDisabled()
    await fail()
    await screen.findByText(TOO_SLOW.message)
    await user.click(button('All ways'))

    expect(button('Recipe link')).toHaveFocus()
  })

  it.each([
    ['the field on a computer', false, linkField],
    [
      'why on a phone, which the keyboard would cover',
      true,
      () => screen.getByRole('alert'),
    ],
  ])('puts the focus on %s when a link fails', async (_, touch, focused) => {
    screenIsTouch(touch)
    mockFetch(422, { error: 'HTTP_ERROR', message: 'That site blocked it.' })
    const user = userEvent.setup()
    render(<AddRecipe />)

    await importLink(user, 'https://blocked.example.com/x')
    await screen.findByText('That site blocked it.')

    expect(document.activeElement).toContainElement(focused())
  })

  describe('what isn’t a recipe link', () => {
    const CHAT_NOTICE =
      'That’s a link to the chat, not the recipe.Open the chat, copy your assistant’s answer with the recipe in it, and paste that here.'

    it('reads a recipe pasted into the link field in the browser, fetching nothing', async () => {
      const fetchMock = mockFetch(200, imported)
      const onImported = jest.fn()
      render(<AddRecipe onImported={onImported} />)
      await openWay('Recipe link')

      fireEvent.paste(linkField(), {
        clipboardData: { getData: () => OUR_FORMAT_WITH_CHAT },
      })

      expect(onImported).toHaveBeenCalledWith(
        expect.objectContaining({
          readFrom: 'assistant',
          recipe: expect.objectContaining({ title: "Grandma's Lasagna" }),
        }),
      )
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('sends a pasted link to a chat with an assistant to the paste box, fetching nothing', async () => {
      const fetchMock = mockFetch(200, imported)
      render(<AddRecipe />)
      await openWay('Recipe link')

      fireEvent.paste(linkField(), {
        clipboardData: { getData: () => 'https://chatgpt.com/share/abc' },
      })

      expect(
        notice('That’s a link to the chat, not the recipe.'),
      ).toHaveTextContent(CHAT_NOTICE)
      expect(answer()).toHaveValue('')
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('sends a link to a chat with an assistant to the paste box when it’s submitted', async () => {
      const fetchMock = mockFetch(200, imported)
      const user = userEvent.setup()
      render(<AddRecipe />)

      await importLink(user, 'claude.ai/share/abc')

      expect(
        notice('That’s a link to the chat, not the recipe.'),
      ).toHaveTextContent(CHAT_NOTICE)
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('sends a recipe put into the link field without a paste to the paste box', async () => {
      render(<AddRecipe />)
      await openWay('Recipe link')

      fireEvent.change(linkField(), {
        target: {
          value:
            'Ingredients: 2 cups flour, 1 cup water. Steps: Mix them and knead the dough well.',
        },
      })

      expect(
        notice(
          'That looks like a recipe, not a link. Paste it in this box instead.',
        ),
      ).toHaveAttribute('role', 'status')
      expect(answer()).toHaveFocus()
      // Said with the box it's in, which a screen reader reads on focus
      expect(answer()).toHaveAccessibleDescription(
        expect.stringContaining(
          'That looks like a recipe, not a link. Paste it in this box instead.',
        ),
      )
    })
  })

  it('imports the link that is submitted', async () => {
    const fetchMock = mockFetch(200, imported)
    const onImported = jest.fn()
    render(<AddRecipe onImported={onImported} />)
    await openWay('Recipe link')

    await userEvent.type(linkField(), 'https://soup.example.com/tomato')
    await userEvent.click(screen.getByRole('button', { name: 'Import recipe' }))

    await waitFor(() => expect(onImported).toHaveBeenCalledWith(reviewed))
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/recipe/import',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ url: 'https://soup.example.com/tomato' }),
      }),
    )
  })

  it('imports as soon as a link is pasted', async () => {
    mockFetch(200, imported)
    const onImported = jest.fn()
    render(<AddRecipe onImported={onImported} />)
    await openWay('Recipe link')

    fireEvent.paste(linkField(), {
      clipboardData: { getData: () => 'https://soup.example.com/tomato' },
    })

    await waitFor(() => expect(onImported).toHaveBeenCalled())
    expect(linkField()).toHaveValue('https://soup.example.com/tomato')
  })

  it('keeps the first recipe read, with the tiles waiting until a link read after it is done', async () => {
    let finish: ((response: unknown) => void) | undefined
    globalThis.fetch = jest.fn(
      () => new Promise(resolve => (finish = resolve)),
    ) as never
    const onImported = jest.fn()
    render(<AddRecipe onImported={onImported} />)
    await openWay('Recipe link')
    fireEvent.paste(linkField(), {
      clipboardData: { getData: () => 'https://soup.example.com/tomato' },
    })

    // A recipe pasted into the link field is still read at once, in the
    // assistant's way
    fireEvent.paste(linkField(), {
      clipboardData: { getData: () => OUR_FORMAT_WITH_CHAT },
    })
    expect(
      screen.getByRole('region', { name: 'Your AI assistant' }),
    ).toBeInTheDocument()
    expect(button('All ways')).toBeDisabled()
    await act(async () =>
      finish?.({ ok: true, status: 200, json: () => imported }),
    )

    expect(onImported).toHaveBeenCalledTimes(1)
    expect(onImported).toHaveBeenCalledWith(
      expect.objectContaining({ readFrom: 'assistant' }),
    )
    expect(button('All ways')).toBeEnabled()
  })

  it('finds the link in a pasted share message', async () => {
    const fetchMock = mockFetch(200, imported)
    render(<AddRecipe />)
    await openWay('Recipe link')

    fireEvent.paste(linkField(), {
      clipboardData: {
        getData: () => 'Look at this Pin! https://pin.it/3xAmPle',
      },
    })

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(fetchMock.mock.calls[0][1].body).toBe(
      JSON.stringify({ url: 'https://pin.it/3xAmPle' }),
    )
    expect(linkField()).toHaveValue('https://pin.it/3xAmPle')
  })

  it('adds https:// to a link typed without it', async () => {
    const fetchMock = mockFetch(200, imported)
    render(<AddRecipe />)
    await openWay('Recipe link')

    await userEvent.type(linkField(), 'soup.example.com/tomato')
    await userEvent.click(screen.getByRole('button', { name: 'Import recipe' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(fetchMock.mock.calls[0][1].body).toBe(
      JSON.stringify({ url: 'https://soup.example.com/tomato' }),
    )
  })

  it('says when what was entered is not a link', async () => {
    const fetchMock = mockFetch(200, imported)
    render(<AddRecipe />)
    await openWay('Recipe link')

    await userEvent.type(linkField(), 'tomato soup')
    await userEvent.click(screen.getByRole('button', { name: 'Import recipe' }))

    expect(
      await screen.findByText(/doesn’t look like a link/),
    ).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('explains a failed import and offers to write it yourself', async () => {
    mockFetch(422, { error: 'HTTP_ERROR', message: 'That site blocked it.' })
    const onManual = jest.fn()
    render(<AddRecipe onManual={onManual} />)
    await openWay('Recipe link')

    await userEvent.type(linkField(), 'https://blocked.example.com/x')
    await userEvent.click(screen.getByRole('button', { name: 'Import recipe' }))

    expect(await screen.findByText('That site blocked it.')).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Save it from your browser' }),
    ).not.toBeInTheDocument()
    await userEvent.click(button('Write it yourself'))
    expect(onManual).toHaveBeenCalledWith('https://blocked.example.com/x')
  })

  it('offers to save from the browser when the site turned the import away', async () => {
    mockFetch(422, {
      error: 'REFUSED',
      message:
        'allrecipes.com blocked the import (HTTP 402). Some sites don’t allow it.',
    })
    const onLeave = jest.fn()
    render(<AddRecipe onLeave={onLeave} />)
    await openWay('Recipe link')

    await userEvent.type(
      linkField(),
      'https://www.allrecipes.com/recipe/223042/chicken-parmesan/',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Import recipe' }))

    expect(
      await screen.findByText(/Your browser can still send the recipe/),
    ).toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'Save it from your browser' })
    expect(link).toHaveAttribute('href', '/save')
    await userEvent.click(link)
    expect(onLeave).toHaveBeenCalled()
  })

  describe('when a browser may still get the page', () => {
    it('says to open it and click the extension, when it’s installed', async () => {
      chromeOnComputer()
      mockFetch(422, TOO_SLOW)
      const user = userEvent.setup()
      render(<AddRecipe />)
      await openWay('Recipe link', user)
      // Asked as the link field shows
      extensionAnswers()

      await user.type(linkField(), KROGER)
      await user.click(button('Import recipe'))

      expect(await screen.findByText(TOO_SLOW.message)).toBeInTheDocument()
      expect(
        screen.getByText(
          'Your browser can still read it: open the recipe and click Feast Planner in your toolbar.',
        ),
      ).toBeInTheDocument()
      const open = screen.getByRole('link', { name: 'Open the recipe' })
      expect(open).toHaveAttribute('href', KROGER)
      expect(open).toHaveAttribute('target', '_blank')
      expect(open).toHaveAttribute('rel', 'noopener noreferrer')
      expect(
        screen.queryByRole('link', { name: 'Add to Chrome' }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('link', { name: 'Save it from your browser' }),
      ).not.toBeInTheDocument()
      expect(button('Write it yourself')).toBeInTheDocument()
    })

    it('offers to add the extension in Chrome on a computer, and the bookmark', async () => {
      chromeOnComputer()
      mockFetch(422, TOO_SLOW)
      const user = userEvent.setup()
      render(<AddRecipe />)

      await importLink(user, KROGER)

      const add = await screen.findByRole('link', { name: 'Add to Chrome' })
      expect(add).toHaveAttribute('href', STORE)
      expect(add).toHaveAttribute('target', '_blank')
      expect(add).toHaveAttribute('rel', 'noopener noreferrer')
      expect(
        screen.getByText(
          'The Feast Planner extension can read it straight from your browser.',
        ),
      ).toBeInTheDocument()
      expect(
        screen.getByText('Or use Save to Feast Planner in your bookmarks.'),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('link', { name: 'Save it from your browser' }),
      ).toHaveAttribute('href', '/save')
      expect(
        screen.queryByRole('link', { name: 'Open the recipe' }),
      ).not.toBeInTheDocument()
    })

    it('points to the bookmark until the extension has had a moment to answer', async () => {
      jest.useFakeTimers()
      chromeOnComputer()
      mockFetch(422, TOO_SLOW)
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
      render(<AddRecipe />)

      await importLink(user, KROGER)

      expect(
        await screen.findByText(/Your browser can still send the recipe/),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('link', { name: 'Add to Chrome' }),
      ).not.toBeInTheDocument()

      act(() => jest.advanceTimersByTime(500))

      expect(
        screen.getByRole('link', { name: 'Add to Chrome' }),
      ).toBeInTheDocument()
      expect(
        screen.queryByText(/Your browser can still send the recipe/),
      ).not.toBeInTheDocument()
    })

    it.each([
      ['on a phone', { brands: [{ brand: 'Chromium' }], mobile: true }],
      ['in a browser that can’t add the extension', undefined],
    ])('points to the bookmark %s', async (_where, userAgentData) => {
      Object.defineProperty(navigator, 'userAgentData', {
        configurable: true,
        value: userAgentData,
      })
      process.env.NEXT_PUBLIC_CHROME_EXTENSION_URL = STORE
      mockFetch(422, TOO_SLOW)
      const user = userEvent.setup()
      render(<AddRecipe />)

      await importLink(user, KROGER)

      expect(
        await screen.findByText(
          'Your browser can still send the recipe to Feast Planner, with Save to Feast Planner in your bookmarks.',
        ),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('link', { name: 'Save it from your browser' }),
      ).toHaveAttribute('href', '/save')
      await waitForTheExtension()
      expect(
        screen.queryByRole('link', { name: 'Add to Chrome' }),
      ).not.toBeInTheDocument()
    })

    it('points to the bookmark in Chrome until the extension is published', async () => {
      Object.defineProperty(navigator, 'userAgentData', {
        configurable: true,
        value: { brands: [{ brand: 'Chromium' }], mobile: false },
      })
      mockFetch(422, TOO_SLOW)
      const user = userEvent.setup()
      render(<AddRecipe />)

      await importLink(user, KROGER)

      expect(
        await screen.findByText(/Your browser can still send the recipe/),
      ).toBeInTheDocument()
      await waitForTheExtension()
      expect(
        screen.queryByRole('link', { name: 'Add to Chrome' }),
      ).not.toBeInTheDocument()
    })

    it('says so when the import was cut off without an answer', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 504,
        json: () => Promise.reject(new SyntaxError('Unexpected token A')),
      })
      const user = userEvent.setup()
      render(<AddRecipe />)

      await importLink(user, KROGER)

      expect(
        await screen.findByText(
          'The page took too long to read. Try again in a moment.',
        ),
      ).toBeInTheDocument()
      expect(
        screen.getByText(/Your browser can still send the recipe/),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('link', { name: 'Save it from your browser' }),
      ).toBeInTheDocument()
    })

    it('doesn’t take any other answer without a body for a slow page', async () => {
      // As when the server itself fails, which a browser's page would meet too
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: () => Promise.reject(new SyntaxError('Unexpected end of JSON')),
      })
      const user = userEvent.setup()
      render(<AddRecipe />)

      await importLink(user, KROGER)

      expect(
        await screen.findByText('That link couldn’t be imported.'),
      ).toBeInTheDocument()
      expect(
        screen.queryByText(/took too long|Your browser can still/),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('link', { name: 'Save it from your browser' }),
      ).not.toBeInTheDocument()
    })

    it('says nothing of the browser when the server says it can’t get it either', async () => {
      // A pin the site turned away, which a browser would send back to it
      mockFetch(422, {
        error: 'REFUSED',
        message: 'www.pinterest.com blocked the import (HTTP 403).',
        browserMayReach: false,
      })
      const user = userEvent.setup()
      render(<AddRecipe />)

      await importLink(user, 'https://www.pinterest.com/pin/1/')

      expect(
        await screen.findByText(
          'www.pinterest.com blocked the import (HTTP 403).',
        ),
      ).toBeInTheDocument()
      expect(
        screen.queryByText(/Your browser can still/),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('link', { name: 'Save it from your browser' }),
      ).not.toBeInTheDocument()
    })

    it('says nothing of the browser for a page that isn’t there', async () => {
      mockFetch(422, {
        error: 'HTTP_ERROR',
        message: 'That page wasn’t found on soup.example.com (HTTP 404).',
        browserMayReach: false,
      })
      const user = userEvent.setup()
      render(<AddRecipe />)

      await importLink(user, 'https://soup.example.com/gone')

      expect(
        await screen.findByText(
          'That page wasn’t found on soup.example.com (HTTP 404).',
        ),
      ).toBeInTheDocument()
      expect(
        screen.queryByText(/Your browser can still/),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('link', { name: 'Save it from your browser' }),
      ).not.toBeInTheDocument()
    })
  })

  describe('while a slow page is read', () => {
    it('says after 8 seconds that the bookmark can read it', async () => {
      jest.useFakeTimers()
      neverAnswers()
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
      render(<AddRecipe />)

      await importLink(user, KROGER)
      const link = linkField()
      expect(link).toHaveAccessibleDescription(
        'Reading the page. This can take a few seconds.',
      )

      act(() => jest.advanceTimersByTime(7900))
      expect(link).toHaveAccessibleDescription(
        'Reading the page. This can take a few seconds.',
      )

      act(() => jest.advanceTimersByTime(100))
      expect(link).toHaveAccessibleDescription(
        'Still reading. If this site is slow, the Save to Feast Planner bookmark can read it straight from your browser.',
      )
      // It's only a hint: the import goes on
      expect(
        screen.queryByRole('link', { name: 'Save it from your browser' }),
      ).not.toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: 'Reading recipe…' }),
      ).toBeDisabled()
    })

    it('names the extension too where it can be added', async () => {
      jest.useFakeTimers()
      chromeOnComputer()
      neverAnswers()
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
      render(<AddRecipe />)

      await importLink(user, KROGER)
      act(() => jest.advanceTimersByTime(8000))

      expect(linkField()).toHaveAccessibleDescription(
        'Still reading. If this site is slow, the Feast Planner extension or the Save to Feast Planner bookmark can read it straight from your browser.',
      )
    })

    it('names the extension where it’s installed', async () => {
      jest.useFakeTimers()
      chromeOnComputer()
      neverAnswers()
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
      render(<AddRecipe />)
      await openWay('Recipe link', user)
      // Asked as the link field shows
      extensionAnswers()

      await user.type(linkField(), KROGER)
      await user.click(button('Import recipe'))
      act(() => jest.advanceTimersByTime(8000))

      expect(linkField()).toHaveAccessibleDescription(
        'Still reading. If this site is slow, the Feast Planner extension or the Save to Feast Planner bookmark can read it straight from your browser.',
      )
    })

    it('stops saying it once the import is done', async () => {
      jest.useFakeTimers()
      const fail = failsWhenTold()
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
      render(<AddRecipe />)
      await importLink(user, KROGER)
      act(() => jest.advanceTimersByTime(8000))

      await fail()
      await screen.findByText(TOO_SLOW.message)

      expect(linkField()).not.toHaveAccessibleDescription(/Still reading/)
    })

    it('starts over for the next link', async () => {
      jest.useFakeTimers()
      const fail = failsWhenTold()
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
      render(<AddRecipe />)
      await importLink(user, KROGER)
      act(() => jest.advanceTimersByTime(8000))
      await fail()
      await screen.findByText(TOO_SLOW.message)

      neverAnswers()
      await user.click(screen.getByRole('button', { name: 'Import recipe' }))

      expect(linkField()).toHaveAccessibleDescription(
        'Reading the page. This can take a few seconds.',
      )
    })

    it('counts 8 seconds from the start of the next link', async () => {
      jest.useFakeTimers()
      const fail = failsWhenTold()
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
      render(<AddRecipe />)
      await importLink(user, KROGER)
      act(() => jest.advanceTimersByTime(3000))
      await fail()
      await screen.findByText(TOO_SLOW.message)

      neverAnswers()
      await user.click(screen.getByRole('button', { name: 'Import recipe' }))
      // 8 seconds from the first link, but only 5 from this one
      act(() => jest.advanceTimersByTime(5000))

      expect(linkField()).toHaveAccessibleDescription(
        'Reading the page. This can take a few seconds.',
      )
    })
  })

  it('waits for a link before importing', async () => {
    render(<AddRecipe />)
    await openWay('Recipe link')

    expect(screen.getByRole('button', { name: 'Import recipe' })).toBeDisabled()
  })
})
