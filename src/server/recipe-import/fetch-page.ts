import 'server-only'
import { lookup as dnsLookup, type LookupAddress } from 'node:dns'
import { isIP, type LookupFunction } from 'node:net'
import { Agent, fetch, type Response } from 'undici'
import { isPublicAddress } from './ip-guard'
import { SITE_URL } from '@/constants'

export type PageFetchErrorCode =
  | 'INVALID_URL'
  | 'BLOCKED_ADDRESS'
  | 'TIMEOUT'
  | 'HTTP_ERROR'
  /** The site turned the import away, as some do with apps and crawlers. */
  | 'REFUSED'
  | 'NOT_HTML'
  | 'TOO_LARGE'
  | 'TOO_MANY_REDIRECTS'
  | 'FETCH_FAILED'

type PageFetchErrorOptions = {
  /**
   * Whether the person's browser may still get the page, as when the site
   * was slow or turned the server away, so it can be saved from there.
   */
  browserMayReach?: boolean
}

export class PageFetchError extends Error {
  readonly browserMayReach: boolean

  constructor(
    readonly code: PageFetchErrorCode,
    message: string,
    { browserMayReach = false }: PageFetchErrorOptions = {},
  ) {
    super(message)
    this.name = 'PageFetchError'
    this.browserMayReach = browserMayReach
  }
}

export type FetchedPage = { html: string; url: URL }

export type FetchPage = (url: string) => Promise<FetchedPage>

type PageFetcherOptions = {
  /** Which resolved addresses may be contacted. Tests widen this to loopback. */
  isAllowedAddress?: (address: string) => boolean
  /** Ports that may be used, as they appear in a URL ('' is the default). */
  allowedPorts?: string[]
  timeoutMs?: number
  maxBytes?: number
  maxRedirects?: number
}

const REDIRECTS = new Set([301, 302, 303, 307, 308])

// Sites refusing the import. 402 is how some turn away apps and crawlers that
// haven't paid.
const REFUSALS = new Set([401, 402, 403])

// A site that turns the server away, limits it, or is down or slow for it
// (as with Cloudflare's 52x errors) may still show a browser the page. A
// page that's missing, or a request it won't take, fails there too.
const browserMayGet = (status: number) =>
  REFUSALS.has(status) || status === 429 || status >= 500

// A browser may get what was too slow, too big or redirected too often here
const BROWSER_MAY_REACH = { browserMayReach: true }

const HEADERS = {
  'User-Agent': `Mozilla/5.0 (compatible; FeastPlanner/1.0; +${SITE_URL})`,
  Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
}

const BLOCKED_MESSAGE =
  "That link points to a private network address, so it can't be imported."

class BlockedAddressError extends Error {
  readonly code = 'EBLOCKED'
}

/**
 * A DNS lookup that refuses to connect when any address a hostname resolves
 * to is private. Checking at connect time, rather than before the request,
 * also covers redirects and DNS rebinding.
 */
function guardedLookup(isAllowed: (address: string) => boolean) {
  const lookup = (
    hostname: string,
    options: { all?: boolean },
    callback: (
      error: NodeJS.ErrnoException | undefined,
      address: string | LookupAddress[],
      family?: number,
    ) => void,
  ) => {
    dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
      if (error) return callback(error, '')
      if (
        addresses.length === 0 ||
        addresses.some(({ address }) => !isAllowed(address))
      ) {
        return callback(new BlockedAddressError(BLOCKED_MESSAGE), '')
      }
      if (options.all) return callback(undefined, addresses)
      callback(undefined, addresses[0].address, addresses[0].family)
    })
  }
  return lookup as unknown as LookupFunction
}

function parseUrl(input: string, allowedPorts: string[]): URL {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    throw new PageFetchError(
      'INVALID_URL',
      "That doesn't look like a link. Paste a web address that starts with https://.",
    )
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new PageFetchError(
      'INVALID_URL',
      'Only http:// and https:// links can be imported.',
    )
  }
  if (!allowedPorts.includes(url.port)) {
    throw new PageFetchError(
      'INVALID_URL',
      'Only links on standard web ports can be imported.',
    )
  }
  if (url.username || url.password) {
    throw new PageFetchError(
      'INVALID_URL',
      "Links with a username or password can't be imported.",
    )
  }
  return url
}

function messageForStatus(status: number, url: URL) {
  const site = url.hostname.replace(/^www\./, '')
  if (REFUSALS.has(status)) {
    return `${site} blocked the import (HTTP ${status}). Some sites don't allow it.`
  }
  if (status === 404 || status === 410) {
    return `That page wasn't found on ${site} (HTTP ${status}).`
  }
  if (status === 429) {
    return `${site} is limiting requests right now. Try again in a minute.`
  }
  if (status >= 500) {
    return `${site} had a problem (HTTP ${status}). Try again later.`
  }
  return `${site} returned an unexpected response (HTTP ${status}).`
}

function toFetchError(error: unknown, signal: AbortSignal, url: URL) {
  if (error instanceof PageFetchError) return error
  if (signal.aborted) {
    return new PageFetchError(
      'TIMEOUT',
      `${url.hostname} took too long to respond. Try again in a moment.`,
      BROWSER_MAY_REACH,
    )
  }

  const cause = (error as { cause?: { code?: string } })?.cause
  if (cause instanceof BlockedAddressError || cause?.code === 'EBLOCKED') {
    return new PageFetchError('BLOCKED_ADDRESS', BLOCKED_MESSAGE)
  }
  // A browser can't find a host that doesn't exist either
  if (cause?.code === 'ENOTFOUND') {
    return new PageFetchError(
      'FETCH_FAILED',
      `We couldn't find ${url.hostname}. Check the link and try again.`,
    )
  }
  return new PageFetchError(
    'FETCH_FAILED',
    `We couldn't reach ${url.hostname}. Check the link and try again.`,
    // Nor one whose name couldn't be looked up. Anything else, such as a
    // site dropping connections from servers, may still load in a browser.
    { browserMayReach: cause?.code !== 'EAI_AGAIN' },
  )
}

async function readText(response: Response, maxBytes: number) {
  const chunks: Uint8Array[] = []
  let size = 0

  if (response.body) {
    for await (const chunk of response.body) {
      size += chunk.byteLength
      if (size > maxBytes) {
        throw new PageFetchError(
          'TOO_LARGE',
          'That page is too large to import.',
          BROWSER_MAY_REACH,
        )
      }
      chunks.push(chunk)
    }
  }

  const charset = /charset=([^;]+)/i
    .exec(response.headers.get('content-type') ?? '')?.[1]
    ?.trim()
    .replaceAll('"', '')
  // TextDecoder defaults to UTF-8 when the page doesn't name a charset
  let decoder: TextDecoder
  try {
    decoder = new TextDecoder(charset || undefined)
  } catch {
    decoder = new TextDecoder()
  }
  return decoder.decode(Buffer.concat(chunks))
}

/**
 * Creates a fetcher for user-supplied recipe links. It only talks to public
 * addresses on standard ports, re-checks every redirect, and caps time and
 * size, so the import endpoint can't be used to probe internal services.
 */
export function createPageFetcher({
  isAllowedAddress = isPublicAddress,
  allowedPorts = ['', '80', '443'],
  timeoutMs = 10_000,
  maxBytes = 5 * 1024 * 1024,
  maxRedirects = 5,
}: PageFetcherOptions = {}): FetchPage {
  const agent = new Agent({
    connect: { lookup: guardedLookup(isAllowedAddress) },
  })

  return async function fetchPage(input) {
    let url = parseUrl(input, allowedPorts)
    const signal = AbortSignal.timeout(timeoutMs)

    for (let redirects = 0; ; redirects++) {
      // IP literals never reach the DNS lookup, so check them here
      const host = url.hostname.replaceAll(/^\[|]$/g, '')
      if (isIP(host) && !isAllowedAddress(host)) {
        throw new PageFetchError('BLOCKED_ADDRESS', BLOCKED_MESSAGE)
      }

      let response: Response
      try {
        response = await fetch(url, {
          dispatcher: agent,
          headers: HEADERS,
          redirect: 'manual',
          signal,
        })
      } catch (error) {
        throw toFetchError(error, signal, url)
      }

      if (REDIRECTS.has(response.status)) {
        const location = response.headers.get('location')
        await response.body?.cancel()
        if (!location || redirects >= maxRedirects) {
          throw new PageFetchError(
            'TOO_MANY_REDIRECTS',
            'That link redirects too many times to import.',
            BROWSER_MAY_REACH,
          )
        }
        url = parseUrl(new URL(location, url).href, allowedPorts)
        continue
      }

      try {
        if (!response.ok) {
          throw new PageFetchError(
            REFUSALS.has(response.status) ? 'REFUSED' : 'HTTP_ERROR',
            messageForStatus(response.status, url),
            { browserMayReach: browserMayGet(response.status) },
          )
        }

        const type = response.headers.get('content-type') ?? ''
        if (type && !/html|xml/i.test(type)) {
          throw new PageFetchError(
            'NOT_HTML',
            `That link isn't a web page (it's ${type.split(';', 1)[0]}).`,
          )
        }
        if (Number(response.headers.get('content-length')) > maxBytes) {
          throw new PageFetchError(
            'TOO_LARGE',
            'That page is too large to import.',
            BROWSER_MAY_REACH,
          )
        }

        return { html: await readText(response, maxBytes), url }
      } catch (error) {
        await response.body?.cancel().catch(() => {})
        throw toFetchError(error, signal, url)
      }
    }
  }
}

export const fetchPage = createPageFetcher()
