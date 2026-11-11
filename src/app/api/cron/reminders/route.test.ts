/** @jest-environment node */
import { NextRequest } from 'next/server'
import { GET } from './route'
import { mealReminderService } from '@/server/meal-reminder'

jest.mock('@/server/meal-reminder', () => ({
  mealReminderService: { sendDueReminders: jest.fn() },
}))

const SECRET = 'a-long-random-cron-secret'

const run = (authorization?: string) =>
  GET(
    new NextRequest('http://localhost/api/cron/reminders', {
      headers: authorization ? { authorization } : {},
    }),
  )

beforeEach(() => {
  process.env.CRON_SECRET = SECRET
  jest
    .mocked(mealReminderService.sendDueReminders)
    .mockResolvedValue({ due: 4, sent: 3, empty: 1 })
})

afterEach(() => {
  delete process.env.CRON_SECRET
})

describe('GET /api/cron/reminders', () => {
  it('sends the reminders due, saying how many, when Vercel Cron runs it', async () => {
    const response = await run(`Bearer ${SECRET}`)

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      due: 4,
      sent: 3,
      empty: 1,
    })
    expect(mealReminderService.sendDueReminders).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['without the secret', undefined],
    ['with the wrong secret', 'Bearer not-the-secret'],
    ['with the secret but not as a bearer token', SECRET],
  ])('turns away a run %s', async (_, authorization) => {
    const response = await run(authorization)

    expect(response.status).toBe(401)
    expect(mealReminderService.sendDueReminders).not.toHaveBeenCalled()
  })

  it('turns away every run while no secret is set', async () => {
    delete process.env.CRON_SECRET

    const response = await run('Bearer undefined')

    expect(response.status).toBe(401)
    expect(mealReminderService.sendDueReminders).not.toHaveBeenCalled()
  })
})
