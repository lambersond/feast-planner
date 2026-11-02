import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StaysPrivate } from './stays-private'

const DETAILS =
  'Locked because it was imported from another site, so it stays private.'

const lock = () =>
  screen.getByRole('button', { name: 'Imported: why it’s locked' })

describe('components/recipe/stays-private', () => {
  it('says “Imported” beside the lock, and why when pressed', async () => {
    render(<StaysPrivate details={DETAILS} />)

    // Pressed in a form, it doesn't save it
    expect(lock()).toHaveAttribute('type', 'button')
    expect(lock()).toHaveTextContent(/^Imported$/)
    expect(screen.queryByText(DETAILS)).not.toBeInTheDocument()

    await userEvent.click(lock())
    expect(screen.getByRole('tooltip')).toHaveTextContent(DETAILS)
    expect(lock()).toHaveAccessibleDescription(DETAILS)
  })

  it('says why on Enter, not on focus alone, and stops on a second press', async () => {
    render(<StaysPrivate details={DETAILS} />)

    await userEvent.tab()
    expect(lock()).toHaveFocus()
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('tooltip')).toHaveTextContent(DETAILS)
    await userEvent.click(lock())
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('stops saying why on Escape, which the modal it’s in doesn’t then hear', async () => {
    // Listening on the document, as a modal does
    const onKeyDown = jest.fn()
    document.addEventListener('keydown', onKeyDown)
    render(<StaysPrivate details={DETAILS} />)

    await userEvent.click(lock())
    // Where focus is after a click in Safari, which doesn't focus buttons
    act(() => lock().blur())
    await userEvent.keyboard('{Escape}')

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    expect(onKeyDown).not.toHaveBeenCalled()
    document.removeEventListener('keydown', onKeyDown)
  })
})
