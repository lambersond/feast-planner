/** @jest-environment node */
import nextConfig from '../../next.config.mjs'
import {
  NavigationRequest,
  SITE,
  startWorker,
  stopWorker,
  type TestWorker,
} from './test-worker'

const mockSyncShoppingList = jest.fn(async () => {})
jest.mock('./sync-shopping-list', () => ({
  syncShoppingList: () => mockSyncShoppingList(),
}))

// Expiring what's kept needs IndexedDB, which Serwist tests itself
const mockForgetExpiry = jest.fn(async () => {})
jest.mock('serwist', () => ({
  ...jest.requireActual('serwist'),
  ExpirationPlugin: class {},
  CacheExpiration: jest.fn(() => ({ delete: mockForgetExpiry })),
}))

// What the worker's build writes in for it to keep: its offline page, and
// the app's code
const OFFLINE_PAGE = { url: '/offline.html', revision: 'offline-1' }
const APP_CODE = { url: '/_next/static/chunks/app-1.js' }
const MANIFEST = [OFFLINE_PAGE, APP_CODE]

// The cache the worker keeps the app's code in, as Serwist names it
const PRECACHE = `serwist-precache-v2-${SITE}/`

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

// The key the site's notifications are signed with, as a subscription keeps it
const KEY = new Uint8Array([4, 1, 2, 3]).buffer

// A subscription to the site's notifications, as the browser keeps one
function fakeSubscription(endpoint: string, key: ArrayBuffer | null = KEY) {
  return {
    endpoint,
    options: { applicationServerKey: key },
    toJSON: () => ({ endpoint, keys: { p256dh: 'p256dh', auth: 'auth' } }),
  }
}

let worker: TestWorker

beforeEach(async () => {
  interactions = 0
  worker = await startWorker({ manifest: MANIFEST })
  worker.clients.openWindow.mockImplementation(async () => interact())
  worker.registration.pushManager.subscribe.mockResolvedValue(
    fakeSubscription('https://push.example.com/again'),
  )
})

afterEach(stopWorker)

const push = (data: { json: () => unknown } | undefined) =>
  worker.dispatch('push', { data })

const pushed = (message: unknown) => push({ json: () => message })

const INVITATION = {
  title: 'Household invitation',
  body: 'Alex invited you to join The Burrow',
  url: '/household',
}

// What the last notification shown was
function shown() {
  const [title, options] = worker.registration.showNotification.mock.calls.at(
    -1,
  ) as unknown as [string, NotificationOptions]
  return { title, ...options }
}

function click(url: unknown) {
  const notification = { data: { url }, close: jest.fn() }
  interactions = 1
  return {
    notification,
    done: worker.dispatch('notificationclick', { notification }),
  }
}

// What the worker told Feast Planner, as method and body
const told = () =>
  worker.network.mock.calls.map(([url, init]) => {
    expect(url).toBe('/api/push/devices')
    expect(init).toMatchObject({
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
    })
    return [init?.method, JSON.parse(String(init?.body))]
  })

// A page load, as the browser asks the worker for it
const pageLoad = (path = '/week') => new NavigationRequest(`${SITE}${path}`)

describe('the service worker', () => {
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

    const [first, second, joined] = worker.registration.showNotification.mock
      .calls as unknown as [string, NotificationOptions][]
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
    expect(worker.registration.showNotification).toHaveBeenCalledTimes(3)
    expect(shown().title).toBe('Feast Planner')
  })

  it('closes a tapped notification and focuses a window already on its page', async () => {
    const elsewhere = fakeWindow(`${SITE}/plan`)
    const there = fakeWindow(`${SITE}/household`)
    worker.clients.matchAll.mockResolvedValue([elsewhere, there])

    const { notification, done } = click(`${SITE}/household`)
    await done

    expect(notification.close).toHaveBeenCalled()
    expect(worker.clients.matchAll).toHaveBeenCalledWith({
      type: 'window',
      includeUncontrolled: true,
    })
    expect(there.focus).toHaveBeenCalled()
    expect(there.navigate).not.toHaveBeenCalled()
    expect(elsewhere.focus).not.toHaveBeenCalled()
    expect(worker.clients.openWindow).not.toHaveBeenCalled()
  })

  it('sends an open window of the site to the page, then focuses it', async () => {
    const open = fakeWindow(`${SITE}/plan`)
    worker.clients.matchAll.mockResolvedValue([open])

    await click(`${SITE}/household`).done

    expect(open.navigate).toHaveBeenCalledWith(`${SITE}/household`)
    expect(open.focus).toHaveBeenCalled()
    expect(open.navigate.mock.invocationCallOrder[0]).toBeLessThan(
      open.focus.mock.invocationCallOrder[0],
    )
    expect(worker.clients.openWindow).not.toHaveBeenCalled()
  })

  it('opens a window on the page when none is open', async () => {
    await click(`${SITE}/household`).done

    expect(worker.clients.openWindow).toHaveBeenCalledWith(`${SITE}/household`)
  })

  it('opens a new window when the open one can’t be sent to the page', async () => {
    // As for a window the worker doesn't control, such as one reloaded
    // past it with Shift+Reload
    const open = fakeWindow(`${SITE}/plan`)
    open.navigate.mockRejectedValue(new TypeError('Not controlled'))
    worker.clients.matchAll.mockResolvedValue([open])

    // The tap is still there to open it with
    await expect(click(`${SITE}/household`).done).resolves.toEqual([])

    expect(worker.clients.openWindow).toHaveBeenCalledWith(`${SITE}/household`)
  })

  it('opens a new window when the open one went somewhere it can’t focus', async () => {
    const open = fakeWindow(`${SITE}/plan`)
    // As navigate() says of a page on another site
    // eslint-disable-next-line unicorn/no-null -- as browsers give it
    open.navigate.mockResolvedValue(null)
    worker.clients.matchAll.mockResolvedValue([open])

    await click(`${SITE}/household`).done

    expect(open.focus).not.toHaveBeenCalled()
    expect(worker.clients.openWindow).toHaveBeenCalledWith(`${SITE}/household`)
  })

  it('opens only pages of this site when tapped', async () => {
    await click('https://evil.example.com/').done

    expect(worker.clients.openWindow).toHaveBeenCalledWith(`${SITE}/`)
  })

  describe('when the push service replaces the subscription', () => {
    const OLD = 'https://push.example.com/old'

    it('saves the new one the browser made, and forgets the old one', async () => {
      const replaced = fakeSubscription('https://push.example.com/new')

      await worker.dispatch('pushsubscriptionchange', {
        oldSubscription: fakeSubscription(OLD),
        newSubscription: replaced,
      })

      expect(worker.registration.pushManager.subscribe).not.toHaveBeenCalled()
      expect(told()).toEqual([
        ['POST', replaced.toJSON()],
        ['DELETE', { endpoint: OLD }],
      ])
    })

    it('subscribes again with the key the old one used, when the browser hasn’t', async () => {
      // As Firefox does when its push service resets subscriptions
      await worker.dispatch('pushsubscriptionchange', {
        oldSubscription: fakeSubscription(OLD),
        // eslint-disable-next-line unicorn/no-null -- as browsers give it
        newSubscription: null,
      })

      expect(worker.registration.pushManager.subscribe).toHaveBeenCalledWith({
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
        await worker.dispatch('pushsubscriptionchange', {
          // eslint-disable-next-line unicorn/no-null -- as browsers give them
          oldSubscription: oldSubscription() ?? null,
          // eslint-disable-next-line unicorn/no-null -- as above
          newSubscription: null,
        })

        expect(worker.registration.pushManager.subscribe).not.toHaveBeenCalled()
        expect(worker.network).not.toHaveBeenCalled()
      },
    )
  })

  it('takes over as soon as it’s installed, on every open page', async () => {
    expect(worker.skipWaiting).toHaveBeenCalled()

    await worker.takeOver()

    expect(worker.clients.claim).toHaveBeenCalled()
  })

  it('keeps the offline page and the app’s code when it’s installed, fresh from the network', async () => {
    await worker.dispatch('install')

    // By address, how each was asked for: the offline page past the
    // browser's cache, and the code, whose address changes with it, as is
    const asked = Object.fromEntries(
      worker.network.mock.calls.map(([request]) => {
        const { url, cache } = request as Request
        return [url, cache]
      }),
    )
    expect(asked).toEqual({
      [`${SITE}/offline.html`]: 'reload',
      [`${SITE}/_next/static/chunks/app-1.js`]: 'default',
    })
    const precache = await worker.caches.open(PRECACHE)
    const kept = await precache.texts()
    expect(kept).toEqual({
      [`${SITE}/offline.html?__WB_REVISION__=offline-1`]: `${SITE}/offline.html`,
      [`${SITE}/_next/static/chunks/app-1.js`]: `${SITE}/_next/static/chunks/app-1.js`,
    })
  })

  it('doesn’t install without the app’s code, leaving the last version in charge', async () => {
    // As when the connection drops just then; the browser tries again on
    // the next visit
    worker.network.mockRejectedValue(new TypeError('Failed to fetch'))

    expect(await worker.dispatch('install')).not.toEqual([])
  })

  it('deletes the page the worker before it kept once it takes over', async () => {
    const old = await worker.caches.open('feast-planner-offline-v1')
    await old.put(`${SITE}/offline.html`, new Response('Old offline page'))

    await worker.takeOver()

    expect(await worker.caches.keys()).not.toContain('feast-planner-offline-v1')
  })

  it('has the browser start loading pages as the worker starts, where it can', async () => {
    await worker.dispatch('activate')
    expect(worker.registration.navigationPreload?.enable).toHaveBeenCalled()

    // As in Safari before 15.4 and Firefox before 99
    stopWorker()
    worker = await startWorker({ manifest: MANIFEST, navigationPreload: false })
    await expect(worker.dispatch('activate')).resolves.toEqual([])
    expect(worker.clients.claim).toHaveBeenCalled()
  })

  describe('when a page loads', () => {
    beforeEach(() => worker.takeOver())

    it('loads it from the network', async () => {
      const answer = await worker.request(pageLoad())

      expect(await answer?.text()).toBe(`${SITE}/week`)
    })

    it('uses the page the browser started loading as the worker started', async () => {
      worker.network.mockClear()
      const preloaded = new Response('Preloaded')

      const answer = await worker.request(
        pageLoad(),
        Promise.resolve(preloaded),
      )

      expect(await answer?.text()).toBe('Preloaded')
      expect(worker.network).not.toHaveBeenCalled()
    })

    it('uses the page the browser started loading for one it doesn’t save, as signing in with Google comes back to', async () => {
      // Left to the browser, it loads the page again, and Google's one-time
      // code, used by the first load, fails the second
      worker.network.mockClear()
      const preloaded = new Response('Signed in')

      const answer = await worker.request(
        pageLoad('/api/auth/callback/google?code=c&state=s'),
        Promise.resolve(preloaded),
      )

      expect(await answer?.text()).toBe('Signed in')
      expect(worker.network).not.toHaveBeenCalled()
    })

    it('shows the offline page for a page that can’t load and wasn’t saved', async () => {
      worker.network.mockRejectedValue(new TypeError('Failed to fetch'))

      const answer = await worker.request(pageLoad('/never-seen'))

      expect(await answer?.text()).toBe(`${SITE}/offline.html`)
    })

    it('shows a page that loads with an error as it is', async () => {
      worker.network.mockResolvedValue(new Response('Oops', { status: 500 }))

      const answer = await worker.request(pageLoad())

      expect(answer?.status).toBe(500)
    })

    it('leaves the browser to say it’s offline when the offline page isn’t kept', async () => {
      // As when the browser's cleared the site's data
      await worker.caches.delete(PRECACHE)
      worker.network.mockRejectedValue(new TypeError('Failed to fetch'))

      await expect(worker.request(pageLoad('/never-seen'))).rejects.toThrow()
    })
  })

  describe('when a new version is installed', () => {
    const NEXT_CODE = { url: '/_next/static/chunks/app-2.js' }
    const SHARED_CODE = {
      url: '/_next/static/chunks/shared.js',
    }

    it('keeps the last version’s code, for pages saved under it, or still open from it', async () => {
      stopWorker()
      worker = await startWorker({
        manifest: [OFFLINE_PAGE, APP_CODE, SHARED_CODE],
      })
      await worker.takeOver()

      stopWorker()
      worker = await startWorker({
        manifest: [OFFLINE_PAGE, NEXT_CODE, SHARED_CODE],
        caches: worker.caches,
      })
      await worker.takeOver()

      const previous = await worker.caches.open('feast-planner-previous-code')
      expect(Object.keys(await previous.texts())).toEqual([
        `${SITE}/_next/static/chunks/app-1.js`,
      ])
      // Offline, a page from the last version still gets its code
      worker.network.mockRejectedValue(new TypeError('Failed to fetch'))
      const old = await worker.request(new Request(`${SITE}${APP_CODE.url}`))
      expect(await old?.text()).toBe(`${SITE}/_next/static/chunks/app-1.js`)
    })
  })

  it('sends the shopping list’s changes when Background Sync says the connection’s back', async () => {
    await worker.dispatch('sync', { tag: 'shopping-list' })
    expect(mockSyncShoppingList).toHaveBeenCalledTimes(1)

    await worker.dispatch('sync', { tag: 'something-else' })
    expect(mockSyncShoppingList).toHaveBeenCalledTimes(1)
  })

  it('forgets what it noted of the person’s copies when the app asks, leaving what’s saved since', async () => {
    await worker.takeOver()
    // As the app deletes the copies, then whoever signed in's is saved
    await worker.request(new Request(`${SITE}/api/auth/session`))

    await worker.dispatch('message', { data: { type: 'forget-saved' } })

    expect(mockForgetExpiry).toHaveBeenCalledTimes(3)
    expect(await worker.caches.keys()).toContain('feast-planner-data')
  })

  it('is served fresh, and allowed only this site, as the PWA guide says', async () => {
    const rules = await nextConfig.headers?.()
    const served = rules?.find(({ source }) => source === '/sw.js')

    expect(served?.headers).toEqual([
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
