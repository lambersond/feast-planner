/** @jest-environment node */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import nextConfig from '../../next.config.mjs'

const SITE = 'https://www.feastplanner.app'

type Listener = (event: any) => void

type FakeWindow = {
  url: string
  focus: jest.Mock
  navigate: jest.Mock
}

// What a tap on a notification lets the worker do: focus a window, or open
// one, once, as Chrome and Firefox allow. Sending a window to a page needs
// no tap.
let interactions = 0

function interact() {
  if (interactions === 0) {
    throw new DOMException(
      'Not allowed to open a window.',
      'InvalidAccessError',
    )
  }
  interactions -= 1
}

// A window of the site, as the service worker sees it
function fakeWindow(url: string): FakeWindow {
  const window: FakeWindow = {
    url,
    focus: jest.fn(async () => {
      interact()
      return window
    }),
    navigate: jest.fn(async (to: string) => {
      window.url = to
      return window
    }),
  }
  return window
}

type FakeSubscription = {
  endpoint: string
  options: { applicationServerKey: ArrayBuffer | null }
  toJSON: () => unknown
}

// A subscription to the site's notifications, as the browser keeps one
function fakeSubscription(
  endpoint: string,
  key: ArrayBuffer | null = KEY,
): FakeSubscription {
  return {
    endpoint,
    options: { applicationServerKey: key },
    toJSON: () => ({ endpoint, keys: { p256dh: 'p256dh', auth: 'auth' } }),
  }
}

// The key the site's notifications are signed with, as a subscription keeps it
const KEY = new Uint8Array([4, 1, 2, 3]).buffer

let on: Record<string, Listener>
let self: {
  location: { origin: string }
  registration: {
    showNotification: jest.Mock
    pushManager: { subscribe: jest.Mock }
  }
  clients: { matchAll: jest.Mock; openWindow: jest.Mock; claim: jest.Mock }
  fetch: jest.Mock
  skipWaiting: jest.Mock
  addEventListener: (type: string, listener: Listener) => void
  URL: typeof URL
}

// Runs public/sw.js as a browser does, with `self` as its global scope
function startWorker() {
  on = {}
  interactions = 0
  self = {
    location: { origin: SITE },
    registration: {
      showNotification: jest.fn(async () => {}),
      pushManager: {
        subscribe: jest.fn(async () =>
          fakeSubscription('https://push.example.com/again'),
        ),
      },
    },
    clients: {
      matchAll: jest.fn(async () => []),
      openWindow: jest.fn(async () => {
        interact()
      }),
      claim: jest.fn(async () => {}),
    },
    fetch: jest.fn(async () => ({ ok: true, status: 201 })),
    skipWaiting: jest.fn(async () => {}),
    addEventListener: (type, listener) => {
      on[type] = listener
    },
    URL,
  }
  const source = readFileSync(path.resolve('public/sw.js'), 'utf8')
  vm.runInContext(source, vm.createContext(self))
}

// Sends the worker an event, and waits for what it said to wait for
async function dispatch(type: string, event: Record<string, unknown> = {}) {
  const waited: Promise<unknown>[] = []
  on[type]({
    ...event,
    waitUntil: (promise: Promise<unknown>) => waited.push(promise),
  })
  await Promise.all(waited)
}

const push = (data: { json: () => unknown } | undefined) =>
  dispatch('push', { data })

const pushed = (message: unknown) => push({ json: () => message })

const INVITATION = {
  title: 'Household invitation',
  body: 'Alex invited you to join The Burrow',
  url: '/household',
}

// What the last notification shown was
function shown() {
  const [title, options] = self.registration.showNotification.mock.calls.at(-1)
  return { title, ...options }
}

function click(url: unknown) {
  const notification = { data: { url }, close: jest.fn() }
  interactions = 1
  return { notification, done: dispatch('notificationclick', { notification }) }
}

// What the worker told Feast Planner, as method and body
const told = () =>
  self.fetch.mock.calls.map(([url, init]) => {
    expect(url).toBe('/api/push/devices')
    expect(init).toMatchObject({
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
    })
    return [init.method, JSON.parse(init.body)]
  })

beforeEach(startWorker)

describe('public/sw.js', () => {
  it('shows a notification Feast Planner sends, with its icons and page', async () => {
    await pushed(INVITATION)

    expect(shown()).toEqual({
      title: 'Household invitation',
      body: 'Alex invited you to join The Burrow',
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-72.png',
      tag: 'Household invitation',
      renotify: true,
      data: { url: `${SITE}/household` },
    })
  })

  it('replaces a notification with a second of the same kind, and not another kind', async () => {
    await pushed(INVITATION)
    await pushed({
      ...INVITATION,
      body: 'Sam invited you to join their household',
    })
    await pushed({
      title: 'New household member',
      body: 'Jo joined your household',
      url: '/household',
    })

    const [first, second, joined] =
      self.registration.showNotification.mock.calls
    expect(second[1].tag).toBe(first[1].tag)
    expect(joined[1].tag).not.toBe(first[1].tag)
  })

  it.each([
    ['another site', 'https://evil.example.com/household'],
    ['another site, without its scheme', '//evil.example.com/household'],
    ['a script', 'javascript:alert(1)'],
    ['no page', undefined],
  ])('opens the home page for %s', async (_, url) => {
    await pushed({ ...INVITATION, url })
    expect(shown().data).toEqual({ url: `${SITE}/` })
  })

  it('still shows something for a push that isn’t a Feast Planner notification', async () => {
    // Browsers stop delivering to a site that shows nothing for a push
    await push({
      json: () => {
        throw new SyntaxError('Not JSON')
      },
    })
    expect(shown()).toMatchObject({
      title: 'Feast Planner',
      body: '',
      data: { url: `${SITE}/` },
    })

    await push(undefined)
    await pushed({ body: 'No title' })
    expect(self.registration.showNotification).toHaveBeenCalledTimes(3)
    expect(shown().title).toBe('Feast Planner')
  })

  it('closes a tapped notification and focuses a window already on its page', async () => {
    const elsewhere = fakeWindow(`${SITE}/plan`)
    const there = fakeWindow(`${SITE}/household`)
    self.clients.matchAll.mockResolvedValue([elsewhere, there])

    const { notification, done } = click(`${SITE}/household`)
    await done

    expect(notification.close).toHaveBeenCalled()
    expect(self.clients.matchAll).toHaveBeenCalledWith({
      type: 'window',
      includeUncontrolled: true,
    })
    expect(there.focus).toHaveBeenCalled()
    expect(there.navigate).not.toHaveBeenCalled()
    expect(elsewhere.focus).not.toHaveBeenCalled()
    expect(self.clients.openWindow).not.toHaveBeenCalled()
  })

  it('sends an open window of the site to the page, then focuses it', async () => {
    const open = fakeWindow(`${SITE}/plan`)
    self.clients.matchAll.mockResolvedValue([open])

    await click(`${SITE}/household`).done

    expect(open.navigate).toHaveBeenCalledWith(`${SITE}/household`)
    expect(open.focus).toHaveBeenCalled()
    expect(open.navigate.mock.invocationCallOrder[0]).toBeLessThan(
      open.focus.mock.invocationCallOrder[0],
    )
    expect(self.clients.openWindow).not.toHaveBeenCalled()
  })

  it('opens a window on the page when none is open', async () => {
    await click(`${SITE}/household`).done

    expect(self.clients.openWindow).toHaveBeenCalledWith(`${SITE}/household`)
  })

  it('opens a new window when the open one can’t be sent to the page', async () => {
    // As for a window the worker doesn't control, such as one reloaded
    // past it with Shift+Reload
    const open = fakeWindow(`${SITE}/plan`)
    open.navigate.mockRejectedValue(new TypeError('Not controlled'))
    self.clients.matchAll.mockResolvedValue([open])

    // The tap is still there to open it with
    await expect(click(`${SITE}/household`).done).resolves.toBeUndefined()

    expect(self.clients.openWindow).toHaveBeenCalledWith(`${SITE}/household`)
  })

  it('opens a new window when the open one went somewhere it can’t focus', async () => {
    const open = fakeWindow(`${SITE}/plan`)
    // As navigate() says of a page on another site
    // eslint-disable-next-line unicorn/no-null -- as browsers give it
    open.navigate.mockResolvedValue(null)
    self.clients.matchAll.mockResolvedValue([open])

    await click(`${SITE}/household`).done

    expect(open.focus).not.toHaveBeenCalled()
    expect(self.clients.openWindow).toHaveBeenCalledWith(`${SITE}/household`)
  })

  it('opens only pages of this site when tapped', async () => {
    await click('https://evil.example.com/').done

    expect(self.clients.openWindow).toHaveBeenCalledWith(`${SITE}/`)
  })

  describe('when the push service replaces the subscription', () => {
    const OLD = 'https://push.example.com/old'

    it('saves the new one the browser made, and forgets the old one', async () => {
      const replaced = fakeSubscription('https://push.example.com/new')

      await dispatch('pushsubscriptionchange', {
        oldSubscription: fakeSubscription(OLD),
        newSubscription: replaced,
      })

      expect(self.registration.pushManager.subscribe).not.toHaveBeenCalled()
      expect(told()).toEqual([
        ['POST', replaced.toJSON()],
        ['DELETE', { endpoint: OLD }],
      ])
    })

    it('subscribes again with the key the old one used, when the browser hasn’t', async () => {
      // As Firefox does when its push service resets subscriptions
      await dispatch('pushsubscriptionchange', {
        oldSubscription: fakeSubscription(OLD),
        // eslint-disable-next-line unicorn/no-null -- as browsers give it
        newSubscription: null,
      })

      expect(self.registration.pushManager.subscribe).toHaveBeenCalledWith({
        userVisibleOnly: true,
        applicationServerKey: KEY,
      })
      expect(told()).toEqual([
        ['POST', fakeSubscription('https://push.example.com/again').toJSON()],
        ['DELETE', { endpoint: OLD }],
      ])
    })

    it.each([
      // eslint-disable-next-line unicorn/no-null -- as browsers give one made without a key
      ['an old one made without a key', () => fakeSubscription(OLD, null)],
      ['no old one', () => {}],
    ])(
      'does nothing with %s to subscribe again from',
      async (_, oldSubscription) => {
        await dispatch('pushsubscriptionchange', {
          // eslint-disable-next-line unicorn/no-null -- as browsers give them
          oldSubscription: oldSubscription() ?? null,
          // eslint-disable-next-line unicorn/no-null -- as above
          newSubscription: null,
        })

        expect(self.registration.pushManager.subscribe).not.toHaveBeenCalled()
        expect(self.fetch).not.toHaveBeenCalled()
      },
    )
  })

  it('takes over as soon as it’s installed, as it keeps nothing', async () => {
    await dispatch('install')
    expect(self.skipWaiting).toHaveBeenCalled()

    await dispatch('activate')
    expect(self.clients.claim).toHaveBeenCalled()
  })

  it('is served fresh, and allowed only this site, as the PWA guide says', async () => {
    const rules = await nextConfig.headers?.()
    const worker = rules?.find(({ source }) => source === '/sw.js')

    expect(worker?.headers).toEqual([
      {
        key: 'Content-Type',
        value: 'application/javascript; charset=utf-8',
      },
      { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
      {
        key: 'Content-Security-Policy',
        value: "default-src 'self'; script-src 'self'",
      },
    ])
  })
})
