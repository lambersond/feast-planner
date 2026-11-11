/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { GET, PUT } from './route'
import { mealReminderService } from '@/server/meal-reminder'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/meal-reminder', () => ({
  mealReminderService: { reminderFor: jest.fn(), setReminder: jest.fn() },
}))

const service = jest.mocked(mealReminderService)
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const ON = { on: true, hour: 7, timeZone: 'America/Chicago' }

// As the Account page sends it, from Feast Planner itself
const save = (body?: unknown, headers: Record<string, string> = {}) =>
  PUT(
    new NextRequest('http://localhost/api/account/reminder', {
      method: 'PUT',
      ...(body !== undefined && { body: JSON.stringify(body) }),
      headers: { 'sec-fetch-site': 'same-origin', ...headers },
    }),
    {} as never,
  )

const read = () =>
  GET(new NextRequest('http://localhost/api/account/reminder'), {} as never)

beforeEach(() => signIn(7))

describe('app/api/account/reminder', () => {
  describe('GET', () => {
    it('gives the person’s reminder', async () => {
      service.reminderFor.mockResolvedValue(ON)

      const response = await read()

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual(ON)
      expect(service.reminderFor).toHaveBeenCalledWith(7)
    })

    it('needs someone signed in', async () => {
      signIn()

      const response = await read()

      expect(response.status).toBe(401)
      expect(service.reminderFor).not.toHaveBeenCalled()
    })
  })

  describe('PUT', () => {
    it.each([
      ['on, at an hour in a time zone', ON, ON],
      ['on, at midnight', { ...ON, hour: 0 }, { ...ON, hour: 0 }],
      ['off', { on: false }, { on: false }],
      ['off, ignoring when it came', { ...ON, on: false }, { on: false }],
    ])('turns the reminder %s', async (_, body, saved) => {
      const response = await save(body)

      expect(response.status).toBe(204)
      expect(service.setReminder).toHaveBeenCalledWith(7, saved)
    })

    it.each([
      ['no body', undefined],
      ['no switch', { hour: 7, timeZone: 'America/Chicago' }],
      ['a switch that isn’t one', { ...ON, on: 'yes' }],
      ['no hour', { on: true, timeZone: 'America/Chicago' }],
      ['an hour past the day', { ...ON, hour: 24 }],
      ['an hour before it', { ...ON, hour: -1 }],
      ['part of an hour', { ...ON, hour: 7.5 }],
      ['no time zone', { on: true, hour: 7 }],
      ['a time zone there isn’t', { ...ON, timeZone: 'Mars/Olympus_Mons' }],
      ['a time zone too long to be one', { ...ON, timeZone: 'A'.repeat(65) }],
    ])('turns away %s', async (_, body) => {
      const response = await save(body)

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({
        error: 'INVALID_REMINDER',
        message:
          'Say whether to be reminded, and at what hour in which time zone.',
      })
      expect(service.setReminder).not.toHaveBeenCalled()
    })

    it.each(['cross-site', 'same-site', 'none'])(
      'turns away a change from elsewhere (%s)',
      async site => {
        const response = await save(ON, { 'sec-fetch-site': site })

        expect(response.status).toBe(403)
        await expect(response.json()).resolves.toMatchObject({
          error: 'CROSS_SITE',
        })
        expect(service.setReminder).not.toHaveBeenCalled()
      },
    )

    it('needs someone signed in', async () => {
      signIn()

      const response = await save(ON)

      expect(response.status).toBe(401)
      expect(service.setReminder).not.toHaveBeenCalled()
    })
  })
})
