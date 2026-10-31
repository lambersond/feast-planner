import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BookmarkletSetup } from './bookmarklet-setup'
import { bookmarkletFor } from '@/utils/bookmarklet'

const BOOKMARKLET = bookmarkletFor('http://localhost')
const STORE = 'https://chromewebstore.google.com/detail/feast-planner/abc'

afterEach(() => {
  delete (navigator as { userAgentData?: unknown }).userAgentData
  delete process.env.NEXT_PUBLIC_CHROME_EXTENSION_URL
})

describe('components/recipe/bookmarklet', () => {
  it('gives the bookmarks bar the bookmarklet for this Feast Planner', () => {
    render(<BookmarkletSetup />)

    expect(
      screen.getByRole('link', { name: 'Save to Feast Planner' }),
    ).toHaveAttribute('href', BOOKMARKLET)
  })

  it('says it’s for sites that turn Feast Planner away or are too slow', () => {
    render(<BookmarkletSetup />)

    expect(
      screen.getByText(
        /Some recipe sites turn Feast Planner away or are too slow for it/,
      ),
    ).toBeInTheDocument()
  })

  it('leads to what the extension and bookmark read', () => {
    render(<BookmarkletSetup />)

    expect(
      screen.getByRole('link', { name: 'See what they read' }),
    ).toHaveAttribute('href', '/privacy#extension')
  })

  it('says to drag it when it’s clicked here', async () => {
    render(<BookmarkletSetup />)

    await userEvent.click(
      screen.getByRole('link', { name: 'Save to Feast Planner' }),
    )

    expect(screen.getByRole('status')).toHaveTextContent(
      'Drag the button to your bookmarks bar rather than clicking it here.',
    )
  })

  it('copies the bookmark for phones', async () => {
    const user = userEvent.setup()
    render(<BookmarkletSetup />)

    await user.click(screen.getByRole('button', { name: 'Copy bookmark' }))

    await expect(navigator.clipboard.readText()).resolves.toBe(BOOKMARKLET)
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Copied. Now bookmark this page',
    )
  })

  it('says when the browser won’t copy it', async () => {
    const user = userEvent.setup()
    jest
      .spyOn(navigator.clipboard, 'writeText')
      .mockRejectedValue(new Error('Not allowed'))
    render(<BookmarkletSetup />)

    await user.click(screen.getByRole('button', { name: 'Copy bookmark' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your browser didn’t let Feast Planner copy it. Try again.',
    )
  })

  it('puts its headings under the page’s own', () => {
    render(<BookmarkletSetup headingLevel={3} />)

    expect(
      screen.getByRole('heading', { level: 3, name: 'On a computer' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 3, name: 'On a phone or tablet' }),
    ).toBeInTheDocument()
  })

  it('offers the extension in Chrome once it’s published', () => {
    Object.defineProperty(navigator, 'userAgentData', {
      configurable: true,
      value: { brands: [{ brand: 'Chromium' }], mobile: false },
    })
    process.env.NEXT_PUBLIC_CHROME_EXTENSION_URL = STORE

    render(<BookmarkletSetup />)

    expect(
      screen.getByRole('heading', { name: 'In Chrome' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add to Chrome' })).toHaveAttribute(
      'href',
      STORE,
    )
  })

  it('leaves the extension out where it can’t be added', () => {
    process.env.NEXT_PUBLIC_CHROME_EXTENSION_URL = STORE

    render(<BookmarkletSetup />)

    expect(
      screen.queryByRole('heading', { name: 'In Chrome' }),
    ).not.toBeInTheDocument()
  })

  it('says when the extension is installed', () => {
    render(<BookmarkletSetup />)

    act(() => {
      globalThis.dispatchEvent(
        new MessageEvent('message', {
          data: { type: 'feast-planner:extension', version: '1.0.0' },
          source: globalThis.window,
        }),
      )
    })

    expect(
      screen.getByText(/The Feast Planner extension is installed/),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Add to Chrome' }),
    ).not.toBeInTheDocument()
  })
})
