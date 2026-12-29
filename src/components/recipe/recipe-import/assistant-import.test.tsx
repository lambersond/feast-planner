import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AssistantImport } from './assistant-import'
import { RECIPE_PROMPT } from './paste-reader/recipe-prompt'
import { usePasteRecipe } from './use-paste-recipe'
import { Modal } from '@/components/common'

// The way as Add a recipe has it, in a modal
function Section() {
  const paste = usePasteRecipe(jest.fn())
  return (
    <Modal title='Add a recipe' isOpen onClose={jest.fn()}>
      <AssistantImport
        paste={paste}
        linkReading={false}
        onAllWays={jest.fn()}
      />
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
    expect(
      screen.getByText(
        'Prompt copied. Paste it into a chat with your assistant.',
      ),
    ).toHaveAttribute('role', 'status')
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
})
