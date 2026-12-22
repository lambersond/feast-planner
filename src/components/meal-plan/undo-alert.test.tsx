import { createRef } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { UndoAlert } from './undo-alert'
import type { UndoAlertProps } from './types'

// A meal marked cooked, as each page says it, a new object each time
const cooked = () => ({ message: 'Marked yesterday’s dinner cooked.' })
const onUndo = jest.fn()

// Draws the message, then returns what draws it again with changes, as
// its page does
function renderAlert(props: Partial<UndoAlertProps>) {
  const first: UndoAlertProps = {
    done: cooked(),
    undoing: false,
    undoRef: createRef(),
    onUndo,
    ...props,
  }
  const { rerender } = render(<UndoAlert {...first} />)
  return (changes: Partial<UndoAlertProps>) =>
    rerender(<UndoAlert {...first} {...changes} />)
}

const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms))

beforeEach(() => {
  jest.useFakeTimers()
})

afterEach(() => {
  jest.useRealTimers()
})

describe('components/meal-plan/undo-alert', () => {
  it('clears once it’s shown for 8 seconds, however often the page draws again', () => {
    const before = jest.fn()
    const redraw = renderAlert({ onClear: before })

    wait(5000)
    // The page draws again each minute, with a new onClear each time
    const onClear = jest.fn()
    redraw({ onClear })
    wait(2999)
    expect(onClear).not.toHaveBeenCalled()

    wait(1)
    expect(onClear).toHaveBeenCalledTimes(1)
    expect(before).not.toHaveBeenCalled()
  })

  it('shows something new done for the whole 8 seconds, even in the same words', () => {
    const onClear = jest.fn()
    const redraw = renderAlert({ onClear })

    wait(5000)
    redraw({ done: cooked() })
    wait(7999)
    expect(onClear).not.toHaveBeenCalled()

    wait(1)
    expect(onClear).toHaveBeenCalledTimes(1)
  })

  it('waits while a pointer is on it, then starts again once it leaves', () => {
    const onClear = jest.fn()
    renderAlert({ onClear })

    wait(5000)
    fireEvent.pointerEnter(screen.getByRole('status'))
    wait(60_000)
    expect(onClear).not.toHaveBeenCalled()

    fireEvent.pointerLeave(screen.getByRole('status'))
    wait(7999)
    expect(onClear).not.toHaveBeenCalled()

    wait(1)
    expect(onClear).toHaveBeenCalledTimes(1)
  })

  it('stays once Undo is pressed, even when it fails, until something new is done', () => {
    const onClear = jest.fn()
    const redraw = renderAlert({ onClear })

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(onUndo).toHaveBeenCalledTimes(1)
    redraw({ undoing: true })
    wait(30_000)
    // It couldn't be put back
    redraw({ undoing: false })
    wait(30_000)
    expect(onClear).not.toHaveBeenCalled()

    // Another meal marked cooked, in the same words
    redraw({ done: cooked() })
    wait(8000)
    expect(onClear).toHaveBeenCalledTimes(1)
  })
})
