/** @jest-environment node */
import { request } from 'node:https'
import { onPublicHost, publicAgent, publicOnlyLookup } from './public-agent'
import type { LookupAddress } from 'node:dns'

jest.mock('server-only', () => ({}))

type Looked = {
  error?: Error
  address?: string | LookupAddress[]
  family?: number
}

// Looks a name up as Node does as it connects, with a resolver that gives
// these addresses
function lookUp(addresses: LookupAddress[] | Error, all = false) {
  const resolve = jest.fn(
    (
      _host: string,
      _options: unknown,
      callback: (error: Error | undefined, found: LookupAddress[]) => void,
    ) =>
      addresses instanceof Error
        ? callback(addresses, [])
        : callback(undefined, addresses),
  )
  const lookup = publicOnlyLookup(resolve as never) as unknown as (
    host: string,
    options: { all: boolean },
    callback: (...looked: unknown[]) => void,
  ) => void
  return new Promise<Looked>(resolve_ => {
    lookup('push.example.com', { all }, (error, address, family) =>
      resolve_({
        error: error as Error | undefined,
        address: address as string,
        family: family as number,
      }),
    )
  }).then(looked => ({ ...looked, resolve }))
}

const PUBLIC = { address: '142.250.72.10', family: 4 }
const PRIVATE = { address: '10.0.0.5', family: 4 }

describe('server/push/public-agent', () => {
  describe('publicOnlyLookup', () => {
    it('connects to a push service on the internet', async () => {
      const looked = await lookUp([PUBLIC])

      expect(looked.error).toBeUndefined()
      expect(looked.address).toBe(PUBLIC.address)
      expect(looked.family).toBe(4)
      // Every address is checked, so it asks for them all
      expect(looked.resolve).toHaveBeenCalledWith(
        'push.example.com',
        { all: true },
        expect.any(Function),
      )
    })

    it('gives every address when asked for them all', async () => {
      const ipv6 = { address: '2607:f8b0:4005:80b::200a', family: 6 }

      await expect(lookUp([PUBLIC, ipv6], true)).resolves.toMatchObject({
        address: [PUBLIC, ipv6],
      })
    })

    it.each([
      ['a private address', [PRIVATE]],
      ['a private address among public ones', [PUBLIC, PRIVATE]],
      ['this machine', [{ address: '127.0.0.1', family: 4 }]],
      ['nowhere', []],
    ])('refuses a name that resolves to %s', async (_, addresses) => {
      const looked = await lookUp(addresses)

      expect(looked.error).toMatchObject({ code: 'EBLOCKED' })
      // Nor does it say where, as that's where someone is notified
      expect(looked.error?.message).not.toContain('push.example.com')
    })

    it('passes on a lookup that fails', async () => {
      const failed = Object.assign(new Error('getaddrinfo ENOTFOUND'), {
        code: 'ENOTFOUND',
      })

      await expect(lookUp(failed)).resolves.toMatchObject({ error: failed })
    })
  })

  describe('publicAgent', () => {
    it('won’t connect to this machine, as a request to it is made', async () => {
      const failed = await new Promise<Error>(resolve => {
        const sent = request({
          hostname: 'localhost',
          port: 9,
          method: 'POST',
          agent: publicAgent,
        })
        sent.on('error', resolve)
        sent.end()
      })

      expect(failed).toMatchObject({ code: 'EBLOCKED' })
    })
  })

  describe('onPublicHost', () => {
    it.each([
      'https://fcm.googleapis.com/fcm/send/abc',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://web.push.apple.com/abc',
      'https://8.8.8.8/abc',
    ])('lets %s be sent to', endpoint => {
      expect(onPublicHost(endpoint)).toBe(true)
    })

    it.each([
      'https://10.0.0.5:8443/admin/hook',
      'https://127.0.0.1/hook',
      'https://[::1]/hook',
      'https://[::ffff:127.0.0.1]/hook',
      'https://169.254.169.254/latest/meta-data',
      'not a url',
    ])('refuses %s, whose address is written in it', endpoint => {
      expect(onPublicHost(endpoint)).toBe(false)
    })
  })
})
