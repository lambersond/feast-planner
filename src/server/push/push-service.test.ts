/** @jest-environment node */
import { Agent } from 'node:https'
import { sendNotification, WebPushError } from 'web-push'
import * as repository from './push-repository'
import {
  forgetDevice,
  notify,
  notifyEach,
  pushConfigured,
  saveDevice,
} from './push-service'
import { HOUSEHOLD_LIMITS as LIMITS, PRIVACY_CONTACT } from '@/constants'

jest.mock('server-only', () => ({}))
jest.mock('web-push', () => ({
  sendNotification: jest.fn(),
  WebPushError: jest.requireActual('web-push').WebPushError,
}))
jest.mock('./push-repository', () => ({
  saveDevice: jest.fn(),
  forgetDevice: jest.fn(),
  findDevices: jest.fn(),
  deleteDevice: jest.fn(),
}))

const repo = jest.mocked(repository)
const send = jest.mocked(sendNotification)

const PHONE = {
  userId: 7,
  endpoint: 'https://fcm.googleapis.com/fcm/send/phone',
  p256dh: 'BPhoneKey',
  auth: 'phoneAuth',
}
const LAPTOP = {
  userId: 7,
  endpoint: 'https://updates.push.services.mozilla.com/wpush/v2/laptop',
  p256dh: 'BLaptopKey',
  auth: 'laptopAuth',
}

const MESSAGE = {
  title: 'Household invitation',
  body: 'Alex invited you to join their household',
  url: '/household',
}

// What was sent to a device
const sentTo = (endpoint: string) =>
  send.mock.calls
    .filter(([device]) => device.endpoint === endpoint)
    .map(([, payload]) => payload)

const pushServiceSays = (statusCode: number, endpoint = PHONE.endpoint) =>
  new WebPushError(
    'Received unexpected response code',
    statusCode,
    {},
    '',
    endpoint,
  )

beforeEach(() => {
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = 'BPublicVapidKey'
  process.env.VAPID_PRIVATE_KEY = 'privateVapidKey'
  delete process.env.VAPID_SUBJECT
  repo.findDevices.mockResolvedValue([PHONE, LAPTOP])
  repo.deleteDevice.mockResolvedValue()
  send.mockResolvedValue({ statusCode: 201, body: '', headers: {} })
  jest.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  delete process.env.VAPID_PRIVATE_KEY
  delete process.env.VAPID_SUBJECT
})

describe('server/push/push-service', () => {
  describe('pushConfigured', () => {
    it('is on with both keys', () => {
      expect(pushConfigured()).toBe(true)
    })

    it.each(['NEXT_PUBLIC_VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY'])(
      'is off without %s',
      key => {
        process.env[key] = ' '

        expect(pushConfigured()).toBe(false)
      },
    )
  })

  describe('saveDevice', () => {
    const device = {
      endpoint: PHONE.endpoint,
      keys: { p256dh: PHONE.p256dh, auth: PHONE.auth },
    }

    it('saves the device, keeping the person’s newest few', async () => {
      await expect(saveDevice(7, device)).resolves.toBeUndefined()

      expect(repo.saveDevice).toHaveBeenCalledWith(
        7,
        device,
        LIMITS.pushDevices,
      )
    })

    it.each([
      ['a private network', 'https://10.0.0.5:8443/admin/hook'],
      ['this machine', 'https://127.0.0.1/hook'],
      ['this machine, over IPv6', 'https://[::1]/hook'],
      ['cloud metadata', 'https://169.254.169.254/latest'],
    ])(
      'refuses an endpoint on %s, as no push service is there',
      async (_, endpoint) => {
        await expect(saveDevice(7, { ...device, endpoint })).resolves.toEqual({
          error: 'INVALID_DEVICE',
          message: 'This browser’s notification details couldn’t be read.',
        })
        expect(repo.saveDevice).not.toHaveBeenCalled()
      },
    )

    it('saves nothing when notifications aren’t set up', async () => {
      delete process.env.VAPID_PRIVATE_KEY

      await expect(saveDevice(7, device)).resolves.toEqual({
        error: 'PUSH_UNAVAILABLE',
        message: 'Notifications aren’t available right now.',
      })
      expect(repo.saveDevice).not.toHaveBeenCalled()
    })
  })

  describe('forgetDevice', () => {
    it('forgets the person’s device', async () => {
      await forgetDevice(7, PHONE.endpoint)

      expect(repo.forgetDevice).toHaveBeenCalledWith(7, PHONE.endpoint)
    })
  })

  describe('notify', () => {
    it('sends the message to every device of the people, for a day', async () => {
      await notify([7, 8], MESSAGE)

      expect(repo.findDevices).toHaveBeenCalledWith([7, 8])
      expect(send).toHaveBeenCalledTimes(2)
      expect(send).toHaveBeenCalledWith(
        {
          endpoint: PHONE.endpoint,
          keys: { p256dh: PHONE.p256dh, auth: PHONE.auth },
        },
        JSON.stringify(MESSAGE),
        {
          TTL: 86_400,
          timeout: expect.any(Number),
          vapidDetails: {
            subject: `mailto:${PRIVACY_CONTACT}`,
            publicKey: 'BPublicVapidKey',
            privateKey: 'privateVapidKey',
          },
          agent: expect.any(Agent),
        },
      )
      expect(send).toHaveBeenCalledWith(
        expect.objectContaining({ endpoint: LAPTOP.endpoint }),
        JSON.stringify(MESSAGE),
        expect.any(Object),
      )
    })

    it('connects only to push services on the internet', async () => {
      await notify([7], MESSAGE)
      const { agent } = send.mock.calls[0][2] ?? {}
      const { lookup } = (agent as Agent).options as {
        lookup: (
          host: string,
          options: { all: boolean },
          callback: (error?: Error) => void,
        ) => void
      }

      // As for an endpoint someone saved on a name for this machine
      const looked = await new Promise<Error | undefined>(resolve =>
        lookup('localhost', { all: true }, resolve),
      )

      expect(looked).toMatchObject({ code: 'EBLOCKED' })
    })

    it('forgets a device on a private address, sending it nothing', async () => {
      repo.findDevices.mockResolvedValue([
        { ...PHONE, endpoint: 'https://10.0.0.5:8443/admin/hook' },
        LAPTOP,
      ])

      await notify([7], MESSAGE)

      expect(send).toHaveBeenCalledTimes(1)
      expect(send.mock.calls[0][0].endpoint).toBe(LAPTOP.endpoint)
      expect(repo.deleteDevice).toHaveBeenCalledWith(
        'https://10.0.0.5:8443/admin/hook',
      )
    })

    it('signs as VAPID_SUBJECT when it’s set', async () => {
      process.env.VAPID_SUBJECT = 'https://www.feastplanner.app'

      await notify([7], MESSAGE)

      expect(send.mock.calls[0][2]?.vapidDetails?.subject).toBe(
        'https://www.feastplanner.app',
      )
    })

    it('sends to the devices at once', async () => {
      const answers: (() => void)[] = []
      send.mockImplementation(
        () =>
          new Promise(resolve => {
            answers.push(() =>
              resolve({ statusCode: 201, body: '', headers: {} }),
            )
          }),
      )

      const notifying = notify([7], MESSAGE)
      await new Promise(resolve => setImmediate(resolve))

      expect(send).toHaveBeenCalledTimes(2)
      for (const answer of answers) answer()
      await notifying
    })

    it.each([404, 410])(
      'forgets a device its push service no longer knows (%i)',
      async status => {
        send.mockRejectedValueOnce(pushServiceSays(status))

        await notify([7], MESSAGE)

        expect(repo.deleteDevice).toHaveBeenCalledTimes(1)
        expect(repo.deleteDevice).toHaveBeenCalledWith(PHONE.endpoint)
        expect(console.error).not.toHaveBeenCalled()
      },
    )

    it('only logs other failures, keeping the device and sending to the rest', async () => {
      send.mockRejectedValueOnce(pushServiceSays(500))

      await expect(notify([7], MESSAGE)).resolves.toBeUndefined()

      expect(repo.deleteDevice).not.toHaveBeenCalled()
      expect(send).toHaveBeenCalledTimes(2)
      expect(console.error).toHaveBeenCalledWith(
        'Sending a notification failed:',
        'status 500',
      )
      // The device's address for notifications stays out of the logs
      expect(
        JSON.stringify(jest.mocked(console.error).mock.calls),
      ).not.toContain(PHONE.endpoint)
    })

    it('only logs a push service that doesn’t answer', async () => {
      send.mockRejectedValue(new Error('Socket timeout'))

      await expect(notify([7], MESSAGE)).resolves.toBeUndefined()

      expect(console.error).toHaveBeenCalledWith(
        'Sending a notification failed:',
        'Socket timeout',
      )
    })

    it('only logs a device that couldn’t be forgotten', async () => {
      send.mockRejectedValueOnce(pushServiceSays(410))
      repo.deleteDevice.mockRejectedValue(new Error('database gone'))

      await expect(notify([7], MESSAGE)).resolves.toBeUndefined()

      expect(console.error).toHaveBeenCalledWith(
        'Forgetting a device that’s gone failed:',
        'database gone',
      )
    })

    it('only logs devices that couldn’t be found', async () => {
      repo.findDevices.mockRejectedValue(new Error('database gone'))

      await expect(notify([7], MESSAGE)).resolves.toBeUndefined()

      expect(send).not.toHaveBeenCalled()
      expect(console.error).toHaveBeenCalledWith(
        'Finding devices to notify failed:',
        'database gone',
      )
    })

    it('sends nothing when notifications aren’t set up', async () => {
      delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY

      await notify([7], MESSAGE)

      expect(repo.findDevices).not.toHaveBeenCalled()
      expect(send).not.toHaveBeenCalled()
      expect(console.error).not.toHaveBeenCalled()
    })

    it('sends nothing when there’s nobody to notify', async () => {
      await notify([], MESSAGE)

      expect(repo.findDevices).not.toHaveBeenCalled()
    })
  })

  describe('notifyEach', () => {
    const TABLET = {
      userId: 8,
      endpoint: 'https://web.push.apple.com/tablet',
      p256dh: 'BTabletKey',
      auth: 'tabletAuth',
    }
    const FOR_SAM = { ...MESSAGE, body: 'Dinner: Tacos' }

    it('sends each person their own message, finding everyone’s devices at once', async () => {
      repo.findDevices.mockResolvedValue([PHONE, TABLET, LAPTOP])

      await notifyEach([
        { userId: 7, message: MESSAGE },
        { userId: 8, message: FOR_SAM },
      ])

      expect(repo.findDevices).toHaveBeenCalledTimes(1)
      expect(repo.findDevices).toHaveBeenCalledWith([7, 8])
      expect(sentTo(PHONE.endpoint)).toEqual([JSON.stringify(MESSAGE)])
      expect(sentTo(LAPTOP.endpoint)).toEqual([JSON.stringify(MESSAGE)])
      expect(sentTo(TABLET.endpoint)).toEqual([JSON.stringify(FOR_SAM)])
    })

    it('sends each for as long as it’s worth delivering, or a day', async () => {
      repo.findDevices.mockResolvedValue([PHONE, TABLET])

      await notifyEach([
        { userId: 7, message: MESSAGE },
        { userId: 8, message: FOR_SAM, ttl: 3600 },
      ])

      const ttls = Object.fromEntries(
        send.mock.calls.map(([device, , options]) => [
          device.endpoint,
          options?.TTL,
        ]),
      )
      expect(ttls).toEqual({
        [PHONE.endpoint]: 86_400,
        [TABLET.endpoint]: 3600,
      })
    })

    it('sends nothing to a device of someone without a message', async () => {
      repo.findDevices.mockResolvedValue([PHONE, TABLET])

      await notifyEach([{ userId: 8, message: FOR_SAM }])

      expect(send).toHaveBeenCalledTimes(1)
      expect(sentTo(TABLET.endpoint)).toHaveLength(1)
    })

    it('only logs devices that couldn’t be found', async () => {
      repo.findDevices.mockRejectedValue(new Error('database gone'))

      await expect(
        notifyEach([{ userId: 7, message: MESSAGE }]),
      ).resolves.toBeUndefined()

      expect(send).not.toHaveBeenCalled()
      expect(console.error).toHaveBeenCalledWith(
        'Finding devices to notify failed:',
        'database gone',
      )
    })

    it('sends nothing when notifications aren’t set up, or there’s nothing to send', async () => {
      await notifyEach([])
      delete process.env.VAPID_PRIVATE_KEY
      await notifyEach([{ userId: 7, message: MESSAGE }])

      expect(repo.findDevices).not.toHaveBeenCalled()
      expect(send).not.toHaveBeenCalled()
    })
  })
})
