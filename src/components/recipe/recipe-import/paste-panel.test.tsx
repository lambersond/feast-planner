import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PastePanel } from './paste-panel'
import { RECIPE_PROMPT } from './paste-reader/recipe-prompt'
import {
  CHATGPT_MARKDOWN,
  INGREDIENTS_ONLY,
  OUR_FORMAT_WITH_CHAT,
  ROLLS_AND_FROSTING,
} from './paste-reader/samples'
import { usePasteRecipe } from './use-paste-recipe'
import type { ImportedRecipe } from './types'

const onImported = jest.fn<void, [ImportedRecipe]>()

// The box, open, as the AI assistant section shows it
function Panel({ onClose = jest.fn() }: Readonly<{ onClose?: VoidFunction }>) {
  const paste = usePasteRecipe(onImported)
  return <PastePanel paste={paste} disabled={false} onClose={onClose} />
}

const box = () =>
  screen.getByRole('textbox', { name: 'Your assistant’s answer' })
const button = (name: string) => screen.getByRole('button', { name })

// As a paste, a keyboard's clipboard chip or a drop changes it: all at once
const putIn = (text: string) =>
  fireEvent.change(box(), { target: { value: text } })

// Ingredients, but in our format, so the assistant was given the prompt
const FORMAT_WITHOUT_STEPS = `Feast Planner recipe v1
Title: Bread

Ingredients:
- 2 cups flour
- 1 cup water

End of recipe`

const NO_STEPS_NOTE =
  'Feast Planner couldn\'t find the steps. Please send the whole recipe again, with numbered steps under "Steps:".'

describe('components/recipe/recipe-import/paste-panel', () => {
  it('reads what comes into the empty box all at once, and opens the review', () => {
    render(<Panel />)

    putIn(OUR_FORMAT_WITH_CHAT)

    expect(onImported).toHaveBeenCalledTimes(1)
    const [imported] = onImported.mock.calls[0]
    expect(imported).toMatchObject({
      found: true,
      fromAssistant: true,
      warnings: [],
      recipe: {
        title: "Grandma's Lasagna",
        tags: ['ai drafted', 'dinner', 'pasta'],
        sourceUrl: '',
        public: false,
      },
    })
  })

  it('reads what’s typed only when asked', async () => {
    render(<Panel />)

    expect(button('Read recipe')).toBeDisabled()
    await userEvent.type(box(), 'Ingredients:{Enter}- 2 cups flour')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    await userEvent.click(button('Read recipe'))

    expect(screen.getByRole('alert')).toHaveTextContent('No steps found.')
    // Back in the box, ready for the next paste
    expect(box()).toHaveFocus()
  })

  it('moves to what it says on a phone, closing its keyboard, and Escape there closes the box', () => {
    const scrollIntoView = jest.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    const matchMedia = jest.mocked(globalThis.matchMedia)
    const computer = matchMedia.getMockImplementation()!
    matchMedia.mockImplementation(query => ({
      ...computer(query),
      matches: query === '(pointer: coarse)',
    }))
    const onClose = jest.fn()
    try {
      render(<Panel onClose={onClose} />)
      putIn(INGREDIENTS_ONLY)

      expect(box()).not.toHaveFocus()
      expect(document.activeElement).toContainElement(screen.getByRole('alert'))
      expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start' })

      fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
      expect(onClose).toHaveBeenCalled()
    } finally {
      matchMedia.mockImplementation(computer)
    }
  })

  it('says what’s wrong above the text, which stays, and offers the prompt', () => {
    render(<Panel />)

    putIn(INGREDIENTS_ONLY)

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('No steps found.')
    expect(alert).toHaveTextContent('Ask your assistant for the method.')
    expect(alert).toHaveTextContent(
      "If you didn't start with our prompt, paste it into that chat first.",
    )
    expect(button('Copy recipe prompt')).toBeInTheDocument()
    expect(box()).toHaveValue(INGREDIENTS_ONLY)
    expect(onImported).not.toHaveBeenCalled()

    // Changing the text hides it until it's read again
    fireEvent.change(box(), { target: { value: `${INGREDIENTS_ONLY}\n` } })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('doesn’t offer the prompt when the answer came from it', () => {
    render(<Panel />)

    putIn(FORMAT_WITHOUT_STEPS)

    expect(screen.getByRole('alert')).toHaveTextContent('No steps found.')
    expect(
      screen.queryByRole('button', { name: 'Copy recipe prompt' }),
    ).not.toBeInTheDocument()
  })

  it('copies a message for the assistant and empties the box for its new answer', async () => {
    const user = userEvent.setup()
    render(<Panel />)
    putIn(INGREDIENTS_ONLY)

    await user.click(button('Copy a message for your assistant'))

    await expect(navigator.clipboard.readText()).resolves.toBe(NO_STEPS_NOTE)
    expect(box()).toHaveValue('')
    expect(screen.getByRole('alert')).toHaveTextContent('No steps found.')
    expect(
      screen.getByText(
        'Copied. Send it to your assistant, then paste its new answer here.',
      ),
    ).toBeInTheDocument()

    // Its new answer is read as soon as it's pasted
    putIn(OUR_FORMAT_WITH_CHAT)
    expect(onImported).toHaveBeenCalled()
  })

  it('shows the message to copy by hand when the browser won’t copy it', async () => {
    const user = userEvent.setup()
    jest
      .spyOn(navigator.clipboard, 'writeText')
      .mockRejectedValue(new Error('Not allowed'))
    render(<Panel />)
    putIn(INGREDIENTS_ONLY)

    await user.click(button('Copy a message for your assistant'))

    expect(
      screen.getByRole('textbox', { name: 'Message for your assistant' }),
    ).toHaveValue(NO_STEPS_NOTE)
    expect(box()).toHaveValue(INGREDIENTS_ONLY)
  })

  it('copies the recipe prompt from a problem', async () => {
    const user = userEvent.setup()
    render(<Panel />)
    putIn(INGREDIENTS_ONLY)

    await user.click(button('Copy recipe prompt'))

    await expect(navigator.clipboard.readText()).resolves.toBe(RECIPE_PROMPT)
    expect(button('Copied')).toBeInTheDocument()
  })

  it('stops for ingredients without an amount, and opens the review to add them', async () => {
    render(<Panel />)
    putIn(CHATGPT_MARKDOWN)

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Some ingredients have no amount')
    expect(alert).toHaveTextContent(
      'Fresh cilantro needs an amount, like “1 tsp”, “a pinch” or “to taste”.',
    )
    expect(onImported).not.toHaveBeenCalled()

    await userEvent.click(button('Add amounts myself'))

    const [imported] = onImported.mock.calls[0]
    expect(imported.fromAssistant).toBe(true)
    expect(imported.warnings[0].text).toBe(
      'Add an amount for Fresh cilantro. “To taste”, “a pinch” or “as needed” is fine.',
    )
  })

  it('copies a message naming every ingredient without an amount', async () => {
    const user = userEvent.setup()
    render(<Panel />)
    putIn(CHATGPT_MARKDOWN)

    await user.click(button('Copy a message for your assistant'))

    await expect(navigator.clipboard.readText()).resolves.toBe(
      'Please add an amount for: Fresh cilantro. If there\'s no set amount, write "to taste", "as needed" or "a pinch". Then send the whole recipe again.',
    )
    expect(box()).toHaveValue('')
  })

  it('asks which recipe to take when there are several, and carries on with it', async () => {
    render(<Panel />)
    // There before it says anything, so a screen reader says the question
    const said = screen.getByRole('status')
    expect(said).toBeEmptyDOMElement()

    putIn(ROLLS_AND_FROSTING)

    const question = 'What you pasted has 2 recipes. Which one do you want?'
    expect(said).toHaveTextContent(question)
    expect(box()).toHaveAccessibleDescription(expect.stringContaining(question))
    expect(button('Cream Cheese Frosting')).toBeInTheDocument()
    expect(button('Both, as one recipe')).toBeInTheDocument()

    await userEvent.click(button('Cinnamon Rolls'))

    expect(onImported).toHaveBeenCalledTimes(1)
    expect(onImported.mock.calls[0][0].recipe.title).toBe('Cinnamon Rolls')
  })

  it('wraps a long recipe title onto more lines rather than off the screen', () => {
    render(<Panel />)
    putIn(
      ROLLS_AND_FROSTING.replace(
        '## Cinnamon Rolls',
        '## Overnight Brown Butter Cinnamon Rolls with Toasted Pecans and Maple',
      ),
    )

    expect(
      button(
        'Overnight Brown Butter Cinnamon Rolls with Toasted Pecans and Maple',
      ),
    ).toHaveClass('whitespace-normal!', 'h-auto!', 'max-w-full')
  })
})
