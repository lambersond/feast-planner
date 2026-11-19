import { sendWaitingChanges } from './send'
import { memoryOutbox } from './storage'
import type { KeptChange, OutboxStore } from './types'

const ME = 7

const check = (itemId: number, userId = ME): KeptChange => ({
  kind: 'check',
  scope: 'household',
  itemId,
  checked: true,
  from: '2026-11-19',
  userId,
  at: 0,
})

let store: OutboxStore
// What the API answers each change with, by the item it's for; a network
// failure for 'offline'
let answers: Record<number, number | 'offline'>

// The items of the changes sent, in order
const sent = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.map(([url]) => Number(String(url).split('/').at(-1)))

async function left() {
  const changes = await store.all()
  return changes.map(change => 'itemId' in change && change.itemId)
}

async function keep(...changes: KeptChange[]) {
  for (const change of changes) await store.add(change)
}

// Two senders at once, as a page and the worker, or two tabs
async function twoAtOnce() {
  await keep(check(1), check(2))
  return Promise.all([
    sendWaitingChanges(store, ME),
    sendWaitingChanges(store, ME),
  ])
}

beforeEach(() => {
  store = memoryOutbox()
  answers = {}
  globalThis.fetch = jest.fn(async (url: string) => {
    const answer = answers[Number(url.split('/').at(-1))] ?? 204
    if (answer === 'offline') throw new TypeError('Failed to fetch')
    return { ok: answer < 400, status: answer }
  }) as never
})

afterEach(() => {
  Reflect.deleteProperty(navigator, 'locks')
})

describe('utils/shopping-list-outbox/send', () => {
  it('sends each change in the order it was made, taking each out once it’s saved', async () => {
    await keep(check(3), check(1), check(2))

    const report = await sendWaitingChanges(store, ME)

    expect(sent()).toEqual([3, 1, 2])
    expect(await left()).toEqual([])
    expect(report).toEqual({ sent: 3, dropped: 0, left: false })
  })

  it('drops a change that can’t be applied, as for an item gone from the list, counting it, and goes on', async () => {
    answers = { 1: 404, 2: 422 }
    await keep(check(1), check(2), check(3))

    const report = await sendWaitingChanges(store, ME)

    expect(sent()).toEqual([1, 2, 3])
    expect(await left()).toEqual([])
    expect(report).toEqual({ sent: 1, dropped: 2, left: false })
  })

  it.each([
    ['the server can’t take it now', 503],
    ['it can’t be reached', 'offline' as const],
  ])('stops when %s, leaving it and the rest for later', async (_, answer) => {
    answers = { 2: answer }
    await keep(check(1), check(2), check(3))

    const report = await sendWaitingChanges(store, ME)

    expect(sent()).toEqual([1, 2])
    expect(await left()).toEqual([2, 3])
    expect(report).toEqual({ sent: 1, dropped: 0, left: true })
  })

  it('never sends someone else’s changes under this person’s session, and lets them go', async () => {
    await keep(check(1, 8), check(2))

    const report = await sendWaitingChanges(store, ME)

    expect(sent()).toEqual([2])
    expect(await left()).toEqual([])
    expect(report).toEqual({ sent: 1, dropped: 0, left: false })
  })

  it('sends changes made while it sends, after the rest', async () => {
    await keep(check(1))
    jest.mocked(globalThis.fetch).mockImplementationOnce(async () => {
      await keep(check(2))
      return { ok: true, status: 204 } as never
    })

    await sendWaitingChanges(store, ME)

    expect(sent()).toEqual([1, 2])
  })

  it('tells what it did before anyone else can send', async () => {
    await keep(check(1))
    const after = jest.fn(async () => {
      // Another sender, as the lists load again
      expect(await sendWaitingChanges(store, ME)).toBeUndefined()
    })

    await sendWaitingChanges(store, ME, after)

    expect(after).toHaveBeenCalledWith({ sent: 1, dropped: 0, left: false })
  })

  it('sends changes kept while it told what it did, as the lists loaded again, before anyone else can send', async () => {
    await keep(check(1))
    const after = jest.fn(async () => {
      // As a check made then, which leaves the sending to this
      if (after.mock.calls.length === 1) await keep(check(2))
    })

    const report = await sendWaitingChanges(store, ME, after)

    expect(sent()).toEqual([1, 2])
    expect(await left()).toEqual([])
    expect(report).toEqual({ sent: 2, dropped: 0, left: false })
  })

  describe('one at a time', () => {
    it('lets one send while the other leaves it to it, with Web Locks', async () => {
      const held = new Set<string>()
      Object.defineProperty(navigator, 'locks', {
        configurable: true,
        value: {
          request: jest.fn(
            async (
              name: string,
              _options: LockOptions,
              work: (lock?: object) => Promise<unknown>,
            ) => {
              if (held.has(name)) return work()
              held.add(name)
              try {
                return await work({ name })
              } finally {
                held.delete(name)
              }
            },
          ),
        },
      })

      const [first, second] = await twoAtOnce()

      expect(first).toEqual({ sent: 2, dropped: 0, left: false })
      expect(second).toBeUndefined()
      expect(sent()).toEqual([1, 2])
    })

    it('lets one send in a browser without Web Locks', async () => {
      const [first, second] = await twoAtOnce()

      expect(first).toEqual({ sent: 2, dropped: 0, left: false })
      expect(second).toBeUndefined()
      expect(sent()).toEqual([1, 2])
    })
  })
})
