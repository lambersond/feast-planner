import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToString } from 'react-dom/server'
import { PushSettings } from './push-settings'
import { keyBytes } from '@/utils/push-device'

// A VAPID public key, as `web-push generate-vapid-keys` writes one
const KEY =
  'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U'

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
// iPads ask for sites as a Mac does
const IPAD =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'

const HEADING = { name: 'Notifications on this device' }
const TURN_ON = { name: 'Turn on notifications' }
const TURN_OFF = { name: 'Turn off' }

const UNAVAILABLE = {
  error: 'PUSH_UNAVAILABLE',
  message: 'Notifications aren’t available right now.',
}

const reply = (status: number, body?: unknown) =>
  ({ ok: status < 400, status, json: async () => body }) as Response

type Answer = NotificationPermission

function fakeSubscription(endpoint: string, key = KEY) {
  return {
    endpoint,
    options: { applicationServerKey: keyBytes(key).buffer },
    toJSON: () => ({
      endpoint,
      keys: { p256dh: 'p256dh-key', auth: 'auth-secret' },
    }),
    unsubscribe: jest.fn(async () => true),
  }
}

type FakeSubscription = ReturnType<typeof fakeSubscription>

// A browser that can notify, as Chrome or Firefox: its service worker, push
// manager and notification permission, all under the test's control
const browser = {
  permission: 'default' as Answer,
  answer: 'granted' as Answer,
  current: undefined as FakeSubscription | undefined,
  registered: false,
  made: fakeSubscription('https://push.example.com/new'),
  pushManager: {
    getSubscription: jest.fn(),
    subscribe: jest.fn(),
  },
  serviceWorker: {
    register: jest.fn(),
    getRegistration: jest.fn(),
    ready: Promise.resolve({}),
  },
  Notification: { permission: 'default', requestPermission: jest.fn() },
}

function fakeBrowser({
  permission = 'default',
  current,
}: { permission?: Answer; current?: FakeSubscription } = {}) {
  Object.assign(browser, {
    permission,
    answer: 'granted',
    current,
    registered: Boolean(current),
    made: fakeSubscription('https://push.example.com/new'),
  })
  const registration = { pushManager: browser.pushManager }

  browser.pushManager.getSubscription.mockImplementation(
    async () => browser.current,
  )
  browser.pushManager.subscribe.mockImplementation(async () => {
    browser.current = browser.made
    return browser.made
  })
  browser.made.unsubscribe.mockImplementation(async () => {
    browser.current = undefined
    return true
  })
  browser.serviceWorker.register.mockImplementation(async () => {
    browser.registered = true
    return registration
  })
  browser.serviceWorker.getRegistration.mockImplementation(async () =>
    browser.registered ? registration : undefined,
  )
  browser.serviceWorker.ready = Promise.resolve(registration)

  const notification = {
    get permission() {
      return browser.permission
    },
    requestPermission: jest.fn(async () => {
      browser.permission = browser.answer
      return browser.answer
    }),
  }
  browser.Notification = notification as any

  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: browser.serviceWorker,
  })
  Object.assign(globalThis, {
    PushManager: class PushManager {},
    Notification: notification,
  })
}

function fakeNavigator(values: Record<string, unknown>) {
  for (const [name, value] of Object.entries(values)) {
    Object.defineProperty(navigator, name, { configurable: true, value })
  }
}

const NAVIGATOR_FAKES = ['serviceWorker', 'userAgent', 'maxTouchPoints']

beforeEach(() => {
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = KEY
  globalThis.fetch = jest.fn(async () => reply(201))
  fakeBrowser()
})

afterEach(() => {
  delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  for (const name of [...NAVIGATOR_FAKES, 'standalone']) {
    Reflect.deleteProperty(navigator, name)
  }
  Reflect.deleteProperty(globalThis, 'PushManager')
  Reflect.deleteProperty(globalThis, 'Notification')
})

// The section, once it's worked out what to say
async function renderSettings() {
  render(<PushSettings />)
  await screen.findByRole('heading', HEADING)
  await waitFor(() => expect(said()).not.toBe(''))
}

// What the section says, under its heading
const said = () =>
  screen
    .getByRole('region', HEADING)
    .textContent?.replace(HEADING.name, '')
    .trim()

const posted = () =>
  jest
    .mocked(fetch)
    .mock.calls.filter(([, init]) => init?.method === 'POST')
    .map(([url, init]) => [url, JSON.parse(String(init?.body))])

describe('components/push', () => {
  it('shows nothing when the app has no key to send notifications with', async () => {
    delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
    fakeBrowser({
      permission: 'granted',
      current: fakeSubscription('https://push.example.com/current'),
    })

    const { container } = render(<PushSettings />)
    await act(async () => {})

    expect(container).toBeEmptyDOMElement()
    expect(browser.serviceWorker.getRegistration).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })

  it.each([['serviceWorker'], ['PushManager'], ['Notification']])(
    'says a browser without %s can’t show notifications',
    async name => {
      if (name === 'serviceWorker') {
        Reflect.deleteProperty(navigator, name)
      } else {
        Reflect.deleteProperty(globalThis, name)
      }

      await renderSettings()

      expect(said()).toBe(
        'This browser can’t show notifications from Feast Planner.',
      )
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    },
  )

  it.each([
    ['an iPhone', { userAgent: IPHONE }],
    ['an iPad', { userAgent: IPAD, maxTouchPoints: 5 }],
  ])(
    'tells someone on %s in Safari to add it to the Home Screen first',
    async (_, device) => {
      fakeNavigator(device)
      // As in Safari, which offers push only from the Home Screen
      Reflect.deleteProperty(globalThis, 'PushManager')

      await renderSettings()

      const steps = screen
        .getAllByRole('listitem')
        .map(step => step.textContent)
      expect(steps).toEqual([
        'Tap Share  in Safari.',
        'Tap Add to Home Screen.',
        'Open Feast Planner from your Home Screen, and turn notifications on here.',
      ])
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    },
  )

  it('doesn’t take a Mac for an iPad', async () => {
    fakeNavigator({ userAgent: IPAD, maxTouchPoints: 0 })

    await renderSettings()

    expect(screen.getByRole('button', TURN_ON)).toBeInTheDocument()
  })

  it.each([
    ['Safari says so', () => fakeNavigator({ standalone: true })],
    [
      'it’s shown standalone',
      () =>
        jest
          .mocked(globalThis.matchMedia)
          .mockReturnValueOnce({ matches: true } as MediaQueryList),
    ],
  ])(
    'offers notifications on an iPhone opened from the Home Screen, as %s',
    async (_, openFromHomeScreen) => {
      fakeNavigator({ userAgent: IPHONE })
      openFromHomeScreen()

      await renderSettings()

      expect(screen.getByRole('button', TURN_ON)).toBeInTheDocument()
    },
  )

  it('says how to turn them back on once they’re blocked', async () => {
    fakeBrowser({ permission: 'denied' })

    await renderSettings()

    expect(said()).toBe(
      'Notifications from Feast Planner are blocked on this device. To turn them back on, allow them for this site in your browser’s settings, or for Feast Planner in your phone’s settings.',
    )
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('turns them on: asks, starts the worker, subscribes with the key and saves the device', async () => {
    await renderSettings()
    expect(screen.getByRole('button', TURN_ON)).toHaveAccessibleDescription(
      'Get a notification here when someone invites you to a household, joins yours, or plans meals for it.',
    )

    await userEvent.click(screen.getByRole('button', TURN_ON))

    expect(await screen.findByRole('button', TURN_OFF)).toHaveFocus()
    expect(said()).toBe('Notifications are on for this device.Turn off')
    expect(browser.Notification.requestPermission).toHaveBeenCalled()
    expect(browser.serviceWorker.register).toHaveBeenCalledWith('/sw.js', {
      scope: '/',
      updateViaCache: 'none',
    })
    expect(browser.pushManager.subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(KEY),
    })
    expect(posted()).toEqual([['/api/push/devices', browser.made.toJSON()]])
  })

  it('asks for permission straight from the tap, as Safari asks only then', async () => {
    await renderSettings()

    fireEvent.click(screen.getByRole('button', TURN_ON))

    expect(browser.Notification.requestPermission).toHaveBeenCalled()
    expect(browser.serviceWorker.register).not.toHaveBeenCalled()
    await screen.findByRole('button', TURN_OFF)
  })

  it('replaces a subscription the browser kept from before', async () => {
    // Made with another key, say, and not allowed to notify now
    const old = fakeSubscription('https://push.example.com/old')
    fakeBrowser({ current: old })
    await renderSettings()

    await userEvent.click(screen.getByRole('button', TURN_ON))

    await screen.findByRole('button', TURN_OFF)
    expect(old.unsubscribe).toHaveBeenCalled()
    expect(old.unsubscribe.mock.invocationCallOrder[0]).toBeLessThan(
      browser.pushManager.subscribe.mock.invocationCallOrder[0],
    )
    // Feast Planner forgets it, as nothing sent to it arrives
    expect(fetch).toHaveBeenCalledWith(
      '/api/push/devices',
      expect.objectContaining({
        method: 'DELETE',
        body: JSON.stringify({ endpoint: old.endpoint }),
      }),
    )
  })

  it('says they’re off for a subscription made with another key, until it’s replaced', async () => {
    // As once the app's key is changed: what's sent with the new one can't
    // reach a subscription made with the old one
    const OLD_KEY =
      'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM'
    const old = fakeSubscription('https://push.example.com/old', OLD_KEY)
    fakeBrowser({ permission: 'granted', current: old })

    await renderSettings()

    expect(screen.getByRole('button', TURN_ON)).toBeInTheDocument()
    expect(said()).not.toMatch(/are on/)
    // Nor is it saved again, as nothing can be sent to it
    expect(posted()).toEqual([])

    await userEvent.click(screen.getByRole('button', TURN_ON))

    await screen.findByRole('button', TURN_OFF)
    expect(old.unsubscribe).toHaveBeenCalled()
    expect(browser.pushManager.subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(KEY),
    })
    expect(posted()).toEqual([['/api/push/devices', browser.made.toJSON()]])
  })

  it('stays off when the question is closed without an answer', async () => {
    await renderSettings()
    browser.answer = 'default'

    await userEvent.click(screen.getByRole('button', TURN_ON))

    await waitFor(() =>
      expect(screen.getByRole('button', TURN_ON)).toBeEnabled(),
    )
    expect(browser.serviceWorker.register).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('says they’re blocked when the answer’s no', async () => {
    await renderSettings()
    browser.answer = 'denied'

    await userEvent.click(screen.getByRole('button', TURN_ON))

    expect(await screen.findByText(/blocked on this device/)).toHaveFocus()
    expect(browser.serviceWorker.register).not.toHaveBeenCalled()
  })

  it('shows the server’s message, and unsubscribes again, when the device can’t be saved', async () => {
    jest.mocked(fetch).mockResolvedValue(reply(503, UNAVAILABLE))
    await renderSettings()

    await userEvent.click(screen.getByRole('button', TURN_ON))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      UNAVAILABLE.message,
    )
    expect(browser.made.unsubscribe).toHaveBeenCalled()
    expect(screen.getByRole('button', TURN_ON)).toBeEnabled()
  })

  it('says so when the browser can’t subscribe', async () => {
    browser.pushManager.subscribe.mockRejectedValue(
      new DOMException(
        'Registration failed - push service error',
        'AbortError',
      ),
    )
    await renderSettings()

    await userEvent.click(screen.getByRole('button', TURN_ON))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Notifications couldn’t be turned on. Try again.',
    )
    expect(fetch).not.toHaveBeenCalled()
    expect(screen.getByRole('button', TURN_ON)).toBeInTheDocument()
  })

  it('gives focus back to the button once it’s done, as a browser takes it from a disabled one', async () => {
    browser.pushManager.subscribe.mockRejectedValue(
      new DOMException('Registration failed', 'AbortError'),
    )
    await renderSettings()
    // As Chrome does once the button's disabled, which jsdom doesn't
    jest
      .mocked(Notification.requestPermission)
      .mockImplementationOnce(async () => {
        ;(document.activeElement as HTMLElement).blur()
        return 'granted'
      })

    await userEvent.click(screen.getByRole('button', TURN_ON))

    await screen.findByRole('alert')
    expect(screen.getByRole('button', TURN_ON)).toHaveFocus()
  })

  it('leaves focus where the person moved it while it worked', async () => {
    const { promise, resolve } = Promise.withResolvers<FakeSubscription>()
    browser.pushManager.subscribe.mockReturnValue(promise)
    render(<input aria-label='Elsewhere' />)
    await renderSettings()

    await userEvent.click(screen.getByRole('button', TURN_ON))
    await waitFor(() =>
      expect(browser.pushManager.subscribe).toHaveBeenCalled(),
    )
    await userEvent.click(screen.getByRole('textbox', { name: 'Elsewhere' }))
    await act(async () => resolve(browser.made))

    await screen.findByRole('button', TURN_OFF)
    expect(screen.getByRole('textbox', { name: 'Elsewhere' })).toHaveFocus()
  })

  it('says they’re on for a browser already notified, saving it for whoever’s signed in', async () => {
    const current = fakeSubscription('https://push.example.com/current')
    fakeBrowser({ permission: 'granted', current })

    await renderSettings()

    expect(screen.getByRole('button', TURN_OFF)).toHaveAccessibleDescription(
      'Notifications are on for this device.',
    )
    expect(posted()).toEqual([['/api/push/devices', current.toJSON()]])
  })

  it('shows the server’s message when a browser already notified can’t be saved', async () => {
    jest.mocked(fetch).mockResolvedValue(reply(503, UNAVAILABLE))
    fakeBrowser({
      permission: 'granted',
      current: fakeSubscription('https://push.example.com/current'),
    })

    await renderSettings()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      UNAVAILABLE.message,
    )
  })

  it('offers them again when the browser has permission but no subscription', async () => {
    fakeBrowser({ permission: 'granted' })

    await renderSettings()

    expect(screen.getByRole('button', TURN_ON)).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('turns them off: unsubscribes and tells Feast Planner to forget the device', async () => {
    const current = fakeSubscription('https://push.example.com/current')
    fakeBrowser({ permission: 'granted', current })
    await renderSettings()
    jest.mocked(fetch).mockClear().mockResolvedValue(reply(204))

    await userEvent.click(screen.getByRole('button', TURN_OFF))

    expect(await screen.findByRole('button', TURN_ON)).toHaveFocus()
    expect(current.unsubscribe).toHaveBeenCalled()
    expect(fetch).toHaveBeenCalledWith(
      '/api/push/devices',
      expect.objectContaining({
        method: 'DELETE',
        body: JSON.stringify({ endpoint: current.endpoint }),
      }),
    )
  })

  it('turns them off even when Feast Planner can’t be told, as nothing reaches the browser', async () => {
    const current = fakeSubscription('https://push.example.com/current')
    fakeBrowser({ permission: 'granted', current })
    await renderSettings()
    jest.mocked(fetch).mockRejectedValue(new TypeError('Offline'))

    await userEvent.click(screen.getByRole('button', TURN_OFF))

    expect(await screen.findByRole('button', TURN_ON)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('says so when the browser can’t unsubscribe, and stays on', async () => {
    const current = fakeSubscription('https://push.example.com/current')
    current.unsubscribe.mockResolvedValue(false)
    fakeBrowser({ permission: 'granted', current })
    await renderSettings()

    await userEvent.click(screen.getByRole('button', TURN_OFF))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Notifications couldn’t be turned off. Try again.',
    )
    expect(screen.getByRole('button', TURN_OFF)).toBeEnabled()
  })

  it('works out what to say after it mounts, so it hydrates as the server drew it', async () => {
    fakeBrowser({ permission: 'denied' })
    const html = renderToString(<PushSettings />)
    expect(html).toContain('Notifications on this device')
    expect(html).not.toContain('blocked')

    await renderSettings()
    expect(said()).toMatch(/blocked/)
  })
})
