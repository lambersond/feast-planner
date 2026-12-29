import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { OUR_FORMAT_WITH_CHAT } from '../paste-reader/samples'
import { RecipeModal } from '@/components/modals/recipe-modal'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { useModals } from '@/hooks/use-modals'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))

const button = (name: string) => screen.getByRole('button', { name })
const linkField = () => screen.getByRole('textbox', { name: 'Recipe link' })
const answer = () =>
  screen.getByRole('textbox', { name: 'Paste your assistant’s answer' })

// Phones and tablets match "(pointer: coarse)"; computers don't
function screenIsTouch(touch: boolean) {
  jest.mocked(globalThis.matchMedia).mockImplementation(
    (query: string) =>
      ({
        matches: touch && query === '(pointer: coarse)',
        media: query,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      }) as never,
  )
}

const pasteIntoLink = (text: string) =>
  fireEvent.paste(linkField(), { clipboardData: { getData: () => text } })

function renderModal() {
  render(
    <RecipesProvider>
      <RecipeModal />
    </RecipesProvider>,
  )
}

beforeEach(() => {
  jest
    .mocked(useSession)
    .mockReturnValue({ data: { user: { id: 1 } } } as never)
  jest
    .mocked(useModals)
    .mockReturnValue({ openModal: jest.fn(), closeModal: jest.fn() })
  globalThis.fetch = jest.fn().mockResolvedValue({
    ok: false,
    status: 422,
    json: () => Promise.resolve({ message: 'That site blocked it.' }),
  })
})

afterEach(() => screenIsTouch(false))

describe('picking a way to add a recipe', () => {
  it('takes a recipe pasted into the link field through the assistant’s way to its review', async () => {
    renderModal()

    await userEvent.click(button('Recipe link'))
    pasteIntoLink(OUR_FORMAT_WITH_CHAT)

    expect(
      screen.getByRole('dialog', {
        name: 'Review recipe',
        description:
          'Check what your assistant wrote and fix anything that’s off.',
      }),
    ).toBeInTheDocument()
    expect(button('Remove ai drafted')).toBeInTheDocument()
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('opens the assistant’s way with a note for a link to a chat, which has the focus on a phone', async () => {
    screenIsTouch(true)
    renderModal()

    await userEvent.click(button('Recipe link'))
    pasteIntoLink('https://chatgpt.com/share/abc')

    const note = screen
      .getByText('That’s a link to the chat, not the recipe.')
      .closest('[role]')
    expect(
      screen.getByRole('region', { name: 'Your AI assistant' }),
    ).toContainElement(note as HTMLElement)
    expect(document.activeElement).toContainElement(note as HTMLElement)
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('starts each way afresh after going back to all the ways', async () => {
    const user = userEvent.setup()
    renderModal()

    await user.click(button('Recipe link'))
    await user.type(linkField(), 'https://blocked.example.com/x')
    await user.click(button('Import recipe'))
    await screen.findByText('That site blocked it.')
    await user.click(button('All ways'))
    await user.click(button('Recipe link'))

    expect(linkField()).toHaveValue('')
    expect(screen.queryByText('That site blocked it.')).not.toBeInTheDocument()

    await user.click(button('All ways'))
    await user.click(button('Your AI assistant'))
    await user.type(answer(), 'Toast')
    await user.click(button('All ways'))
    await user.click(button('Your AI assistant'))

    expect(answer()).toHaveValue('')
  })
})
