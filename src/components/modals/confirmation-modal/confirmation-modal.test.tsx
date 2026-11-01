import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ModalProvider } from '@/components/modals/modal-provider'
import { useModals } from '@/hooks/use-modals'

function Opener({ onConfirm }: Readonly<{ onConfirm: () => unknown }>) {
  const { openModal } = useModals()
  return (
    <button
      type='button'
      onClick={() =>
        openModal('ConfirmationModal', {
          title: 'Delete this recipe?',
          message: '“Tomato Soup” will be deleted for good.',
          confirmLabel: 'Delete recipe',
          onConfirm,
        })
      }
    >
      Delete
    </button>
  )
}

async function openConfirmation(onConfirm: () => unknown) {
  render(
    <ModalProvider>
      <Opener onConfirm={onConfirm} />
    </ModalProvider>,
  )
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
  return screen.findByRole('dialog', { name: 'Delete this recipe?' })
}

describe('components/modals/confirmation-modal', () => {
  it('starts on Cancel, which closes without confirming', async () => {
    const onConfirm = jest.fn()
    const dialog = await openConfirmation(onConfirm)

    const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
    expect(cancel).toHaveFocus()
    await userEvent.click(cancel)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('waits for the action to finish, then closes', async () => {
    let finish: VoidFunction | undefined
    const onConfirm = jest.fn(
      () =>
        new Promise<void>(resolve => {
          finish = resolve
        }),
    )
    const dialog = await openConfirmation(onConfirm)

    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Delete recipe' }),
    )
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(
      within(dialog).getByRole('button', { name: 'Delete recipe' }),
    ).toBeDisabled()

    await act(async () => finish?.())
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
  })

  it('stays open and explains when the action fails', async () => {
    const dialog = await openConfirmation(() =>
      Promise.reject(new Error("The recipe couldn't be deleted. Try again.")),
    )

    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Delete recipe' }),
    )

    expect(
      await within(dialog).findByText(
        "The recipe couldn't be deleted. Try again.",
      ),
    ).toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'Delete recipe' }),
    ).toBeEnabled()
  })
})
