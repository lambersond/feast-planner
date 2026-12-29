import { createRef } from 'react'
import { render, screen, within } from '@testing-library/react'
import { UndoAlert } from './undo-alert'

describe('components/common/undo-alert', () => {
  it('stays on the page with nothing to say, so each message is a change to it', () => {
    const undoRef = createRef<HTMLButtonElement>()
    const { rerender } = render(<UndoAlert undoing={false} undoRef={undoRef} />)
    const status = screen.getByRole('status')
    expect(status).toBeEmptyDOMElement()

    rerender(
      <UndoAlert
        message='Marked yesterday’s dinner cooked.'
        undoing={false}
        undoRef={undoRef}
        onUndo={jest.fn()}
      />,
    )

    // The same status, and only one, so the message is said once
    expect(screen.getByRole('status')).toBe(status)
    expect(status).toHaveTextContent('Marked yesterday’s dinner cooked.')
    const undo = within(status).getByRole('button', { name: 'Undo' })
    expect(undo).toBe(undoRef.current)
    // As big as a finger needs
    expect(undo).toHaveClass('h-11')
  })

  it('links to where to go next when there’s no Undo', () => {
    render(
      <UndoAlert
        message='Added to dinner tomorrow.'
        undoing={false}
        link={{ href: '/shopping-list', label: 'Shopping list' }}
      />,
    )

    const link = within(screen.getByRole('status')).getByRole('link', {
      name: 'Shopping list',
    })
    expect(link).toHaveAttribute('href', '/shopping-list')
    // As big as a finger needs
    expect(link).toHaveClass('h-11')
  })
})
