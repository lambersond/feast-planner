import { useState } from 'react'
import { render, screen, useUser } from '@test-utils'
import { Drawer } from './drawer'

const props = { isOpen: true, onClose: jest.fn(), title: 'Daily meal reminder' }

// A page with a button that opens the drawer, and closes it again
function Opener() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type='button' onClick={() => setOpen(true)}>
        Open
      </button>
      <Drawer {...props} isOpen={open} onClose={() => setOpen(false)}>
        <p>Remind me</p>
      </Drawer>
    </>
  )
}

describe('components/common/drawer', () => {
  it('shows nothing while it’s closed', () => {
    render(
      <Drawer {...props} isOpen={false}>
        <p>Remind me</p>
      </Drawer>,
    )

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByText('Remind me')).not.toBeInTheDocument()
  })

  it('is a modal dialog named by its title heading, with focus on it', () => {
    render(
      <Drawer {...props}>
        <p>Remind me</p>
      </Drawer>,
    )

    const dialog = screen.getByRole('dialog', { name: 'Daily meal reminder' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(
      screen.getByRole('heading', { name: 'Daily meal reminder', level: 2 }),
    ).toBeInTheDocument()
    expect(dialog).toHaveTextContent('Remind me')
    expect(dialog).toHaveFocus()
  })

  it.each([
    ['its Close button', () => screen.getByRole('button', { name: 'Close' })],
    ['a tap beside it', () => screen.getByTestId('drawer__backdrop')],
  ])('closes from %s', async (_, target) => {
    const onClose = jest.fn()
    const { user } = useUser(
      <Drawer {...props} onClose={onClose}>
        <p>Remind me</p>
      </Drawer>,
    )

    await user.click(target())

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes on Escape', async () => {
    const onClose = jest.fn()
    const { user } = useUser(
      <Drawer {...props} onClose={onClose}>
        <p>Remind me</p>
      </Drawer>,
    )

    await user.keyboard('{Escape}')

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  // The smallest comfortable tap
  it('has a Close button 44 px across', () => {
    render(
      <Drawer {...props}>
        <p>Remind me</p>
      </Drawer>,
    )

    expect(screen.getByRole('button', { name: 'Close' })).toHaveClass(
      'min-h-11',
      'min-w-11',
    )
  })

  it('gives focus back to what opened it once it’s closed', async () => {
    const { user } = useUser(<Opener />)

    await user.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.getByRole('dialog')).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus()
  })

  // jsdom draws no CSS, so this checks what the browser's given
  it('slides in from the right, as wide as a phone and 480 px at most, unless motion’s reduced', () => {
    render(
      <Drawer {...props}>
        <p>Remind me</p>
      </Drawer>,
    )

    expect(screen.getByRole('dialog')).toHaveClass(
      'w-full',
      'max-w-120',
      'starting:translate-x-full',
      'transition-transform',
      'motion-reduce:transition-none',
    )
    expect(screen.getByRole('dialog').parentElement).toHaveClass('justify-end')
  })

  // Printed while it's open, the page prints without it over it
  it('stays off paper', () => {
    render(
      <Drawer {...props}>
        <p>Remind me</p>
      </Drawer>,
    )

    expect(screen.getByRole('dialog').parentElement).toHaveClass('print:hidden')
  })
})
