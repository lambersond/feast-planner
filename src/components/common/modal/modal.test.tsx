import { StrictMode, useState } from 'react'
import { render, screen, useClick, useUser, within } from '@test-utils'
import { Modal } from './modal'

describe('components/common/modal', () => {
  const defaultProps = {
    isOpen: true,
    onClose: jest.fn(),
    title: 'Modal Title',
  }

  it('should render the modal when isOpen is true', () => {
    const { getByText } = render(<Modal {...defaultProps}>Modal Content</Modal>)

    expect(getByText('Modal Title')).toBeInTheDocument()
    expect(getByText('Modal Content')).toBeInTheDocument()
  })

  it('should not render the modal when isOpen is false', () => {
    const { queryByText } = render(
      <Modal {...defaultProps} isOpen={false}>
        Modal Content
      </Modal>,
    )

    expect(queryByText('Modal Title')).not.toBeInTheDocument()
  })

  it.each([
    ['backdrop', () => screen.getByTestId('modal__backdrop')],
    [
      'close button',
      () =>
        within(screen.getByTestId('modal')).getByRole('button', {
          name: 'Close',
        }),
    ],
  ])('calls onClose when the %s is clicked', async (_, getTarget) => {
    const onCloseMock = jest.fn()
    const click = useClick(
      <Modal {...defaultProps} onClose={onCloseMock}>
        Modal Content
      </Modal>,
    )

    await click(getTarget())

    expect(onCloseMock).toHaveBeenCalledTimes(1)
  })

  // Food Picker's additions

  it('is a modal dialog named by its title', () => {
    render(<Modal {...defaultProps}>Modal Content</Modal>)

    const dialog = screen.getByRole('dialog', { name: 'Modal Title' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
  })

  // Printed while it's open, the page prints without it over it
  it('stays off paper', () => {
    render(<Modal {...defaultProps}>Modal Content</Modal>)

    expect(screen.getByRole('dialog').parentElement).toHaveClass('print:hidden')
  })

  it('is described by its subtitle', () => {
    render(
      <Modal {...defaultProps} subtitle={<p>For the week</p>}>
        Modal Content
      </Modal>,
    )

    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(
      'For the week',
    )
  })

  it('closes on Escape', async () => {
    const onClose = jest.fn()
    const { user } = useUser(
      <Modal {...defaultProps} onClose={onClose}>
        Modal Content
      </Modal>,
    )

    await user.keyboard('{Escape}')

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('leaves Escape alone when something inside used it', async () => {
    const onClose = jest.fn()
    const { user } = useUser(
      <Modal {...defaultProps} onClose={onClose}>
        <input
          aria-label='Search'
          onKeyDown={event => {
            if (event.key === 'Escape') event.preventDefault()
          }}
        />
      </Modal>,
    )

    await user.click(screen.getByRole('textbox', { name: 'Search' }))
    await user.keyboard('{Escape}')

    expect(onClose).not.toHaveBeenCalled()
  })

  it('only closes the modal on top on Escape', async () => {
    const onCloseBottom = jest.fn()
    const onCloseTop = jest.fn()
    const { user } = useUser(
      <>
        <Modal {...defaultProps} title='Bottom' onClose={onCloseBottom}>
          Bottom content
        </Modal>
        <Modal {...defaultProps} title='Top' onClose={onCloseTop}>
          Top content
        </Modal>
      </>,
    )

    await user.keyboard('{Escape}')

    expect(onCloseTop).toHaveBeenCalledTimes(1)
    expect(onCloseBottom).not.toHaveBeenCalled()
  })

  it('can ignore backdrop clicks', async () => {
    const onClose = jest.fn()
    const click = useClick(
      <Modal {...defaultProps} onClose={onClose} closeOnBackdropClick={false}>
        Modal Content
      </Modal>,
    )

    await click(screen.getByTestId('modal__backdrop'))

    expect(onClose).not.toHaveBeenCalled()
  })

  it('keeps Tab inside the modal', async () => {
    const { user } = useUser(
      <>
        <button type='button'>Behind</button>
        <Modal {...defaultProps}>
          <input aria-label='Name' autoFocus />
        </Modal>
      </>,
    )
    const name = screen.getByRole('textbox', { name: 'Name' })
    const close = screen.getByRole('button', { name: 'Close' })

    const behind = screen.getByRole('button', { name: 'Behind' })

    // The close button comes first, then the field
    expect(name).toHaveFocus()
    await user.tab()
    expect(close).toHaveFocus()
    await user.tab({ shift: true })
    expect(name).toHaveFocus()
    await user.tab({ shift: true })
    expect(close).toHaveFocus()
    await user.tab({ shift: true })
    expect(behind).not.toHaveFocus()
    expect(name).toHaveFocus()
  })

  it('keeps Tab inside the modal when the last field isn’t shown', async () => {
    const { user } = useUser(
      <Modal {...defaultProps}>
        <input aria-label='Name' autoFocus />
        <input type='file' aria-label='Photo' className='hidden' />
      </Modal>,
    )
    // jsdom has no styles, so it can't tell the file input is hidden
    screen.getByLabelText('Photo').checkVisibility = () => false
    const name = screen.getByRole('textbox', { name: 'Name' })
    const close = screen.getByRole('button', { name: 'Close' })

    await user.tab()
    expect(close).toHaveFocus()
    await user.tab({ shift: true })
    expect(name).toHaveFocus()
  })

  it('brings focus back in when what had it goes away', async () => {
    function Vanishing() {
      const [shown, setShown] = useState(true)
      return (
        <>
          <button type='button'>Behind</button>
          <Modal {...defaultProps}>
            <input aria-label='Name' />
            {shown && (
              <button type='button' onClick={() => setShown(false)}>
                Remove me
              </button>
            )}
          </Modal>
        </>
      )
    }
    const { user } = useUser(<Vanishing />)

    await user.click(screen.getByRole('button', { name: 'Remove me' }))
    expect(document.body).toHaveFocus()

    await user.tab()
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus()
    await user.tab({ shift: true })
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus()
  })

  it('leaves Tab to the modal on top', async () => {
    const { user } = useUser(
      <>
        <Modal {...defaultProps} title='Bottom'>
          <input aria-label='Bottom field' />
        </Modal>
        <Modal {...defaultProps} title='Top'>
          <input aria-label='Top field' autoFocus />
        </Modal>
      </>,
    )
    const top = within(screen.getByRole('dialog', { name: 'Top' }))

    await user.tab()
    expect(top.getByRole('button', { name: 'Close' })).toHaveFocus()
    await user.tab()
    expect(top.getByRole('textbox', { name: 'Top field' })).toHaveFocus()
  })

  function Opener({ strict = false }: Readonly<{ strict?: boolean }>) {
    const [open, setOpen] = useState(false)
    const ui = (
      <>
        <button type='button' onClick={() => setOpen(true)}>
          Open
        </button>
        <Modal title='Plan meals' isOpen={open} onClose={() => setOpen(false)}>
          <input aria-label='Meals' autoFocus />
        </Modal>
      </>
    )
    return strict ? <StrictMode>{ui}</StrictMode> : ui
  }

  it.each([
    ['', false],
    [' in Strict Mode', true],
  ])(
    'moves focus in on open and back to the opener on close%s',
    async (_, strict) => {
      const { user } = useUser(<Opener strict={strict} />)

      await user.click(screen.getByRole('button', { name: 'Open' }))
      expect(screen.getByRole('textbox', { name: 'Meals' })).toHaveFocus()

      await user.click(screen.getByRole('button', { name: 'Close' }))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus()
    },
  )

  // The content takes what the header leaves by the layout alone, so it
  // resizes with the panel, and scrolling past its ends stays in it
  it('scrolls its content in the space the header leaves', () => {
    render(<Modal {...defaultProps}>Modal Content</Modal>)

    const panel = screen.getByRole('dialog')
    const [header, content] = panel.children
    expect(panel).toHaveClass('flex', 'flex-col', 'max-h-full')
    expect(header).toHaveClass('shrink-0')
    expect(content).toHaveClass(
      'min-h-0',
      'flex-auto',
      'overflow-y-auto',
      'overscroll-contain',
    )
    // No height set from measuring the header
    expect(content).not.toHaveAttribute('style')
  })

  // The smallest comfortable tap, in a header no taller than before
  it('has a close button 44 px across', () => {
    render(<Modal {...defaultProps}>Modal Content</Modal>)

    expect(screen.getByRole('button', { name: 'Close' })).toHaveClass(
      'min-h-11',
      'min-w-11',
      '-my-1.5',
    )
  })

  it('focuses the modal itself when nothing inside takes focus', () => {
    render(<Modal {...defaultProps}>Just text</Modal>)

    expect(screen.getByRole('dialog')).toHaveFocus()
  })
})
