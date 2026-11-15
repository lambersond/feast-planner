import { useState } from 'react'
import { useUser } from '@test-utils'
import { act, fireEvent, within } from '@testing-library/react'
import { Popover } from './popover'

// Opened from outside, as by a long press, which it asks to close
function Opened() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type='button' onClick={() => setOpen(true)}>
        Hold
      </button>
      <Popover
        asChild
        trigger='contextmenu'
        open={open}
        onOpenChange={setOpen}
        content={<p>content</p>}
      >
        <button type='button'>Chili</button>
      </Popover>
    </>
  )
}

describe('components/common/popover', () => {
  it('should open & close popover on click', async () => {
    const { getByText, queryByText, user } = useUser(
      <Popover content='content'>My Popover</Popover>,
    )

    await user.click(getByText('My Popover'))

    expect(getByText('content')).toBeInTheDocument()

    await user.click(getByText('My Popover'))

    expect(queryByText('content')).not.toBeInTheDocument()
  })

  // Printed while it's open, the page prints without it over it
  it('stays off paper', async () => {
    const { getByText, user } = useUser(
      <Popover content='content'>My Popover</Popover>,
    )

    await user.click(getByText('My Popover'))

    expect(getByText('content')).toHaveClass('print:hidden')
  })

  it('should handle component as trigger', async () => {
    const { getByText, user } = useUser(
      <Popover asChild content='content'>
        <button>trigger-as-button</button>
      </Popover>,
    )

    await user.click(getByText('trigger-as-button'))

    expect(getByText('content')).toBeInTheDocument()
  })

  it('should handle component as content', async () => {
    const { getByText, user } = useUser(
      <Popover
        asChild
        content={
          <div>
            <p>content-as-component</p>
          </div>
        }
      >
        trigger
      </Popover>,
    )

    await user.click(getByText('trigger'))

    expect(getByText('content-as-component')).toBeInTheDocument()
  })

  it('should handle kebab icon as trigger', async () => {
    const { getByTestId, getByText, user } = useUser(
      <Popover asKabab content='content' />,
    )

    await user.click(getByTestId('MoreVertIcon'))

    expect(getByText('content')).toBeInTheDocument()
  })

  describe('opened from outside', () => {
    it('opens when it’s told to, and asks to close', async () => {
      const { getByRole, queryByText, user } = useUser(<Opened />)

      await user.click(getByRole('button', { name: 'Hold' }))
      expect(queryByText('content')).toBeInTheDocument()

      await user.keyboard('{Escape}')
      expect(queryByText('content')).not.toBeInTheDocument()
    })

    it('only asks to open on a right-click, keeping the browser’s menu shut', () => {
      const onOpenChange = jest.fn()
      const { getByRole, queryByText } = useUser(
        <Popover
          asChild
          trigger='contextmenu'
          open={false}
          onOpenChange={onOpenChange}
          content='content'
        >
          <button type='button'>Chili</button>
        </Popover>,
      )

      const shown = fireEvent.contextMenu(
        getByRole('button', { name: 'Chili' }),
      )

      expect(shown).toBe(false)
      expect(onOpenChange).toHaveBeenCalledWith(true)
      // Whoever opens it says when it's open
      expect(queryByText('content')).not.toBeInTheDocument()
    })
  })

  describe('in a modal', () => {
    const inModal = () =>
      useUser(
        <div role='dialog' aria-label='Edit recipe'>
          <Popover asChild content='content'>
            <button type='button'>Open</button>
          </Popover>
        </div>,
      )

    it('opens inside it, so it shows above it and Tab goes through it', async () => {
      const { getByRole, user } = inModal()

      await user.click(getByRole('button', { name: 'Open' }))

      expect(
        within(getByRole('dialog', { name: 'Edit recipe' })).getByText(
          'content',
        ),
      ).toBeInTheDocument()
    })

    it('takes Escape before the modal hears it', async () => {
      // Listening on the document, as a modal does
      const onKeyDown = jest.fn()
      document.addEventListener('keydown', onKeyDown)
      const { getByRole, queryByText, user } = inModal()

      await user.click(getByRole('button', { name: 'Open' }))
      // Where focus is once it's left the popover, so only the document hears
      // the key, as it does any key in the app
      act(() => (document.activeElement as HTMLElement).blur())
      await user.keyboard('{Escape}')

      expect(queryByText('content')).not.toBeInTheDocument()
      expect(onKeyDown).not.toHaveBeenCalled()
      document.removeEventListener('keydown', onKeyDown)
    })
  })
})
