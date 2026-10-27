import { act, renderHook } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { installApp, listenForInstall, useInstallState } from './install-state'

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
// iPads ask for sites as a Mac does
const IPAD =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'

type Outcome = 'accepted' | 'dismissed'

// What Chrome sends a page it would install: its dialog, shown with
// prompt(), and the person's answer to it. Like Chrome's, it can be
// prevented, which stops Chrome's own offer.
function offerInstall() {
  const answer = Promise.withResolvers<{ outcome: Outcome }>()
  const event = Object.assign(
    new Event('beforeinstallprompt', { cancelable: true }),
    {
      prompt: jest.fn(async () => {}),
      userChoice: answer.promise,
      answer: (outcome: Outcome) =>
        act(async () => answer.resolve({ outcome, platform: 'web' } as never)),
    },
  )
  act(() => {
    globalThis.dispatchEvent(event)
  })
  return event
}

const installedFromTheBrowser = () =>
  act(() => {
    globalThis.dispatchEvent(new Event('appinstalled'))
  })

function fakeNavigator(values: Record<string, unknown>) {
  for (const [name, value] of Object.entries(values)) {
    Object.defineProperty(navigator, name, { configurable: true, value })
  }
}

// The page shown in a window of its own, as an installed app is, with what
// listens for it to change
const standalone = {
  matches: false,
  listeners: new Set<VoidFunction>(),
}

function displayModeIs(mode: 'standalone' | 'browser') {
  standalone.matches = mode === 'standalone'
  for (const listener of standalone.listeners) listener()
}

const defaultMatchMedia = jest.mocked(globalThis.matchMedia)
const matchMediaAsSetUp = defaultMatchMedia.getMockImplementation()

let stop: VoidFunction

beforeEach(() => {
  standalone.matches = false
  standalone.listeners.clear()
  jest.mocked(globalThis.matchMedia).mockImplementation(
    query =>
      ({
        get matches() {
          return query === '(display-mode: standalone)' && standalone.matches
        },
        addEventListener: (_: string, listener: VoidFunction) =>
          standalone.listeners.add(listener),
        removeEventListener: (_: string, listener: VoidFunction) =>
          standalone.listeners.delete(listener),
      }) as unknown as MediaQueryList,
  )
  stop = listenForInstall()
})

afterEach(() => {
  act(() => stop())
  if (matchMediaAsSetUp) defaultMatchMedia.mockImplementation(matchMediaAsSetUp)
  for (const name of ['userAgent', 'maxTouchPoints', 'standalone']) {
    Reflect.deleteProperty(navigator, name)
  }
})

const renderState = () => renderHook(() => useInstallState())

// What the store says, drawn as text
function Shown() {
  return useInstallState()
}

describe('components/install-app/install-state', () => {
  it('says to install it from the menu until the browser says it could install it', () => {
    const { result } = renderState()

    expect(result.current).toBe('manual')
  })

  it('keeps what the browser sends, without stopping its own offer, to show its dialog from', () => {
    const { result } = renderState()

    const event = offerInstall()

    expect(result.current).toBe('can-prompt')
    expect(event.defaultPrevented).toBe(false)
  })

  it('shows the dialog, and says it’s installed once the person accepts', async () => {
    const { result } = renderState()
    const event = offerInstall()

    const choice = installApp()
    expect(event.prompt).toHaveBeenCalledTimes(1)
    expect(result.current).toBe('can-prompt')
    await event.answer('accepted')

    await expect(choice).resolves.toBe('accepted')
    expect(result.current).toBe('just-installed')
  })

  it('keeps the button when the person closes the dialog, for the next one Chrome sends', async () => {
    const { result } = renderState()
    const first = offerInstall()
    const choice = installApp()
    await first.answer('dismissed')

    await expect(choice).resolves.toBe('dismissed')
    expect(result.current).toBe('can-prompt')

    // As Chrome does straight away
    const next = offerInstall()
    void installApp()

    expect(next.prompt).toHaveBeenCalledTimes(1)
    expect(first.prompt).toHaveBeenCalledTimes(1)
  })

  it('never shows a dialog twice, saying to install from the menu once Chrome sends no other', async () => {
    const { result } = renderState()
    const event = offerInstall()
    const choice = installApp()
    await event.answer('dismissed')
    await choice

    let again: Promise<unknown> | undefined
    act(() => {
      again = installApp()
    })

    await expect(again).resolves.toBe('unavailable')
    expect(event.prompt).toHaveBeenCalledTimes(1)
    expect(result.current).toBe('manual')
  })

  it('waits for the same answer when it’s tapped again while the dialog’s shown', async () => {
    renderState()
    const event = offerInstall()

    const first = installApp()
    const second = installApp()
    await event.answer('accepted')

    expect(event.prompt).toHaveBeenCalledTimes(1)
    await expect(first).resolves.toBe('accepted')
    await expect(second).resolves.toBe('accepted')
  })

  it('says to install it from the menu when the dialog can’t be shown', async () => {
    const { result } = renderState()
    const event = offerInstall()
    event.prompt.mockRejectedValue(
      new DOMException('Not allowed', 'NotAllowedError'),
    )

    let choice: Promise<unknown> | undefined
    await act(async () => {
      choice = installApp()
      await choice
    })

    await expect(choice).resolves.toBe('unavailable')
    expect(result.current).toBe('manual')
  })

  it('shows no dialog when the browser hasn’t said it could install it', async () => {
    await expect(installApp()).resolves.toBe('unavailable')
  })

  it('says it’s installed once it’s installed from the browser’s own offer', async () => {
    const { result } = renderState()
    const event = offerInstall()

    installedFromTheBrowser()

    expect(result.current).toBe('just-installed')
    // Chrome's event can't install it again
    await expect(installApp()).resolves.toBe('unavailable')
    expect(event.prompt).not.toHaveBeenCalled()
  })

  it.each([
    ['its display mode', () => displayModeIs('standalone')],
    ['Safari', () => fakeNavigator({ standalone: true })],
  ])('says when it’s open as the app, as %s says', (_, openAsApp) => {
    openAsApp()
    offerInstall()

    const { result } = renderState()

    expect(result.current).toBe('installed-here')
  })

  it('follows the page into the app’s own window once it’s installed', () => {
    // As Chrome on a computer moves it there
    const { result } = renderState()
    offerInstall()
    installedFromTheBrowser()

    act(() => displayModeIs('standalone'))

    expect(result.current).toBe('installed-here')
  })

  it.each([
    ['an iPhone', { userAgent: IPHONE }],
    ['an iPad', { userAgent: IPAD, maxTouchPoints: 5 }],
  ])('says to add it from Safari on %s', (_, device) => {
    fakeNavigator(device)

    const { result } = renderState()

    expect(result.current).toBe('ios')
  })

  it('doesn’t take a Mac for an iPad', () => {
    fakeNavigator({ userAgent: IPAD, maxTouchPoints: 0 })

    const { result } = renderState()

    expect(result.current).toBe('manual')
  })

  it('says it’s open as the app on an iPhone opened from the Home Screen', () => {
    fakeNavigator({ userAgent: IPHONE, standalone: true })

    const { result } = renderState()

    expect(result.current).toBe('installed-here')
  })

  it('says to install it from the menu on the server, so it hydrates as the server drew it', () => {
    offerInstall()

    expect(renderToString(<Shown />)).toBe('manual')
  })

  it('listens once, however often it’s started', () => {
    const listening = jest.spyOn(globalThis, 'addEventListener')

    const again = listenForInstall()
    again()

    expect(listening).not.toHaveBeenCalled()
    const { result } = renderState()
    offerInstall()
    expect(result.current).toBe('can-prompt')
  })

  it('stops listening, forgetting what it heard, once it’s stopped', () => {
    const { result } = renderState()
    offerInstall()

    act(() => stop())

    expect(result.current).toBe('manual')
    offerInstall()
    installedFromTheBrowser()
    expect(result.current).toBe('manual')
    // Started again for the next test
    stop = listenForInstall()
  })
})
