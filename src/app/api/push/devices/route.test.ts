/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { DELETE, POST } from './route'
import { pushService } from '@/server/push'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/push', () => ({
  pushService: { saveDevice: jest.fn(), forgetDevice: jest.fn() },
}))

const service = jest.mocked(pushService)
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

// As PushSubscription.toJSON() gives it
const SUBSCRIPTION = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/abc123',
  // eslint-disable-next-line unicorn/no-null -- as browsers give it
  expirationTime: null,
  keys: { p256dh: 'BPublicKey', auth: 'authSecret' },
}

const request = (method: string, body: unknown, site = 'same-origin') =>
  new NextRequest('http://localhost/api/push/devices', {
    method,
    body: JSON.stringify(body),
    headers: { 'sec-fetch-site': site },
  })

beforeEach(() => signIn(7))

describe('app/api/push/devices', () => {
  describe('POST', () => {
    it('saves the browser for the person', async () => {
      service.saveDevice.mockResolvedValue(undefined as never)

      const response = await POST(request('POST', SUBSCRIPTION), {} as never)

      expect(response.status).toBe(201)
      expect(service.saveDevice).toHaveBeenCalledWith(7, {
        endpoint: SUBSCRIPTION.endpoint,
        keys: SUBSCRIPTION.keys,
      })
    })

    it.each([
      [{}],
      [
        {
          ...SUBSCRIPTION,
          endpoint: SUBSCRIPTION.endpoint.replace('https:', 'http:'),
        },
      ],
      [{ ...SUBSCRIPTION, keys: { p256dh: '', auth: 'a' } }],
    ])('turns away what isn’t a subscription (%#)', async body => {
      const response = await POST(request('POST', body), {} as never)

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({
        error: 'INVALID_DEVICE',
        message: 'This browser’s notification details couldn’t be read.',
      })
      expect(service.saveDevice).not.toHaveBeenCalled()
    })

    it('says when notifications aren’t set up', async () => {
      const failure = {
        error: 'PUSH_UNAVAILABLE' as const,
        message: 'Notifications aren’t available right now.',
      }
      service.saveDevice.mockResolvedValue(failure)

      const response = await POST(request('POST', SUBSCRIPTION), {} as never)

      expect(response.status).toBe(503)
      await expect(response.json()).resolves.toEqual(failure)
    })

    it('turns away an endpoint no push service could be at', async () => {
      service.saveDevice.mockResolvedValue({
        error: 'INVALID_DEVICE',
        message: 'This browser’s notification details couldn’t be read.',
      })

      const response = await POST(
        request('POST', {
          ...SUBSCRIPTION,
          endpoint: 'https://10.0.0.5:8443/admin/hook',
        }),
        {} as never,
      )

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({
        error: 'INVALID_DEVICE',
        message: 'This browser’s notification details couldn’t be read.',
      })
    })

    it('turns away a device saved from elsewhere', async () => {
      const response = await POST(
        request('POST', SUBSCRIPTION, 'cross-site'),
        {} as never,
      )

      expect(response.status).toBe(403)
      expect(service.saveDevice).not.toHaveBeenCalled()
    })

    it('needs someone signed in', async () => {
      signIn()

      const response = await POST(request('POST', SUBSCRIPTION), {} as never)

      expect(response.status).toBe(401)
    })
  })

  describe('DELETE', () => {
    it('forgets the person’s browser, whether or not it was saved', async () => {
      service.forgetDevice.mockResolvedValue(undefined as never)

      const response = await DELETE(
        request('DELETE', { endpoint: SUBSCRIPTION.endpoint }),
        {} as never,
      )

      expect(response.status).toBe(204)
      expect(service.forgetDevice).toHaveBeenCalledWith(
        7,
        SUBSCRIPTION.endpoint,
      )
    })

    it('turns away a request without an endpoint', async () => {
      const response = await DELETE(request('DELETE', {}), {} as never)

      expect(response.status).toBe(400)
      expect(service.forgetDevice).not.toHaveBeenCalled()
    })

    it('turns away a request from elsewhere', async () => {
      const response = await DELETE(
        request('DELETE', { endpoint: SUBSCRIPTION.endpoint }, 'cross-site'),
        {} as never,
      )

      expect(response.status).toBe(403)
      expect(service.forgetDevice).not.toHaveBeenCalled()
    })

    it('needs someone signed in', async () => {
      signIn()

      const response = await DELETE(
        request('DELETE', { endpoint: SUBSCRIPTION.endpoint }),
        {} as never,
      )

      expect(response.status).toBe(401)
    })
  })
})
