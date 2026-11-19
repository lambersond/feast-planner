/**
 * For the worker's tests: runs src/service-worker/sw.ts as a browser does,
 * with the global scope a service worker has, the browser's caches kept in
 * memory, and the network a mock. Requests and responses are Node's own.
 */
export const SITE = 'https://www.feastplanner.app'

type Listener = (event: any) => void

const urlOf = (query: RequestInfo | URL) =>
  new URL(query instanceof Request ? query.url : String(query), SITE).href

const withoutSearch = (url: string) => url.split('?', 1)[0]

/** A cache of the browser's, as a worker sees one. */
export class FakeCache {
  readonly entries = new Map<string, { request: Request; response: Response }>()

  private lookUp(query: RequestInfo | URL, options?: CacheQueryOptions) {
    const url = urlOf(query)
    if (!options?.ignoreSearch) {
      const entry = this.entries.get(url)
      return entry ? [entry] : []
    }
    return [...this.entries.values()].filter(
      entry => withoutSearch(entry.request.url) === withoutSearch(url),
    )
  }

  async match(query: RequestInfo | URL, options?: CacheQueryOptions) {
    return this.lookUp(query, options)[0]?.response.clone()
  }

  async put(query: RequestInfo | URL, response: Response) {
    const request = query instanceof Request ? query : new Request(urlOf(query))
    this.entries.set(request.url, { request, response })
  }

  async keys(query?: RequestInfo | URL, options?: CacheQueryOptions) {
    const entries = query
      ? this.lookUp(query, options)
      : [...this.entries.values()]
    return entries.map(({ request }) => request)
  }

  async delete(query: RequestInfo | URL) {
    return this.entries.delete(urlOf(query))
  }

  /** What's kept, by address, as text. */
  async texts() {
    const texts: Record<string, string> = {}
    for (const [url, { response }] of this.entries) {
      texts[url] = await response.clone().text()
    }
    return texts
  }
}

/** The browser's caches for the site, as a worker sees them. */
export class FakeCaches {
  readonly named = new Map<string, FakeCache>()

  async open(name: string) {
    const cache = this.named.get(name) ?? new FakeCache()
    this.named.set(name, cache)
    return cache
  }

  async has(name: string) {
    return this.named.has(name)
  }

  async keys() {
    return [...this.named.keys()]
  }

  async delete(name: string) {
    return this.named.delete(name)
  }

  async match(
    query: RequestInfo | URL,
    { cacheName, ...options }: MultiCacheQueryOptions = {},
  ) {
    const caches = cacheName
      ? [this.named.get(cacheName)]
      : [...this.named.values()]
    for (const cache of caches) {
      const response = await cache?.match(query, options)
      if (response) return response
    }
  }
}

/** A page load, as a browser asks a worker for one. */
export class NavigationRequest extends Request {
  get mode(): RequestMode {
    return 'navigate'
  }
}

// What the worker's waiting on, for each event it's sent
let waiting: Promise<unknown>[] = []

/** The fetch event a browser sends a worker. */
class FakeFetchEvent extends Event {
  readonly request: Request
  readonly preloadResponse: Promise<Response | undefined>
  readonly clientId = ''
  readonly resultingClientId = ''
  answer?: Promise<Response>

  constructor(
    request: Request,
    preloadResponse: Promise<Response | undefined> = Promise.resolve(undefined),
  ) {
    super('fetch')
    this.request = request
    this.preloadResponse = preloadResponse
  }

  respondWith(answer: Promise<Response>) {
    this.answer = answer
  }

  waitUntil(promise: Promise<unknown>) {
    waiting.push(promise)
  }
}

/**
 * Waits for all the worker said to wait for, including what that adds, and
 * says why any of it failed.
 */
async function settle() {
  const failures: unknown[] = []
  while (waiting.length > 0) {
    const now = waiting
    waiting = []
    for (const outcome of await Promise.allSettled(now)) {
      if (outcome.status === 'rejected') failures.push(outcome.reason)
    }
  }
  return failures
}

const GLOBALS = [
  'self',
  'addEventListener',
  'registration',
  'clients',
  'caches',
  'skipWaiting',
  'location',
  'FetchEvent',
  '__SW_MANIFEST',
] as const

// Node's own, which the worker's mock network stands in for
const nodeFetch = globalThis.fetch

// Built for production, as the worker is, without Serwist's checks and
// logs for development
let builtFor: jest.ReplaceProperty<string | undefined> | undefined

/**
 * A precache entry, as the worker's build writes them in: without a
 * revision for code whose address changes with it.
 */
type ManifestEntry = { url: string; revision?: string }

/** The address a request is for, as the network sees it. */
export const addressOf = (request: Request | string) =>
  new URL(typeof request === 'string' ? request : request.url, SITE).href

/**
 * Starts the worker, as a browser does, with `manifest` as what its build
 * wrote in for it to keep, the caches an earlier version left, if any, and
 * navigation preload unless the browser has none. The network answers each
 * request with its address until told otherwise. Stop it with `stopWorker`.
 */
export async function startWorker({
  manifest = [] as ManifestEntry[],
  caches = new FakeCaches(),
  navigationPreload = true,
} = {}) {
  const listeners: Record<string, Listener[]> = {}
  const network = jest.fn<Promise<Response>, [Request | string, RequestInit?]>(
    async request => new Response(addressOf(request)),
  )
  const registration = {
    scope: `${SITE}/`,
    showNotification: jest.fn(async () => {}),
    pushManager: { subscribe: jest.fn() },
    navigationPreload: navigationPreload
      ? { enable: jest.fn(async () => {}) }
      : undefined,
  }
  const clients = {
    matchAll: jest.fn(async () => [] as unknown[]),
    openWindow: jest.fn(async () => {}),
    claim: jest.fn(async () => {}),
    get: jest.fn(async () => {}),
  }
  const scope = {
    addEventListener: (type: string, listener: Listener) => {
      listeners[type] = [...(listeners[type] ?? []), listener]
    },
    registration,
    clients,
    caches,
    skipWaiting: jest.fn(async () => {}),
    location: new URL(`${SITE}/`),
    FetchEvent: FakeFetchEvent,
    __SW_MANIFEST: manifest,
    fetch: network,
  }
  Object.assign(globalThis, scope, { self: globalThis })
  waiting = []
  builtFor = jest.replaceProperty(process.env, 'NODE_ENV', 'production')

  await jest.isolateModulesAsync(async () => {
    await import('./sw')
  })

  /**
   * Sends the worker an event, and waits for what it said to wait for.
   * Returns why any of that failed, as a browser would see it.
   */
  const dispatch = async (type: string, event: object = {}) => {
    const sent = {
      type,
      ...event,
      waitUntil: (promise: Promise<unknown>) => waiting.push(promise),
    }
    for (const listener of listeners[type] ?? []) listener(sent)
    return settle()
  }

  /**
   * Asks the worker for something, as the browser does: what it answered,
   * or undefined when it leaves it to the network, once it's done with it.
   */
  const request = async (
    asked: Request,
    preloadResponse?: Promise<Response | undefined>,
  ) => {
    const event = new FakeFetchEvent(asked, preloadResponse)
    for (const listener of listeners.fetch ?? []) listener(event)
    const answer = await event.answer
    await settle()
    return answer
  }

  return {
    listeners,
    caches,
    network,
    registration,
    clients,
    skipWaiting: scope.skipWaiting,
    dispatch,
    request,
    /** Installs the worker and has it take over, as a browser does. */
    async takeOver() {
      await dispatch('install')
      await dispatch('activate')
    },
  }
}

/** The text of what the worker answered, if it answered. */
export async function textOf(answer: Promise<Response | undefined>) {
  const response = await answer
  return response?.text()
}

/** Takes away what `startWorker` gave the global scope. */
export function stopWorker() {
  for (const name of GLOBALS) Reflect.deleteProperty(globalThis, name)
  globalThis.fetch = nodeFetch
  builtFor?.restore()
}

export type TestWorker = Awaited<ReturnType<typeof startWorker>>
