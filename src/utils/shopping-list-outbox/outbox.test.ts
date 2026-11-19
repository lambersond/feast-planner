import {
  afterSending,
  clearOutbox,
  keepChange,
  onChangesSent,
  outboxView,
  refreshOutbox,
} from './outbox'
import { outboxStore } from './storage'
import type { KeptChange } from './types'

const remove = (itemId: number): KeptChange => ({
  kind: 'remove',
  scope: 'me',
  itemId,
  from: '2026-11-19',
  userId: 7,
  at: 0,
})

const register = jest.fn(async () => {})

const waitingItems = () =>
  outboxView().changes.map(change => 'itemId' in change && change.itemId)

beforeEach(async () => {
  await clearOutbox()
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      controller: {},
      ready: Promise.resolve({ sync: { register } }),
    },
  })
})

afterEach(() => {
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

describe('utils/shopping-list-outbox/outbox', () => {
  it('keeps a change on the device, showing it waiting, and has the worker send it once there’s a connection', async () => {
    await keepChange(remove(1))

    expect(waitingItems()).toEqual([1])
    expect(await outboxStore().all()).toHaveLength(1)
    await Promise.resolve()
    expect(register).toHaveBeenCalledWith('shopping-list')
  })

  it('keeps it without the worker’s help where there’s no worker', async () => {
    Reflect.deleteProperty(navigator, 'serviceWorker')

    await keepChange(remove(1))

    expect(waitingItems()).toEqual([1])
  })

  it('loads the lists again once changes are sent, before their marks go', async () => {
    await keepChange(remove(1))
    await keepChange(remove(2))
    // What the marks were once the lists had loaded
    const marks: unknown[] = []
    const stop = onChangesSent(async () => {
      await new Promise(resolve => setTimeout(resolve, 0))
      marks.push(waitingItems())
    })

    const [first] = await outboxStore().all()
    await outboxStore().remove(first.id)
    await afterSending({ sent: 1, dropped: 0 })
    stop()

    expect(marks).toEqual([[1, 2]])
    expect(waitingItems()).toEqual([2])
    expect(outboxView().sent).toEqual({ count: 1, dropped: 0 })
  })

  it('loads nothing again when nothing it showed was sent', async () => {
    await keepChange(remove(1))
    const reload = jest.fn(async () => {})
    const stop = onChangesSent(reload)
    const before = outboxView().sent

    await afterSending({ sent: 0, dropped: 0 })
    stop()

    expect(reload).not.toHaveBeenCalled()
    expect(outboxView().sent).toBe(before)
  })

  it('shows changes sent from another tab gone, without saying they were sent from here', async () => {
    await keepChange(remove(1))
    const before = outboxView().sent

    await outboxStore().clear()
    await refreshOutbox()

    expect(waitingItems()).toEqual([])
    expect(outboxView().sent).toBe(before)
  })

  it('deletes every change waiting', async () => {
    await keepChange(remove(1))

    await clearOutbox()

    expect(waitingItems()).toEqual([])
    expect(await outboxStore().all()).toEqual([])
  })
})
