import { getSession } from 'next-auth/react'
import { claimDevice, clearDeviceData } from './device-data'
import { keepChange, outboxView } from './shopping-list-outbox/outbox'
import { outboxStore } from './shopping-list-outbox/storage'

jest.mock('next-auth/react', () => ({ getSession: jest.fn() }))

// The caches the site keeps in the browser, by name
let kept: Set<string>
const postMessage = jest.fn()

beforeEach(() => {
  localStorage.clear()
  kept = new Set([
    'feast-planner-pages',
    'feast-planner-data',
    'feast-planner-photos',
    'feast-planner-previous-code',
    'serwist-precache-v2-https://www.feastplanner.app/',
  ])
  Object.defineProperty(globalThis, 'caches', {
    configurable: true,
    value: { delete: jest.fn(async (name: string) => kept.delete(name)) },
  })
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { controller: { postMessage } },
  })
})

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'caches')
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

// What's kept that's the person's
const personal = () =>
  [...kept].filter(
    name => !name.includes('code') && !name.startsWith('serwist'),
  )

describe('utils/device-data', () => {
  it('deletes the pages, data and photos saved for offline, keeping the app’s code', async () => {
    await clearDeviceData()

    expect([...kept]).toEqual([
      'feast-planner-previous-code',
      'serwist-precache-v2-https://www.feastplanner.app/',
    ])
    // Which it noted, by address, to expire them
    expect(postMessage).toHaveBeenCalledWith({ type: 'forget-saved' })
  })

  it('deletes the shopping list’s changes waiting to be sent', async () => {
    await keepChange({
      kind: 'add',
      scope: 'me',
      names: ['Milk'],
      from: '2026-11-19',
      userId: 7,
      at: 0,
    })

    await clearDeviceData()

    expect(await outboxStore().all()).toEqual([])
    expect(outboxView().changes).toEqual([])
  })

  it('deletes what Put in pantry offered, which names what was bought', async () => {
    localStorage.setItem('feast-planner:put-away-offered', '["rice"]')

    await clearDeviceData()

    expect(localStorage.getItem('feast-planner:put-away-offered')).toBeNull()
  })

  it('deletes nothing in a browser without caches, or a service worker', async () => {
    Reflect.deleteProperty(globalThis, 'caches')
    Reflect.deleteProperty(navigator, 'serviceWorker')

    await expect(clearDeviceData()).resolves.toBeUndefined()
  })

  it('deletes what someone else saved on the device when another person signs in on it', async () => {
    await claimDevice(7)
    kept.add('feast-planner-data')

    await claimDevice(8)

    expect(personal()).toEqual([])
  })

  it('saves who’s signed in again once it’s deleted what was saved, as that was saved as they signed in', async () => {
    let keptWhenAsked: string[] = []
    jest.mocked(getSession).mockImplementation(async () => {
      keptWhenAsked = personal()
      return undefined as never
    })

    await claimDevice(7)

    // The check of who's signed in, which the service worker saves
    expect(getSession).toHaveBeenCalledWith({ broadcast: false })
    expect(keptWhenAsked).toEqual([])
  })

  it('keeps what the same person saved when they sign in again', async () => {
    await claimDevice(7)
    kept.add('feast-planner-data')

    await claimDevice(7)

    expect(personal()).toEqual(['feast-planner-data'])
  })

  it('deletes what was saved when who it’s whose isn’t known, as on a first sign-in', async () => {
    await claimDevice(7)

    expect(personal()).toEqual([])
    expect(localStorage.getItem('feast-planner:device-owner')).toBe('7')
  })

  it('remembers whose the device is for the visit, in a browser that blocks storage', async () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })

    try {
      await claimDevice(9)
      kept.add('feast-planner-data')
      await claimDevice(9)

      expect(personal()).toEqual(['feast-planner-data'])
    } finally {
      jest.restoreAllMocks()
    }
  })
})
