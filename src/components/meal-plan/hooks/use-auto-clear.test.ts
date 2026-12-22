import { act, renderHook } from '@testing-library/react'
import { useAutoClear } from './use-auto-clear'

// A meal marked cooked, as a page keeps it, a new object each time
const cooked = () => ({ message: 'Marked yesterday’s dinner cooked.' })

type Done = ReturnType<typeof cooked>
type Props = {
  done: Done | undefined
  shown: boolean
  clear: (done: Done) => void
}

// Starts with something done shown, then returns what draws it again with
// changes, as its page does
function renderAutoClear(props: Partial<Props>) {
  const first: Props = {
    done: cooked(),
    shown: true,
    clear: jest.fn(),
    ...props,
  }
  const { result, rerender } = renderHook(
    ({ done, shown, clear }: Props) => useAutoClear(done, shown, clear),
    { initialProps: first },
  )
  const redraw = (changes: Partial<Props>) => rerender({ ...first, ...changes })
  return { result, redraw, first }
}

const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms))

beforeEach(() => {
  jest.useFakeTimers()
})

afterEach(() => {
  jest.useRealTimers()
})

describe('components/meal-plan/hooks/use-auto-clear', () => {
  it('clears 8 seconds after it’s done, however often the page draws again', () => {
    const { redraw, first } = renderAutoClear({})

    wait(5000)
    // The page draws again each minute, with a new clear each time
    const clear = jest.fn()
    redraw({ clear })
    wait(2999)
    expect(clear).not.toHaveBeenCalled()

    wait(1)
    expect(clear).toHaveBeenCalledWith(first.done)
    expect(clear).toHaveBeenCalledTimes(1)
  })

  it('gives something new done the whole 8 seconds, even in the same words', () => {
    const clear = jest.fn()
    const { redraw } = renderAutoClear({ clear })

    wait(5000)
    const next = cooked()
    redraw({ done: next })
    wait(7999)
    expect(clear).not.toHaveBeenCalled()

    wait(1)
    expect(clear).toHaveBeenCalledWith(next)
  })

  it('clears nothing without something done', () => {
    const clear = jest.fn()
    renderAutoClear({ done: undefined, clear })

    wait(60_000)

    expect(clear).not.toHaveBeenCalled()
  })

  it('waits while a pointer is on it, then starts again once it leaves', () => {
    const clear = jest.fn()
    const { result } = renderAutoClear({ clear })

    wait(5000)
    act(() => result.current.pauseOnPointer.onPointerOver())
    wait(60_000)
    expect(clear).not.toHaveBeenCalled()

    act(() => result.current.pauseOnPointer.onPointerLeave())
    wait(7999)
    expect(clear).not.toHaveBeenCalled()

    wait(1)
    expect(clear).toHaveBeenCalledTimes(1)
  })

  it('keeps waiting for something new done under a pointer still on it', () => {
    const clear = jest.fn()
    const { result, redraw } = renderAutoClear({ clear })

    act(() => result.current.pauseOnPointer.onPointerOver())
    // Its message takes the place of the one under the pointer, with no over
    redraw({ done: cooked() })
    wait(60_000)
    expect(clear).not.toHaveBeenCalled()

    act(() => result.current.pauseOnPointer.onPointerLeave())
    wait(8000)
    expect(clear).toHaveBeenCalledTimes(1)
  })

  it('runs while it’s hidden, letting go of a pointer that was on it', () => {
    const clear = jest.fn()
    const { result, redraw } = renderAutoClear({ clear })

    act(() => result.current.pauseOnPointer.onPointerOver())
    // Another plan or week shows, with no leave from the message gone
    redraw({ shown: false })
    wait(8000)

    expect(clear).toHaveBeenCalledTimes(1)
  })

  it('stays once held, as Undo does, until something new is done', () => {
    const clear = jest.fn()
    const { result, redraw } = renderAutoClear({ clear })

    act(() => result.current.hold())
    // Hidden and shown again, as by another plan and back
    redraw({ shown: false })
    redraw({ shown: true })
    wait(60_000)
    expect(clear).not.toHaveBeenCalled()

    redraw({ done: cooked() })
    wait(8000)
    expect(clear).toHaveBeenCalledTimes(1)
  })
})
