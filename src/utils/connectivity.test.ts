/** @jest-environment node */
import {
  afterAnswer,
  afterFailure,
  afterOnline,
  sitePath,
} from './connectivity'
import type { ConnectionState } from './types'

const PAGE = 'https://www.feastplanner.app/shopping-list'
const SAVED_AT = 'Thu, 19 Nov 2026 15:42:00 GMT'
const EARLIER = 'Thu, 19 Nov 2026 09:05:00 GMT'

const ONLINE: ConnectionState = { unreachable: false, savedAt: {} }

// An answer, as the network gives it, or as the worker does from what it
// saved
const fresh = () => new Response('{}', { headers: { date: SAVED_AT } })
const saved = (date = SAVED_AT) =>
  new Response('{}', { headers: { date, 'x-feast-saved-copy': '1' } })

describe('utils/connectivity', () => {
  it.each([
    ['a path', '/api/user', '/api/user'],
    [
      'a whole address on the site',
      `${PAGE}?from=2026-11-19`,
      '/shopping-list',
    ],
    [
      'a request',
      new Request('https://www.feastplanner.app/api/household'),
      '/api/household',
    ],
    ['another site', 'https://push.example.com/send', undefined],
    ['an address that isn’t one', 'http://[nope', undefined],
  ])('reads the site’s path of %s', (_, input, path) => {
    expect(sitePath(input, PAGE)).toBe(path)
  })

  it('knows the site can’t be reached once a request fails, until it’s answered or the browser says it’s online', () => {
    const failed = afterFailure(ONLINE)
    expect(failed.unreachable).toBe(true)

    expect(afterAnswer(failed, '/api/user', fresh()).unreachable).toBe(false)
    expect(afterOnline(failed).unreachable).toBe(false)
  })

  it('knows the site can’t be reached when the worker answers with a copy saved before, saying when it was saved', () => {
    const state = afterAnswer(ONLINE, '/api/shopping-list', saved())

    expect(state).toEqual({
      unreachable: true,
      savedAt: { '/api/shopping-list': Date.parse(SAVED_AT) },
    })
  })

  it('takes two copies of the same path, as of the two lists, to be as old as the older', () => {
    const one = afterAnswer(ONLINE, '/api/shopping-list', saved())
    const both = afterAnswer(one, '/api/shopping-list', saved(EARLIER))

    expect(both.savedAt['/api/shopping-list']).toBe(Date.parse(EARLIER))
    expect(
      afterAnswer(both, '/api/shopping-list', saved()).savedAt[
        '/api/shopping-list'
      ],
    ).toBe(Date.parse(EARLIER))
  })

  it('forgets when a path’s copy was saved once the network answers it, keeping the others', () => {
    const offline = afterAnswer(
      afterAnswer(ONLINE, '/api/shopping-list', saved()),
      '/api/household',
      saved(),
    )

    const back = afterAnswer(offline, '/api/shopping-list', fresh())

    expect(back).toEqual({
      unreachable: false,
      savedAt: { '/api/household': Date.parse(SAVED_AT) },
    })
  })

  it('changes nothing for an answer that says nothing new, so nothing shows again', () => {
    expect(afterAnswer(ONLINE, '/api/user', fresh())).toBe(ONLINE)
    expect(afterOnline(ONLINE)).toBe(ONLINE)
    const failed = afterFailure(ONLINE)
    expect(afterFailure(failed)).toBe(failed)
  })
})
