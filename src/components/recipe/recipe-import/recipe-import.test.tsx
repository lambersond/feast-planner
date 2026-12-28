import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OUR_FORMAT_WITH_CHAT } from './paste-reader/samples'
import { RecipeImport } from './recipe-import'
import { NO_STEPS_ON_PAGE } from '@/constants'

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

// The extension's script answering that it's installed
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

async function importLink(
  user: ReturnType<typeof userEvent.setup>,
  link: string,
) {
  await user.type(screen.getByLabelText('Recipe link'), link)
  await user.click(screen.getByRole('button', { name: 'Import recipe' }))
}

const answer = () =>
  screen.queryByRole('textbox', { name: 'Your assistant’s answer' })

// The info alert above the paste box with this text in it
const notice = (text: string) => screen.getByText(text).closest('[role]')

// Whether the first element comes before the second in the page
const isBefore = (first: Element, second: Element) =>
  Boolean(
    first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING,
  )

describe('components/recipe/recipe-import', () => {
  afterEach(() => {
    screenIsTouch(false)
    jest.useRealTimers()
    delete (navigator as { userAgentData?: unknown }).userAgentData
    delete process.env.NEXT_PUBLIC_CHROME_EXTENSION_URL
  })

  it('puts the link first on a computer, ready to paste into', () => {
    screenIsTouch(false)
    render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

    const link = screen.getByLabelText('Recipe link')
    const photos = screen.getByRole('heading', { name: 'From a photo' })
    expect(isBefore(link, photos)).toBe(true)
    expect(link).toHaveFocus()
  })

  it('puts photos first on a phone, without opening the keyboard', () => {
    screenIsTouch(true)
    render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

    const link = screen.getByLabelText('Recipe link')
    const photos = screen.getByRole('heading', { name: 'From a photo' })
    expect(isBefore(photos, link)).toBe(true)
    expect(screen.getByRole('button', { name: 'Take a photo' })).toBeVisible()
    expect(link).not.toHaveFocus()
  })

  it('offers to write a recipe after the link and photos on a computer', () => {
    screenIsTouch(false)
    render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

    const link = screen.getByLabelText('Recipe link')
    const photos = screen.getByRole('heading', { name: 'From a photo' })
    const write = screen.getByRole('region', { name: 'Write it yourself' })
    expect(isBefore(link, photos)).toBe(true)
    expect(isBefore(photos, write)).toBe(true)
    expect(write).toHaveTextContent(
      'Type in a recipe from a card, a book or memory.',
    )
  })

  it('offers to write a recipe after the photos and link on a phone', () => {
    screenIsTouch(true)
    render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

    const link = screen.getByLabelText('Recipe link')
    const photos = screen.getByRole('heading', { name: 'From a photo' })
    const write = screen.getByRole('button', { name: 'Write a recipe' })
    expect(isBefore(photos, link)).toBe(true)
    expect(isBefore(link, write)).toBe(true)
  })

  it.each([
    ['a computer', false],
    ['a phone', true],
  ])(
    'offers the AI assistant after the link and photos, and before writing it, on %s',
    (_, touch) => {
      screenIsTouch(touch)
      render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

      const link = screen.getByLabelText('Recipe link')
      const photos = screen.getByRole('heading', { name: 'From a photo' })
      const assistant = screen.getByRole('region', {
        name: 'With your AI assistant',
      })
      const write = screen.getByRole('region', { name: 'Write it yourself' })
      expect(isBefore(link, assistant)).toBe(true)
      expect(isBefore(photos, assistant)).toBe(true)
      expect(isBefore(assistant, write)).toBe(true)
    },
  )

  describe('what isn’t a recipe link', () => {
    const CHAT_NOTICE =
      "That's a link to the chat, not the recipe.Open the chat, copy your assistant's answer with the recipe in it, and paste that here."

    it('reads a recipe pasted into the link field in the browser, fetching nothing', () => {
      const fetchMock = mockFetch(200, imported)
      const onImported = jest.fn()
      render(<RecipeImport onImported={onImported} onManual={jest.fn()} />)

      fireEvent.paste(screen.getByLabelText('Recipe link'), {
        clipboardData: { getData: () => OUR_FORMAT_WITH_CHAT },
      })

      expect(onImported).toHaveBeenCalledWith(
        expect.objectContaining({
          fromAssistant: true,
          recipe: expect.objectContaining({ title: "Grandma's Lasagna" }),
        }),
      )
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('sends a pasted link to a chat with an assistant to the paste box, fetching nothing', () => {
      const fetchMock = mockFetch(200, imported)
      render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

      fireEvent.paste(screen.getByLabelText('Recipe link'), {
        clipboardData: { getData: () => 'https://chatgpt.com/share/abc' },
      })

      expect(
        notice("That's a link to the chat, not the recipe."),
      ).toHaveTextContent(CHAT_NOTICE)
      expect(answer()).toHaveValue('')
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('sends a link to a chat with an assistant to the paste box when it’s submitted', async () => {
      const fetchMock = mockFetch(200, imported)
      const user = userEvent.setup()
      render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

      await importLink(user, 'claude.ai/share/abc')

      expect(
        notice("That's a link to the chat, not the recipe."),
      ).toHaveTextContent(CHAT_NOTICE)
      expect(screen.getByLabelText('Recipe link')).toHaveValue('')
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('sends a recipe put into the link field without a paste to the paste box', () => {
      render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

      fireEvent.change(screen.getByLabelText('Recipe link'), {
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
      expect(screen.getByLabelText('Recipe link')).toHaveValue('')
      expect(answer()).toHaveFocus()
      // Said with the box it's in, which a screen reader reads on focus
      expect(answer()).toHaveAccessibleDescription(
        expect.stringContaining(
          'That looks like a recipe, not a link. Paste it in this box instead.',
        ),
      )
    })
  })

  it('writes a recipe without a link', async () => {
    const onManual = jest.fn()
    render(<RecipeImport onImported={jest.fn()} onManual={onManual} />)

    await userEvent.click(
      screen.getByRole('button', { name: 'Write a recipe' }),
    )

    expect(onManual).toHaveBeenCalledWith('')
  })

  it('writes a recipe from the link typed', async () => {
    const fetchMock = mockFetch(200, imported)
    const onManual = jest.fn()
    render(<RecipeImport onImported={jest.fn()} onManual={onManual} />)

    await userEvent.type(
      screen.getByLabelText('Recipe link'),
      'grandma.example.com/pie',
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Write a recipe' }),
    )

    expect(onManual).toHaveBeenCalledWith('grandma.example.com/pie')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('waits for a link being read before writing a recipe', async () => {
    globalThis.fetch = jest.fn(() => new Promise(() => {})) as never
    render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

    await userEvent.type(
      screen.getByLabelText('Recipe link'),
      'https://soup.example.com/tomato',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Import recipe' }))

    expect(
      screen.getByRole('button', { name: 'Write a recipe' }),
    ).toBeDisabled()
  })

  it('keeps what’s on screen when it changes from computer to touch', () => {
    const { rerender } = render(
      <RecipeImport onImported={jest.fn()} onManual={jest.fn()} />,
    )
    const link = screen.getByLabelText('Recipe link')
    const photos = screen.getByRole('heading', { name: 'From a photo' })

    screenIsTouch(true)
    rerender(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

    expect(screen.getByLabelText('Recipe link')).toBe(link)
    expect(screen.getByRole('heading', { name: 'From a photo' })).toBe(photos)
    expect(isBefore(photos, link)).toBe(true)
  })

  it('imports the link that is submitted', async () => {
    const fetchMock = mockFetch(200, imported)
    const onImported = jest.fn()
    render(<RecipeImport onImported={onImported} onManual={jest.fn()} />)

    await userEvent.type(
      screen.getByLabelText('Recipe link'),
      'https://soup.example.com/tomato',
    )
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
    render(<RecipeImport onImported={onImported} onManual={jest.fn()} />)

    fireEvent.paste(screen.getByLabelText('Recipe link'), {
      clipboardData: { getData: () => 'https://soup.example.com/tomato' },
    })

    await waitFor(() => expect(onImported).toHaveBeenCalled())
    expect(screen.getByLabelText('Recipe link')).toHaveValue(
      'https://soup.example.com/tomato',
    )
  })

  it('keeps the first recipe read when a link is read after it', async () => {
    let finish: ((response: unknown) => void) | undefined
    globalThis.fetch = jest.fn(
      () => new Promise(resolve => (finish = resolve)),
    ) as never
    const onImported = jest.fn()
    const user = userEvent.setup()
    render(<RecipeImport onImported={onImported} onManual={jest.fn()} />)

    await user.click(screen.getByRole('button', { name: 'Paste a recipe' }))
    fireEvent.paste(screen.getByLabelText('Recipe link'), {
      clipboardData: { getData: () => 'https://soup.example.com/tomato' },
    })

    // The paste box waits while the link is read
    expect(answer()).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled()

    // A recipe pasted into the link field is still read at once
    fireEvent.paste(screen.getByLabelText('Recipe link'), {
      clipboardData: { getData: () => OUR_FORMAT_WITH_CHAT },
    })
    await act(async () =>
      finish?.({ ok: true, status: 200, json: () => imported }),
    )

    expect(onImported).toHaveBeenCalledTimes(1)
    expect(onImported).toHaveBeenCalledWith(
      expect.objectContaining({ fromAssistant: true }),
    )
  })

  it('finds the link in a pasted share message', async () => {
    const fetchMock = mockFetch(200, imported)
    render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

    fireEvent.paste(screen.getByLabelText('Recipe link'), {
      clipboardData: {
        getData: () => 'Look at this Pin! https://pin.it/3xAmPle',
      },
    })

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(fetchMock.mock.calls[0][1].body).toBe(
      JSON.stringify({ url: 'https://pin.it/3xAmPle' }),
    )
    expect(screen.getByLabelText('Recipe link')).toHaveValue(
      'https://pin.it/3xAmPle',
    )
  })

  it('adds https:// to a link typed without it', async () => {
    const fetchMock = mockFetch(200, imported)
    render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

    await userEvent.type(
      screen.getByLabelText('Recipe link'),
      'soup.example.com/tomato',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Import recipe' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(fetchMock.mock.calls[0][1].body).toBe(
      JSON.stringify({ url: 'https://soup.example.com/tomato' }),
    )
  })

  it('says when what was entered is not a link', async () => {
    const fetchMock = mockFetch(200, imported)
    render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

    await userEvent.type(screen.getByLabelText('Recipe link'), 'tomato soup')
    await userEvent.click(screen.getByRole('button', { name: 'Import recipe' }))

    expect(
      await screen.findByText(/doesn’t look like a link/),
    ).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('explains a failed import and offers to fill it in manually', async () => {
    mockFetch(422, { error: 'HTTP_ERROR', message: 'That site blocked it.' })
    const onManual = jest.fn()
    render(<RecipeImport onImported={jest.fn()} onManual={onManual} />)

    await userEvent.type(
      screen.getByLabelText('Recipe link'),
      'https://blocked.example.com/x',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Import recipe' }))

    expect(await screen.findByText('That site blocked it.')).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Save it from your browser' }),
    ).not.toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: 'Fill it in manually' }),
    )
    expect(onManual).toHaveBeenCalledWith('https://blocked.example.com/x')
  })

  it('offers to save from the browser when the site turned the import away', async () => {
    mockFetch(422, {
      error: 'REFUSED',
      message:
        "allrecipes.com blocked the import (HTTP 402). Some sites don't allow it.",
    })
    const onLeave = jest.fn()
    render(
      <RecipeImport
        onImported={jest.fn()}
        onManual={jest.fn()}
        onLeave={onLeave}
      />,
    )

    await userEvent.type(
      screen.getByLabelText('Recipe link'),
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
      render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)
      extensionAnswers()

      await importLink(user, KROGER)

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
      expect(
        screen.getByRole('button', { name: 'Fill it in manually' }),
      ).toBeInTheDocument()
    })

    it('offers to add the extension in Chrome on a computer, and the bookmark', async () => {
      chromeOnComputer()
      mockFetch(422, TOO_SLOW)
      const user = userEvent.setup()
      render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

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
      render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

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
      render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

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
      render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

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
      render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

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
      render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

      await importLink(user, KROGER)

      expect(
        await screen.findByText("That link couldn't be imported."),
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
      render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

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
        message: "That page wasn't found on soup.example.com (HTTP 404).",
        browserMayReach: false,
      })
      const user = userEvent.setup()
      render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

      await importLink(user, 'https://soup.example.com/gone')

      expect(
        await screen.findByText(
          "That page wasn't found on soup.example.com (HTTP 404).",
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
      render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

      await importLink(user, KROGER)
      const link = screen.getByLabelText('Recipe link')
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
      render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

      await importLink(user, KROGER)
      act(() => jest.advanceTimersByTime(8000))

      expect(screen.getByLabelText('Recipe link')).toHaveAccessibleDescription(
        'Still reading. If this site is slow, the Feast Planner extension or the Save to Feast Planner bookmark can read it straight from your browser.',
      )
    })

    it('names the extension where it’s installed', async () => {
      jest.useFakeTimers()
      chromeOnComputer()
      neverAnswers()
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
      render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)
      extensionAnswers()

      await importLink(user, KROGER)
      act(() => jest.advanceTimersByTime(8000))

      expect(screen.getByLabelText('Recipe link')).toHaveAccessibleDescription(
        'Still reading. If this site is slow, the Feast Planner extension or the Save to Feast Planner bookmark can read it straight from your browser.',
      )
    })

    it('stops saying it once the import is done', async () => {
      jest.useFakeTimers()
      const fail = failsWhenTold()
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
      render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)
      await importLink(user, KROGER)
      act(() => jest.advanceTimersByTime(8000))

      await fail()
      await screen.findByText(TOO_SLOW.message)

      expect(
        screen.getByLabelText('Recipe link'),
      ).not.toHaveAccessibleDescription(/Still reading/)
    })

    it('starts over for the next link', async () => {
      jest.useFakeTimers()
      const fail = failsWhenTold()
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
      render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)
      await importLink(user, KROGER)
      act(() => jest.advanceTimersByTime(8000))
      await fail()
      await screen.findByText(TOO_SLOW.message)

      neverAnswers()
      await user.click(screen.getByRole('button', { name: 'Import recipe' }))

      expect(screen.getByLabelText('Recipe link')).toHaveAccessibleDescription(
        'Reading the page. This can take a few seconds.',
      )
    })

    it('counts 8 seconds from the start of the next link', async () => {
      jest.useFakeTimers()
      const fail = failsWhenTold()
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
      render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)
      await importLink(user, KROGER)
      act(() => jest.advanceTimersByTime(3000))
      await fail()
      await screen.findByText(TOO_SLOW.message)

      neverAnswers()
      await user.click(screen.getByRole('button', { name: 'Import recipe' }))
      // 8 seconds from the first link, but only 5 from this one
      act(() => jest.advanceTimersByTime(5000))

      expect(screen.getByLabelText('Recipe link')).toHaveAccessibleDescription(
        'Reading the page. This can take a few seconds.',
      )
    })
  })

  it('waits for a link before importing', () => {
    render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

    expect(screen.getByRole('button', { name: 'Import recipe' })).toBeDisabled()
  })
})
