import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AssistantImport } from './assistant-import'
import { RECIPE_PROMPT } from './paste-reader/recipe-prompt'
import { usePasteRecipe } from './use-paste-recipe'
import { Modal } from '@/components/common'

const onClose = jest.fn()

// The section as Add a recipe has it, in a modal
function Section({ disabled = false }: Readonly<{ disabled?: boolean }>) {
  const paste = usePasteRecipe(jest.fn())
  return (
    <Modal title='Add a recipe' isOpen onClose={onClose}>
      <AssistantImport paste={paste} disabled={disabled} />
    </Modal>
  )
}

const button = (name: string) => screen.getByRole('button', { name })

describe('components/recipe/recipe-import/assistant-import', () => {
  it('copies the recipe prompt, and says so', async () => {
    const user = userEvent.setup()
    render(<Section />)

    await user.click(button('Copy recipe prompt'))

    await expect(navigator.clipboard.readText()).resolves.toBe(RECIPE_PROMPT)
    expect(button('Copied')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Prompt copied. Paste it into a chat with your assistant.',
    )
  })

  it('shows the prompt to copy by hand, all selected, when the browser won’t copy it', async () => {
    const user = userEvent.setup()
    jest
      .spyOn(navigator.clipboard, 'writeText')
      .mockRejectedValue(new Error('Not allowed'))
    render(<Section />)

    await user.click(button('Copy recipe prompt'))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your browser didn’t let Feast Planner copy the prompt. Copy it from the box below.',
    )
    const prompt = screen.getByRole('textbox', { name: 'Recipe prompt' })
    expect(prompt.closest('details')).toHaveAttribute('open')
    expect(prompt).toHaveFocus()
    expect(prompt).toHaveValue(RECIPE_PROMPT)
    const box = prompt as HTMLTextAreaElement
    expect([box.selectionStart, box.selectionEnd]).toEqual([
      0,
      RECIPE_PROMPT.length,
    ])
  })

  it('opens the paste box ready to paste into, and Escape closes it, not the modal', async () => {
    const user = userEvent.setup()
    render(<Section />)

    await user.click(button('Paste a recipe'))

    const box = screen.getByRole('textbox', { name: 'Your assistant’s answer' })
    expect(box).toHaveFocus()
    expect(box).toHaveAccessibleDescription(
      'Paste its whole answer. Anything before or after the recipe is left out. The recipe gets the label “ai drafted”, which you can remove.',
    )
    expect(
      screen.queryByRole('button', { name: 'Copy recipe prompt' }),
    ).not.toBeInTheDocument()

    await user.keyboard('{Escape}')

    expect(box).not.toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
    expect(button('Paste a recipe')).toHaveFocus()
  })

  it('waits while a link or photos are read', () => {
    render(<Section disabled />)

    expect(button('Copy recipe prompt')).toBeDisabled()
    expect(button('Paste a recipe')).toBeDisabled()
  })
})
