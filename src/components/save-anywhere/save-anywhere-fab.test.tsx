import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { usePathname } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { SaveAnywhereFab } from './save-anywhere-fab'
import { useDismissed } from './use-dismissed'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({ usePathname: jest.fn() }))
jest.mock('./use-dismissed', () => ({ useDismissed: jest.fn() }))

const STORE = 'https://chromewebstore.google.com/detail/feast-planner/abc'
const dismiss = jest.fn()

function signedIn(status = 'authenticated', pathname = '/my-recipes') {
  jest.mocked(useSession).mockReturnValue({ status } as never)
  jest.mocked(usePathname).mockReturnValue(pathname)
}

// Chrome, Edge and the like say they're built on Chromium
function inChrome({ mobile = false } = {}) {
  Object.defineProperty(navigator, 'userAgentData', {
    configurable: true,
    value: { brands: [{ brand: 'Chromium' }], mobile },
  })
}

// As the extension's script on Feast Planner says it's installed
function extensionSaysHello() {
  act(() => {
    globalThis.dispatchEvent(
      new MessageEvent('message', {
        data: { type: 'feast-planner:extension', version: '1.0.0' },
        source: globalThis.window,
      }),
    )
  })
}

const fab = () => screen.queryByRole('button', { name: 'Save from anywhere' })

async function open() {
  render(<SaveAnywhereFab />)
  await userEvent.click(fab() as HTMLElement)
  return screen.getByRole('dialog', { name: 'Save recipes from anywhere' })
}

beforeEach(() => {
  signedIn()
  jest.mocked(useDismissed).mockReturnValue([false, dismiss])
  process.env.NEXT_PUBLIC_CHROME_EXTENSION_URL = STORE
})

afterEach(() => {
  delete (navigator as { userAgentData?: unknown }).userAgentData
  delete process.env.NEXT_PUBLIC_CHROME_EXTENSION_URL
})

describe('components/save-anywhere', () => {
  it('offers the extension in Chrome', async () => {
    inChrome()

    const panel = await open()

    const add = screen.getByRole('link', { name: 'Add to Chrome' })
    expect(add).toHaveAttribute('href', STORE)
    expect(add).toHaveAttribute('target', '_blank')
    expect(
      screen.getByRole('link', { name: 'Use a bookmark instead' }),
    ).toHaveAttribute('href', '/save')
    expect(panel).not.toContainElement(
      screen.queryByRole('link', { name: 'Save to Feast Planner' }),
    )
  })

  it.each([
    ['browsers that can’t add it', () => {}],
    ['phones', () => inChrome({ mobile: true })],
    [
      'Chrome until it’s published',
      () => {
        inChrome()
        delete process.env.NEXT_PUBLIC_CHROME_EXTENSION_URL
      },
    ],
  ])('offers the bookmarklet in %s', async (_, setUp) => {
    setUp()

    await open()

    expect(
      screen.getByRole('link', { name: 'Save to Feast Planner' }),
    ).toHaveAttribute('href', expect.stringMatching(/^javascript:/))
    expect(
      screen.queryByRole('link', { name: 'Add to Chrome' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'How it works' })).toHaveAttribute(
      'href',
      '/save',
    )
  })

  it('says to drag the bookmarklet when it’s clicked', async () => {
    await open()

    await userEvent.click(
      screen.getByRole('link', { name: 'Save to Feast Planner' }),
    )

    expect(screen.getByRole('status')).toHaveTextContent(
      'Drag it to your bookmarks bar rather than clicking it here.',
    )
  })

  it('asks whether the extension is installed, and goes once it is', () => {
    const post = jest.spyOn(globalThis, 'postMessage')
    render(<SaveAnywhereFab />)
    expect(post).toHaveBeenCalledWith(
      { type: 'feast-planner:extension?' },
      globalThis.location.origin,
    )
    expect(fab()).toBeInTheDocument()

    extensionSaysHello()

    expect(fab()).not.toBeInTheDocument()
  })

  // Shown for a mouse, which a printing computer still has
  it('stays off paper', () => {
    render(<SaveAnywhereFab />)

    expect(fab()?.parentElement).toHaveClass(
      'pointer-fine:block',
      'print:hidden!',
    )
  })

  it('can be dismissed', async () => {
    await open()

    await userEvent.click(
      screen.getByRole('button', { name: 'Don’t show again' }),
    )

    expect(dismiss).toHaveBeenCalled()
  })

  it.each([
    [
      'once dismissed',
      () => jest.mocked(useDismissed).mockReturnValue([true, dismiss]),
    ],
    ['to people signed out', () => signedIn('unauthenticated')],
    ['while signing in', () => signedIn('loading')],
    [
      'on the save page, which shows how',
      () => signedIn('authenticated', '/save'),
    ],
    [
      'on the planner, over its bar of picks',
      () => signedIn('authenticated', '/plan'),
    ],
  ])('isn’t shown %s', (_, setUp) => {
    setUp()

    render(<SaveAnywhereFab />)

    expect(fab()).not.toBeInTheDocument()
  })
})
