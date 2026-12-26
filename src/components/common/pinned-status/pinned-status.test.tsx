import { render, screen, within } from '@testing-library/react'
import { PinnedStatus } from './pinned-status'

describe('components/common/pinned-status', () => {
  it('keeps what was done, with Undo, and why a change failed in sight, and is out of the way with nothing to say', () => {
    const { container, rerender } = render(<PinnedStatus undoing={false} />)
    const pinned = container.firstElementChild as HTMLElement
    expect(pinned).toHaveClass('absolute')
    expect(screen.getByRole('status')).toBeEmptyDOMElement()

    rerender(
      <PinnedStatus
        message='Took rice out of your pantry.'
        undoing={false}
        onUndo={jest.fn()}
        error='That couldn’t be saved. Try again.'
      />,
    )

    expect(pinned).toHaveClass('sticky')
    expect(within(pinned).getByRole('status')).toHaveTextContent(
      'Took rice out of your pantry.',
    )
    expect(within(pinned).getByRole('button', { name: 'Undo' })).toBeVisible()
    expect(within(pinned).getByRole('alert')).toHaveTextContent(
      'That couldn’t be saved. Try again.',
    )
  })
})
