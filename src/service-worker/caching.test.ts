/** @jest-environment node */
import {
  NavigationRequest,
  SITE,
  startWorker,
  stopWorker,
  textOf,
  type TestWorker,
} from './test-worker'

// Expiring what's kept needs IndexedDB, which Serwist tests itself
const mockExpiration = jest.fn()
jest.mock('serwist', () => ({
  ...jest.requireActual('serwist'),
  ExpirationPlugin: class {
    constructor(config: unknown) {
      mockExpiration(config)
    }
  },
}))

const MANIFEST = [{ url: '/offline.html', revision: 'offline-1' }]

// When the server answered, as its Date header says
const SAVED_AT = 'Thu, 19 Nov 2026 15:42:00 GMT'

let worker: TestWorker

// The network answering with `body`, as the server does
const answers = (body: string, init: ResponseInit = {}) =>
  worker.network.mockResolvedValue(
    new Response(body, { headers: { date: SAVED_AT }, ...init }),
  )

const offline = () =>
  worker.network.mockRejectedValue(new TypeError('Failed to fetch'))

// Asks the worker for something on the site, as the app does
const get = (path: string, init?: RequestInit) =>
  worker.request(new Request(`${SITE}${path}`, init))

// Opens a page on the site, as a link does
const opened = (path: string) =>
  worker.request(new NavigationRequest(`${SITE}${path}`))

beforeEach(async () => {
  worker = await startWorker({ manifest: MANIFEST })
  await worker.takeOver()
})

afterEach(() => {
  stopWorker()
  jest.useRealTimers()
})

describe('what the service worker saves', () => {
  it('answers data from the network, and with the last copy, saying it is and when, when that fails', async () => {
    answers('{"recipes":[1]}')
    const fresh = await get('/api/user')
    expect(await fresh?.text()).toBe('{"recipes":[1]}')
    expect(fresh?.headers.has('x-feast-saved-copy')).toBe(false)

    offline()
    const saved = await get('/api/user')

    expect(await saved?.text()).toBe('{"recipes":[1]}')
    expect(saved?.headers.get('date')).toBe(SAVED_AT)
    expect(saved?.headers.get('x-feast-saved-copy')).toBe('1')
  })

  it('shows the last copy when the network takes more than 3 seconds, as on a weak signal', async () => {
    answers('{"list":"saved"}')
    await get('/api/shopping-list?from=2026-11-19&scope=me')
    jest.useFakeTimers()
    worker.network.mockReturnValue(
      new Promise(resolve => {
        setTimeout(() => resolve(new Response('{"list":"late"}')), 10_000)
      }),
    )

    const answer = get('/api/shopping-list?from=2026-11-19&scope=me')
    await jest.advanceTimersByTimeAsync(13_000)

    expect(await textOf(answer)).toBe('{"list":"saved"}')
  })

  it('finds the last copy of the same plan’s list on a later day, and not another plan’s', async () => {
    answers('{"list":"mine"}')
    await get('/api/shopping-list?from=2026-11-19&scope=me')

    offline()
    const nextDay = await get('/api/shopping-list?from=2026-11-20&scope=me')

    expect(await nextDay?.text()).toBe('{"list":"mine"}')
    await expect(
      get('/api/shopping-list?from=2026-11-20&scope=household'),
    ).rejects.toThrow()
  })

  describe('who’s signed in', () => {
    const SESSION = '{"user":{"id":7,"name":"Sam"}}'

    it('is asked of the network each time it’s checked', async () => {
      answers(SESSION)
      await get('/api/auth/session')
      answers('{"user":{"id":7,"name":"Samantha"}}')

      const fresh = await get('/api/auth/session')

      expect(await fresh?.text()).toBe('{"user":{"id":7,"name":"Samantha"}}')
    })

    it('stays signed in when the check can’t reach the network, as on coming back to the app offline', async () => {
      answers(SESSION)
      await get('/api/auth/session')

      offline()
      const saved = await get('/api/auth/session')

      expect(await saved?.text()).toBe(SESSION)
    })

    it('waits for the network however slow it is, rather than show the copy of before', async () => {
      // As a visit signed out saves
      answers('{}')
      await get('/api/auth/session')
      jest.useFakeTimers()
      worker.network.mockReturnValue(
        new Promise(resolve => {
          setTimeout(() => resolve(new Response(SESSION)), 4500)
        }),
      )

      const answer = get('/api/auth/session')
      await jest.advanceTimersByTimeAsync(5000)

      expect(await textOf(answer)).toBe(SESSION)
    })

    it('stays signed out offline once the network said so', async () => {
      answers(SESSION)
      await get('/api/auth/session')
      // As next-auth's check answers once someone signs out
      answers('{}')
      await get('/api/auth/session')

      offline()
      const saved = await get('/api/auth/session')

      expect(await saved?.text()).toBe('{}')
    })
  })

  it('finds this week’s days before today offline on the next day, as of the day before', async () => {
    jest.useFakeTimers({ now: new Date(2026, 10, 19, 18), advanceTimers: true })
    answers('{"meals":["Sun","Mon","Tue","Wed"]}')
    await get('/api/meal-plan?from=2026-11-15&scope=household&to=2026-11-18')

    jest.setSystemTime(new Date(2026, 10, 20, 9))
    offline()
    const nextDay = get(
      '/api/meal-plan?from=2026-11-15&scope=household&to=2026-11-19',
    )

    expect(await textOf(nextDay)).toBe('{"meals":["Sun","Mon","Tue","Wed"]}')
  })

  it.each([
    ['a failed answer', () => answers('Oops', { status: 500 })],
    ['a redirect', () => answers('', { status: 307 })],
  ])('keeps the last copy rather than %s', async (_, failing) => {
    answers('{"household":"The Burrow"}')
    await get('/api/household')
    failing()
    await get('/api/household')

    offline()
    const saved = await get('/api/household')

    expect(await saved?.text()).toBe('{"household":"The Burrow"}')
  })

  it.each([
    ['the rest of the API', '/api/recipe/import', undefined],
    ['changes', '/api/shopping-list/items', { method: 'POST', body: '{}' }],
    ['a change to data it keeps', '/api/shopping-list', { method: 'POST' }],
    ['another site', 'https://other.example.com/api/user', undefined],
  ])('leaves %s to the network, saving nothing', async (_, path, init) => {
    answers('{}')
    const address = path.startsWith('/') ? `${SITE}${path}` : path

    const answer = await worker.request(new Request(address, init))

    expect(answer).toBeUndefined()
    expect(worker.caches.named.get('feast-planner-data')).toBeUndefined()
  })

  describe('pages', () => {
    it('saves each page loaded, and shows the last copy offline', async () => {
      answers('<p>This week</p>')
      await worker.request(new NavigationRequest(`${SITE}/week`))

      offline()
      const saved = await worker.request(new NavigationRequest(`${SITE}/week`))

      expect(await saved?.text()).toBe('<p>This week</p>')
    })

    it('saves a page the app asks for to keep, as for a recipe on the plan', async () => {
      answers('<p>Chili</p>')
      await get('/recipes/12', { headers: { accept: 'text/html' } })

      offline()
      const saved = await worker.request(
        new NavigationRequest(`${SITE}/recipes/12`),
      )

      expect(await saved?.text()).toBe('<p>Chili</p>')
    })

    it('says a page it answers with is the copy saved, as for one the app asks for to save', async () => {
      answers('<p>Chili</p>')
      await get('/recipes/12', { headers: { accept: 'text/html' } })

      offline()
      const saved = await get('/recipes/12', {
        headers: { accept: 'text/html' },
      })

      expect(saved?.headers.get('x-feast-saved-copy')).toBe('1')
    })

    it('keeps a meal’s page once for its meal and plan, which a link to any of its dishes finds offline', async () => {
      answers('<p>Dinner tonight</p>')
      // As the app saves it, with the plan
      await get('/meals/2026-11-25/dinner?plan=me', {
        headers: { accept: 'text/html' },
      })

      offline()

      expect(
        await textOf(
          opened('/meals/2026-11-25/dinner?dish=12&from=week&plan=me'),
        ),
      ).toBe('<p>Dinner tonight</p>')
      // Not the household's plan's meal, which gets the page shown offline
      expect(
        await textOf(opened('/meals/2026-11-25/dinner?dish=12&from=week')),
      ).not.toBe('<p>Dinner tonight</p>')
    })

    it('leaves Next’s requests for a page’s data to fail offline, so it loads the page instead', async () => {
      offline()

      const answer = await get('/week?_rsc=abc', { headers: { rsc: '1' } })

      expect(answer).toBeUndefined()
    })
  })

  it('shows a photo seen before from what’s kept, for a month, the 60 seen last', async () => {
    answers('photo')
    const photo = '/_next/image?url=%2Fchili.jpg&w=640&q=75'
    await get(photo)

    worker.network.mockClear()
    const again = await get(photo)

    expect(await again?.text()).toBe('photo')
    expect(worker.network).not.toHaveBeenCalled()
    expect(mockExpiration).toHaveBeenCalledWith({
      maxEntries: 60,
      maxAgeSeconds: 2_592_000,
      purgeOnQuotaError: true,
    })
  })
})
