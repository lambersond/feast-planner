/** @jest-environment node */
import dns from 'node:dns'
import { createServer, type Server } from 'node:http'
import { createPageFetcher, PageFetchError } from './fetch-page'
import type { FetchPage } from './types'
import type { AddressInfo } from 'node:net'

let server: Server
let port: string

const url = (path: string) => `http://localhost:${port}${path}`

beforeAll(async () => {
  server = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname
    const status = /^\/status\/(\d{3})$/.exec(path)?.[1]
    if (status) {
      res.writeHead(Number(status), { 'Content-Type': 'text/html' })
      res.end('nope')
      return
    }
    switch (path) {
      case '/recipe': {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(`<title>${req.headers['user-agent']}</title>`)
        break
      }
      case '/latin1': {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=iso-8859-1' })
        res.end(Buffer.from('crème', 'latin1'))
        break
      }
      case '/redirect': {
        res.writeHead(302, { Location: '/recipe' })
        res.end()
        break
      }
      case '/loop': {
        res.writeHead(302, { Location: '/loop' })
        res.end()
        break
      }
      case '/to-metadata': {
        res.writeHead(302, { Location: 'http://169.254.169.254/latest/' })
        res.end()
        break
      }
      case '/pdf': {
        res.writeHead(200, { 'Content-Type': 'application/pdf' })
        res.end('%PDF')
        break
      }
      case '/big': {
        res.writeHead(200, { 'Content-Type': 'text/html' })
        res.end('x'.repeat(2048))
        break
      }
      // Saying how big it is, so it's found too big before it's read
      case '/big-declared': {
        res.writeHead(200, {
          'Content-Type': 'text/html',
          'Content-Length': '2048',
        })
        res.end('x'.repeat(2048))
        break
      }
      case '/slow': {
        setTimeout(() => res.end('<p>late</p>'), 1000)
        break
      }
      case '/pay': {
        res.writeHead(402, { 'Content-Type': 'text/html' })
        res.end('payment required')
        break
      }
      default: {
        res.writeHead(404, { 'Content-Type': 'text/html' })
        res.end('missing')
      }
    }
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  port = String((server.address() as AddressInfo).port)
})

afterAll(async () => {
  await new Promise(resolve => server.close(resolve))
})

async function codeOf(promise: Promise<unknown>) {
  try {
    await promise
    return 'OK'
  } catch (error) {
    if (error instanceof PageFetchError) return error.code
    throw error
  }
}

// Whether the person's browser may still get a page that couldn't be read
async function browserMayReach(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    if (error instanceof PageFetchError) return error.browserMayReach
    throw error
  }
  throw new Error('The page was read')
}

// A port nothing listens on, so connecting to it is refused
async function closedPort() {
  const closed = createServer()
  await new Promise<void>(resolve => closed.listen(0, '127.0.0.1', resolve))
  const { port: free } = closed.address() as AddressInfo
  await new Promise(resolve => closed.close(resolve))
  return String(free)
}

// The DNS lookup failing as it does for a host it can't find
function lookupFails(code: string) {
  jest.spyOn(dns, 'lookup').mockImplementation(((
    _hostname: string,
    _options: unknown,
    callback: (error: Error) => void,
  ) => {
    callback(Object.assign(new Error(`getaddrinfo ${code}`), { code }))
  }) as never)
}

describe('server/recipe-import/fetch-page', () => {
  afterEach(() => jest.restoreAllMocks())

  describe('with the production guards', () => {
    const fetchPage = createPageFetcher()

    it.each([
      ['not a url', 'INVALID_URL'],
      ['ftp://example.com/recipe', 'INVALID_URL'],
      ['file:///etc/passwd', 'INVALID_URL'],
      ['javascript:alert(1)', 'INVALID_URL'],
      ['https://example.com:8443/recipe', 'INVALID_URL'],
      ['https://user:secret@example.com/recipe', 'INVALID_URL'],
      ['http://127.0.0.1/', 'BLOCKED_ADDRESS'],
      ['http://169.254.169.254/latest/meta-data/', 'BLOCKED_ADDRESS'],
      ['http://[::1]/', 'BLOCKED_ADDRESS'],
      ['http://[::ffff:7f00:1]/', 'BLOCKED_ADDRESS'],
      ['http://10.0.0.1/', 'BLOCKED_ADDRESS'],
    ])('rejects %s with %s', async (url, code) => {
      expect(await codeOf(fetchPage(url))).toBe(code)
    })

    it('blocks hostnames that resolve to private addresses', async () => {
      expect(await codeOf(fetchPage('http://localhost/'))).toBe(
        'BLOCKED_ADDRESS',
      )
    })

    it('blocks a local server even on an allowed port', async () => {
      const anyPort = createPageFetcher({ allowedPorts: [port] })
      expect(await codeOf(anyPort(`http://localhost:${port}/recipe`))).toBe(
        'BLOCKED_ADDRESS',
      )
    })

    it.each([
      'not a url',
      'https://example.com:8443/recipe',
      'http://127.0.0.1/',
    ])(
      'doesn’t point a browser to %s, which it can’t get either',
      async url => {
        expect(await browserMayReach(fetchPage(url))).toBe(false)
      },
    )

    it.each(['ENOTFOUND', 'EAI_AGAIN'])(
      'doesn’t point a browser to a host it can’t find (%s)',
      async code => {
        lookupFails(code)

        const failure = fetchPage('https://no-such-recipes.example/soup')

        await expect(failure).rejects.toMatchObject({ code: 'FETCH_FAILED' })
        expect(await browserMayReach(failure)).toBe(false)
      },
    )
  })

  describe('against a local test server', () => {
    // Loopback and the test server's port are allowed only in these tests
    let fetchPage: FetchPage

    beforeEach(() => {
      fetchPage = createPageFetcher({
        isAllowedAddress: address => address === '127.0.0.1',
        allowedPorts: ['', port],
        maxBytes: 1024,
        timeoutMs: 300,
      })
    })

    it('fetches the page with an identifying user agent', async () => {
      const page = await fetchPage(url('/recipe'))

      expect(page.html).toContain(
        '(compatible; FeastPlanner/1.0; +https://www.feastplanner.app)',
      )
      expect(page.url.href).toBe(url('/recipe'))
    })

    it('decodes the charset the server declares', async () => {
      const page = await fetchPage(url('/latin1'))

      expect(page.html).toBe('crème')
    })

    it('follows redirects and reports the final URL', async () => {
      const page = await fetchPage(url('/redirect'))

      expect(page.url.href).toBe(url('/recipe'))
    })

    it('re-checks the address of every redirect', async () => {
      expect(await codeOf(fetchPage(url('/to-metadata')))).toBe(
        'BLOCKED_ADDRESS',
      )
    })

    it('stops after too many redirects', async () => {
      expect(await codeOf(fetchPage(url('/loop')))).toBe('TOO_MANY_REDIRECTS')
    })

    it('rejects responses that are not web pages', async () => {
      expect(await codeOf(fetchPage(url('/pdf')))).toBe('NOT_HTML')
    })

    it('rejects pages over the size limit', async () => {
      expect(await codeOf(fetchPage(url('/big')))).toBe('TOO_LARGE')
    })

    it('gives up on slow pages', async () => {
      expect(await codeOf(fetchPage(url('/slow')))).toBe('TIMEOUT')
    })

    it('explains HTTP errors', async () => {
      await expect(fetchPage(url('/nope'))).rejects.toMatchObject({
        code: 'HTTP_ERROR',
        message: "That page wasn't found on localhost (HTTP 404).",
      })
    })

    it.each([
      [429, true],
      [500, true],
      [503, true],
      [520, true],
      [522, true],
      [401, true],
      [402, true],
      [403, true],
      [404, false],
      [410, false],
      [400, false],
      [418, false],
    ])(
      'after HTTP %i, says whether a browser may still get the page: %s',
      async (status, mayReach) => {
        expect(await browserMayReach(fetchPage(url(`/status/${status}`)))).toBe(
          mayReach,
        )
      },
    )

    it.each([
      ['too slow for the server', '/slow'],
      ['found too large as it’s read', '/big'],
      ['that says it’s too large', '/big-declared'],
      ['that redirects too often', '/loop'],
    ])('says a browser may still get a page %s', async (_why, path) => {
      expect(await browserMayReach(fetchPage(url(path)))).toBe(true)
    })

    it('doesn’t point a browser to a link that isn’t a web page', async () => {
      expect(await browserMayReach(fetchPage(url('/pdf')))).toBe(false)
    })

    it('says a browser may still get a site that wouldn’t connect', async () => {
      const closed = await closedPort()
      const anyPort = createPageFetcher({
        isAllowedAddress: address => address === '127.0.0.1',
        allowedPorts: [closed],
      })

      const failure = anyPort(`http://127.0.0.1:${closed}/recipe`)

      await expect(failure).rejects.toMatchObject({ code: 'FETCH_FAILED' })
      expect(await browserMayReach(failure)).toBe(true)
    })

    it('doesn’t point a browser to a redirect to a private address', async () => {
      expect(await browserMayReach(fetchPage(url('/to-metadata')))).toBe(false)
    })

    it('treats payment required as the site blocking the import', async () => {
      await expect(fetchPage(url('/pay'))).rejects.toMatchObject({
        code: 'REFUSED',
        message:
          "localhost blocked the import (HTTP 402). Some sites don't allow it.",
      })
    })
  })
})
