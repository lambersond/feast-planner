import { StrictMode, useState } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Modal } from './modal'

function renderOpen(props: Partial<Parameters<typeof Modal>[0]> = {}) {
  const onClose = jest.fn()
  render(
    <Modal title='Plan meals' isOpen onClose={onClose} {...props}>
      <p>Pick a few</p>
    </Modal>,
  )
  return { onClose, dialog: screen.getByRole('dialog') }
}

function OpenerHarness() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type='button' onClick={() => setOpen(true)}>
        Open
      </button>
      <Modal title='Plan meals' isOpen={open} onClose={() => setOpen(false)}>
        <input aria-label='Meals' autoFocus />
      </Modal>
    </>
  )
}

describe('components/common/modal', () => {
  it('renders nothing while closed', () => {
    render(<Modal title='Plan meals'>Pick a few</Modal>)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens as a dialog named by its title', () => {
    renderOpen({ description: 'For the week' })

    const dialog = screen.getByRole('dialog', { name: 'Plan meals' })
    expect(dialog).toHaveAccessibleDescription('For the week')
    expect(screen.getByText('Pick a few')).toBeInTheDocument()
  })

  it('closes from the close button', async () => {
    const { onClose } = renderOpen()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('leaves Escape to its owner to close', () => {
    const { onClose, dialog } = renderOpen()
    const cancel = new Event('cancel', { cancelable: true })

    fireEvent(dialog, cancel)

    expect(cancel.defaultPrevented).toBe(true)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes on a click outside the content', () => {
    const { onClose, dialog } = renderOpen()

    fireEvent.pointerDown(dialog)
    fireEvent.click(dialog)

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('ignores clicks inside, and drags that end outside', () => {
    const { onClose, dialog } = renderOpen()

    fireEvent.pointerDown(screen.getByText('Pick a few'))
    fireEvent.click(dialog)
    fireEvent.click(screen.getByText('Pick a few'))

    expect(onClose).not.toHaveBeenCalled()
  })

  it('can stay open on outside clicks', () => {
    const { onClose, dialog } = renderOpen({ closeOnBackdropClick: false })

    fireEvent.pointerDown(dialog)
    fireEvent.click(dialog)

    expect(onClose).not.toHaveBeenCalled()
  })

  it('stays open in Strict Mode, which closes and reopens it', async () => {
    const onClose = jest.fn()
    render(
      <StrictMode>
        <Modal title='Plan meals' isOpen onClose={onClose}>
          <input aria-label='Meals' autoFocus />
        </Modal>
      </StrictMode>,
    )

    // Let the late close event from the first run arrive
    await act(() => new Promise(resolve => setTimeout(resolve, 10)))

    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toHaveAttribute('open')
    expect(screen.getByRole('textbox', { name: 'Meals' })).toHaveFocus()
  })

  it('tells its owner when the browser closes it', async () => {
    const { onClose, dialog } = renderOpen()

    await act(async () => {
      ;(dialog as HTMLDialogElement).close()
      await new Promise(resolve => setTimeout(resolve, 10))
    })

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('reopens when the browser closes it but its owner keeps it', async () => {
    const onClose = jest.fn()
    render(
      <Modal title='Plan meals' isOpen onClose={onClose}>
        Pick a few
      </Modal>,
    )
    const dialog = screen.getByRole('dialog') as HTMLDialogElement

    await act(async () => {
      dialog.close()
      await new Promise(resolve => setTimeout(resolve, 10))
    })

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(dialog).toHaveAttribute('open')
  })

  it('moves focus in when opened and back when closed', async () => {
    render(<OpenerHarness />)

    await userEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.getByRole('textbox', { name: 'Meals' })).toHaveFocus()

    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus()
  })
})
