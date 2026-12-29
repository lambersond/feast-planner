import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToString } from 'react-dom/server'
import { watchResizes } from '../page-end-room/resize-test-utils'
import { CookingMode } from './cooking-mode'

// A browser's screen wake lock
class FakeLock extends EventTarget {
  released = false
  release = jest.fn(async () => {
    this.released = true
  })

  // As the system lets go by itself while the page is in view
  letGo() {
    this.released = true
    this.dispatchEvent(new Event('release'))
  }
}

let locks: FakeLock[] = []
// Whether the browser won't keep the screen on, as under battery saver
let refuses = false
const request = jest.fn(async () => {
  if (refuses) throw new DOMException('Battery saver', 'NotAllowedError')
  const lock = new FakeLock()
  locks.push(lock)
  return lock
})

const fab = () => screen.getByRole('button', { name: /^Cooking mode/ })
const status = () => document.querySelector('[aria-live="polite"]')
// Once the browser has kept the screen on
const turnedOn = () =>
  screen.findByRole('button', { name: 'Cooking mode on', pressed: true })

const ON = 'The screen will stay on while you cook.'
const REFUSED =
  'This device wouldn’t keep the screen on. Battery saver can stop it.'

function show(signedIn = true) {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
  return { user, ...render(<CookingMode signedIn={signedIn} />) }
}

beforeEach(() => {
  jest.useFakeTimers()
  locks = []
  refuses = false
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true,
    value: { request },
  })
})

afterEach(() => {
  jest.useRealTimers()
  delete (navigator as { wakeLock?: unknown }).wakeLock
})

describe('components/recipe/recipe-details/cooking-mode', () => {
  it('isn’t shown where the browser can’t keep the screen on', () => {
    delete (navigator as { wakeLock?: unknown }).wakeLock

    const { container } = show()

    expect(container).toBeEmptyDOMElement()
  })

  // The server can't know what the browser has, so nothing jumps
  it('isn’t in the server’s page', () => {
    expect(renderToString(<CookingMode signedIn />)).toBe('')
  })

  it('is a toggle that keeps the screen on, and says so', async () => {
    const { user } = show()
    expect(fab()).toHaveAccessibleName('Cooking mode')
    expect(fab()).toHaveAttribute('aria-pressed', 'false')
    expect(status()).toBeEmptyDOMElement()

    await user.click(fab())

    expect(await turnedOn()).toBeInTheDocument()
    expect(request).toHaveBeenCalledWith('screen')
    expect(status()).toHaveTextContent(ON)

    await user.click(fab())

    expect(locks[0].release).toHaveBeenCalled()
    expect(fab()).toHaveAccessibleName('Cooking mode')
    expect(fab()).toHaveAttribute('aria-pressed', 'false')
    expect(status()).toBeEmptyDOMElement()
  })

  it('says when the device won’t keep the screen on, until dismissed', async () => {
    refuses = true
    const resize = watchResizes()
    const { user } = show()

    await user.click(fab())

    expect(await screen.findByText(REFUSED)).toBe(status())
    expect(fab()).toHaveAttribute('aria-pressed', 'false')
    // The very end of the page, after the footer, has room for the button
    // and the message, however many lines it wraps to
    resize(fab().parentElement as HTMLElement, 162)
    expect(document.body.lastElementChild).toHaveStyle({ height: '162px' })

    await user.click(screen.getByRole('button', { name: 'Dismiss' }))

    expect(status()).toBeEmptyDOMElement()
    expect(
      screen.queryByRole('button', { name: 'Dismiss' }),
    ).not.toBeInTheDocument()
    // Focus goes back to the button, rather than to the top of the page
    expect(fab()).toHaveFocus()
  })

  it('stops saying why once tapped again', async () => {
    refuses = true
    const { user } = show()
    await user.click(fab())
    await screen.findByText(REFUSED)

    refuses = false
    await user.click(fab())

    expect(await turnedOn()).toBeInTheDocument()
    expect(status()).toHaveTextContent(ON)
    expect(screen.queryByText(REFUSED)).not.toBeInTheDocument()
  })

  it('says it turned off after 2 hours without a touch', async () => {
    const { user } = show()
    await user.click(fab())
    await turnedOn()

    act(() => {
      jest.advanceTimersByTime(2 * 60 * 60 * 1000)
    })

    expect(fab()).toHaveAttribute('aria-pressed', 'false')
    expect(fab()).toHaveAccessibleName('Cooking mode')
    expect(status()).toHaveTextContent(
      'Cooking mode turned off after 2 hours without a touch.',
    )
  })

  it('says it turned off when the device stops keeping the screen on', async () => {
    const { user } = show()
    await user.click(fab())
    await turnedOn()
    refuses = true

    act(() => locks[0].letGo())

    expect(
      await screen.findByText(
        'Cooking mode turned off, as this device stopped keeping the screen on. Battery saver can stop it.',
      ),
    ).toBe(status())
    expect(fab()).toHaveAttribute('aria-pressed', 'false')
  })

  it('sits above the tab bar on phones, and Save from anywhere with a mouse', () => {
    show()
    const corner = fab().parentElement

    expect(corner).toHaveClass(
      'fixed',
      'right-6',
      'bottom-[calc(1.5rem+var(--below-tab-bar,0rem)+var(--below-save,0rem))]',
      'max-md:[--below-tab-bar:calc(3.9375rem+max(0.625rem,env(safe-area-inset-bottom)))]',
      'pointer-fine:[--below-save:3.75rem]',
    )
  })

  it('sits in the corner for people signed out, who have neither', () => {
    show(false)
    const corner = fab().parentElement

    expect(corner).toHaveClass(
      'bottom-[calc(1.5rem+var(--below-tab-bar,0rem)+var(--below-save,0rem))]',
    )
    expect(corner?.className).not.toMatch(/--below-tab-bar:|--below-save:/)
  })
})
