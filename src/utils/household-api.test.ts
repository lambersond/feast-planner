import { markNoticesSeen, setPlanNotices } from './household-api'

type Reply = { status?: number; body?: unknown }

const answers = ({ status = 200, body }: Reply = {}) => {
  globalThis.fetch = jest.fn(() =>
    Promise.resolve({
      ok: status < 400,
      status,
      json: () =>
        body === undefined
          ? Promise.reject(new Error('no body'))
          : Promise.resolve(body),
    }),
  ) as never
}

const sent = () => jest.mocked(globalThis.fetch).mock.calls

const AT = '2026-10-26T12:00:00.000Z'

describe('utils/household-api', () => {
  describe('markNoticesSeen', () => {
    it('sends which notices were seen, and when they were read', async () => {
      answers({ status: 204 })

      await markNoticesSeen([80, 81], AT)

      expect(sent()).toEqual([
        [
          '/api/household/notices/seen',
          {
            method: 'POST',
            credentials: 'include',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ ids: [80, 81], at: AT }),
          },
        ],
      ])
    })

    it('says what went wrong, in the API’s words when it gives them', async () => {
      answers({ status: 400, body: { message: 'Say which notifications' } })
      await expect(markNoticesSeen([80], AT)).rejects.toThrow(
        'Say which notifications',
      )

      answers({ status: 500 })
      await expect(markNoticesSeen([80], AT)).rejects.toThrow(
        'Those notifications couldn’t be marked as seen.',
      )
    })

    it('says so when it can’t be sent', async () => {
      globalThis.fetch = jest.fn(() => Promise.reject(new Error('offline')))

      await expect(markNoticesSeen([80], AT)).rejects.toThrow(
        'Those notifications couldn’t be marked as seen.',
      )
    })
  })

  describe('setPlanNotices', () => {
    it('saves the switch', async () => {
      answers({ status: 204 })

      await setPlanNotices(false)

      expect(sent()).toEqual([
        [
          '/api/household/notices',
          {
            method: 'PATCH',
            credentials: 'include',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ planNotices: false }),
          },
        ],
      ])
    })

    it('says what went wrong', async () => {
      answers({ status: 500 })

      await expect(setPlanNotices(true)).rejects.toThrow(
        'That setting couldn’t be saved. Try again.',
      )
    })
  })
})
