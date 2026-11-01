import { act, fireEvent, renderHook } from '@testing-library/react'
import { useWakeLock } from './use-wake-lock'

const HOUR = 60 * 60 * 1000

// A browser's screen wake lock, which the test lets go of as browsers do
class FakeLock extends EventTarget {
  released = false
  readonly type = 'screen'
  release = jest.fn(async () => {
    if (this.released) return
    this.released = true
    this.dispatchEvent(new Event('release'))
  })

  // As the browser lets go by itself, when the page is hidden or the
  // system won't keep the screen on any more
  letGo() {
    act(() => {
      this.released = true
      this.dispatchEvent(new Event('release'))
    })
  }
}

let locks: FakeLock[] = []
// Whether the browser won't keep the screen on, as under battery saver
let refuses = false
// Each request is answered at once, or waits to be when held
let holdingAnswers = false
let answers: VoidFunction[] = []

const request = jest.fn(() => {
  const answer = () => {
    if (refuses) throw new DOMException('Battery saver', 'NotAllowedError')
    const lock = new FakeLock()
    locks.push(lock)
    return lock
  }
  if (!holdingAnswers) return Promise.resolve().then(answer)
  return new Promise<FakeLock>((resolve, reject) => {
    answers.push(() => {
      try {
        resolve(answer())
      } catch (error) {
        reject(error)
      }
    })
  })
})

const latest = () => locks.at(-1) as FakeLock

let visibility: DocumentVisibilityState = 'visible'

// As switching tabs or locking the phone does
async function pageIs(state: DocumentVisibilityState) {
  visibility = state
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

// Lets the browser's answers arrive
const settle = () => act(async () => {})

async function turnedOn() {
  const hook = renderHook(() => useWakeLock())
  act(() => hook.result.current.toggle())
  await settle()
  return hook
}

const later = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms)
  })

beforeEach(() => {
  jest.useFakeTimers()
  locks = []
  answers = []
  refuses = false
  holdingAnswers = false
  visibility = 'visible'
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true,
    value: { request },
  })
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => visibility,
  })
})

afterEach(() => {
  jest.useRealTimers()
  delete (navigator as { wakeLock?: unknown }).wakeLock
  delete (document as { visibilityState?: unknown }).visibilityState
})

describe('components/recipe/recipe-details/use-wake-lock', () => {
  it('can’t keep the screen on where the browser has no wake lock', () => {
    delete (navigator as { wakeLock?: unknown }).wakeLock
    const { result } = renderHook(() => useWakeLock())

    expect(result.current.supported).toBe(false)
    act(() => result.current.toggle())
    expect(result.current.on).toBe(false)
  })

  it('keeps the screen on until toggled off', async () => {
    const { result } = await turnedOn()

    expect(result.current.supported).toBe(true)
    expect(request).toHaveBeenCalledWith('screen')
    expect(result.current.on).toBe(true)
    expect(latest().release).not.toHaveBeenCalled()

    act(() => result.current.toggle())

    expect(result.current.on).toBe(false)
    expect(latest().release).toHaveBeenCalled()
    expect(result.current.ended).toBeUndefined()
  })

  it('is on only once the browser keeps the screen on', async () => {
    holdingAnswers = true
    const { result } = renderHook(() => useWakeLock())

    act(() => result.current.toggle())
    expect(result.current.on).toBe(false)

    await act(async () => answers.shift()?.())
    expect(result.current.on).toBe(true)
  })

  it('stays off when the browser won’t keep the screen on', async () => {
    refuses = true

    const { result } = await turnedOn()

    expect(result.current.on).toBe(false)
    expect(result.current.ended).toBe('refused')

    // Trying again starts afresh
    refuses = false
    act(() => result.current.toggle())
    expect(result.current.ended).toBeUndefined()
    await settle()
    expect(result.current.on).toBe(true)
  })

  it('can be cleared of why it ended', async () => {
    refuses = true
    const { result } = await turnedOn()

    act(() => result.current.clearEnded())

    expect(result.current.ended).toBeUndefined()
  })

  it('keeps the screen on again when the page comes back into view', async () => {
    const { result } = await turnedOn()
    const first = latest()

    await pageIs('hidden')
    first.letGo()
    expect(request).toHaveBeenCalledTimes(1)

    await pageIs('visible')

    expect(request).toHaveBeenCalledTimes(2)
    expect(latest()).not.toBe(first)
    expect(result.current.on).toBe(true)
  })

  it('keeps the screen on again on coming back, when the browser let go without saying', async () => {
    await turnedOn()
    const first = latest()

    await pageIs('hidden')
    first.released = true
    await pageIs('visible')

    expect(request).toHaveBeenCalledTimes(2)
    expect(latest()).not.toBe(first)
    expect(latest().release).not.toHaveBeenCalled()
  })

  it('doesn’t ask again on coming back while it still has the screen on', async () => {
    await turnedOn()

    await pageIs('hidden')
    await pageIs('visible')

    expect(request).toHaveBeenCalledTimes(1)
  })

  it('doesn’t ask again on coming back once turned off', async () => {
    const { result } = await turnedOn()
    act(() => result.current.toggle())

    await pageIs('hidden')
    latest().letGo()
    await pageIs('visible')

    expect(request).toHaveBeenCalledTimes(1)
  })

  it('turns off, saying so, when the browser won’t keep it on on coming back', async () => {
    const { result } = await turnedOn()
    await pageIs('hidden')
    latest().letGo()
    refuses = true

    await pageIs('visible')

    expect(result.current.on).toBe(false)
    expect(result.current.ended).toBe('lost')
  })

  it('asks once more when the system lets go while the page is in view', async () => {
    const { result } = await turnedOn()
    const first = latest()

    first.letGo()
    await settle()

    expect(request).toHaveBeenCalledTimes(2)
    expect(latest()).not.toBe(first)
    expect(result.current.on).toBe(true)

    // Turning off lets go of the new one
    act(() => result.current.toggle())
    expect(latest().release).toHaveBeenCalled()
  })

  it('turns off, saying so, when the system lets go and won’t again', async () => {
    const { result } = await turnedOn()
    refuses = true

    latest().letGo()
    await settle()

    expect(request).toHaveBeenCalledTimes(2)
    expect(result.current.on).toBe(false)
    expect(result.current.ended).toBe('lost')
  })

  it('stays on when the browser won’t keep the screen on while the page is hidden, and asks again once it’s back', async () => {
    const { result } = await turnedOn()
    holdingAnswers = true
    latest().letGo()

    // The phone is locked before the browser answers, so it won't
    await pageIs('hidden')
    refuses = true
    await act(async () => answers.shift()?.())

    expect(result.current.ended).toBeUndefined()
    expect(result.current.on).toBe(true)

    refuses = false
    holdingAnswers = false
    await pageIs('visible')

    expect(request).toHaveBeenCalledTimes(3)
    expect(latest().released).toBe(false)
    expect(result.current.on).toBe(true)
  })

  it('holds one lock when it asks again both on coming back and on hearing late that the last one went', async () => {
    const { result } = await turnedOn()
    const first = latest()
    holdingAnswers = true

    // The browser let go while the page was hidden, and says so only once
    // it's back in view
    await pageIs('hidden')
    first.released = true
    await pageIs('visible')
    act(() => {
      first.dispatchEvent(new Event('release'))
    })
    expect(request).toHaveBeenCalledTimes(3)

    await act(async () => {
      for (const answer of answers.splice(0)) answer()
    })
    expect(locks.filter(lock => !lock.released)).toHaveLength(1)

    act(() => result.current.toggle())
    expect(locks.every(lock => lock.released)).toBe(true)
  })

  it('doesn’t ask again after letting go itself', async () => {
    const { result } = await turnedOn()

    act(() => result.current.toggle())
    await settle()

    expect(latest().release).toHaveBeenCalled()
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('lets go of the screen when the page goes', async () => {
    const { unmount } = await turnedOn()

    unmount()

    expect(latest().release).toHaveBeenCalled()
  })

  it('lets go of what the browser gives after the page has gone', async () => {
    holdingAnswers = true
    const { result, unmount } = renderHook(() => useWakeLock())
    act(() => result.current.toggle())

    unmount()
    await act(async () => answers.shift()?.())

    expect(latest().release).toHaveBeenCalled()
  })

  it('lets go of what the browser gives once toggled off meanwhile', async () => {
    holdingAnswers = true
    const { result } = renderHook(() => useWakeLock())
    act(() => result.current.toggle())

    act(() => result.current.toggle())
    await act(async () => answers.shift()?.())

    expect(latest().release).toHaveBeenCalled()
    expect(result.current.on).toBe(false)
  })

  it('turns off after 2 hours without a touch', async () => {
    const { result } = await turnedOn()

    later(2 * HOUR - 1)
    expect(result.current.on).toBe(true)

    later(1)
    expect(result.current.on).toBe(false)
    expect(result.current.ended).toBe('idle')
    expect(latest().release).toHaveBeenCalled()
  })

  it.each([
    ['a tap', () => fireEvent.pointerDown(document.body)],
    ['a key', () => fireEvent.keyDown(document.body, { key: 'ArrowDown' })],
    ['the wheel', () => fireEvent.wheel(document.body)],
    ['scrolling the page', () => fireEvent.scroll(document)],
    [
      'scrolling a part of it',
      () => {
        const part = document.createElement('div')
        document.body.append(part)
        fireEvent.scroll(part)
        part.remove()
      },
    ],
  ])('waits another 2 hours after %s', async (_, touch) => {
    const { result } = await turnedOn()

    later(HOUR)
    touch()
    later(2 * HOUR - 1)
    expect(result.current.on).toBe(true)

    later(1)
    expect(result.current.on).toBe(false)
    expect(result.current.ended).toBe('idle')
  })

  it('turns off rather than on, on coming back after 2 hours untouched', async () => {
    const { result } = await turnedOn()
    await pageIs('hidden')
    latest().letGo()

    // A locked phone's timers can wait, so the clock moves on alone
    jest.setSystemTime(Date.now() + 2 * HOUR)
    await pageIs('visible')

    expect(request).toHaveBeenCalledTimes(1)
    expect(result.current.on).toBe(false)
    expect(result.current.ended).toBe('idle')
  })

  it('stops listening for touches once off', async () => {
    const remove = jest.spyOn(document, 'removeEventListener')
    const { result } = await turnedOn()

    act(() => result.current.toggle())

    for (const type of ['pointerdown', 'keydown', 'wheel', 'scroll']) {
      expect(remove).toHaveBeenCalledWith(type, expect.any(Function), {
        capture: true,
        passive: true,
      })
    }
    expect(remove).toHaveBeenCalledWith(
      'visibilitychange',
      expect.any(Function),
    )
    remove.mockRestore()
  })
})
