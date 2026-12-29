import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { CHATGPT_MARKDOWN } from '../paste-reader/samples'
import { RecipeModal } from '@/components/modals/recipe-modal'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { useModals } from '@/hooks/use-modals'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))

const button = (name: string) => screen.getByRole('button', { name })
const NO_AMOUNT = 'Add an amount, like “1 tsp”, “a pinch” or “to taste”.'

// The recipe as the server saves it, from what the form sent
function mockSave() {
  globalThis.fetch = jest.fn((_url: string, init: RequestInit) => {
    const sent = JSON.parse(init.body as string)
    return Promise.resolve({
      ok: true,
      status: 201,
      json: () => Promise.resolve({ ...sent, id: 7, authorId: 1 }),
    })
  }) as jest.Mock
}

// The amount of the ingredient row with this name
function amountOf(name: string) {
  const rows = screen.getAllByRole('textbox', { name: /^Ingredient \d+$/ })
  const row = rows.findIndex(row => (row as HTMLInputElement).value === name)
  return screen.getByRole('textbox', { name: `Amount ${row + 1}` })
}

beforeAll(() => {
  // jsdom doesn't scroll
  Element.prototype.scrollIntoView = jest.fn()
})

beforeEach(() => {
  jest
    .mocked(useSession)
    .mockReturnValue({ data: { user: { id: 1 } } } as never)
  jest
    .mocked(useModals)
    .mockReturnValue({ openModal: jest.fn(), closeModal: jest.fn() })
  mockSave()
})

describe('pasting a recipe from an AI assistant', () => {
  it('reads it in the browser, asks for the amounts it lacks, and saves it once, public and without the ai drafted label', async () => {
    const user = userEvent.setup()
    render(
      <RecipesProvider>
        <RecipeModal />
      </RecipesProvider>,
    )

    await user.click(button('Your AI assistant'))
    await user.click(
      screen.getByRole('textbox', { name: 'Paste your assistant’s answer' }),
    )
    await user.paste(CHATGPT_MARKDOWN)

    // Fresh cilantro has no amount
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Fresh cilantro needs an amount',
    )
    await user.click(button('Add amounts myself'))

    const review = screen.getByRole('dialog', { name: 'Review recipe' })
    // Not in our prompt's format, so not said to be the assistant's
    expect(review).toHaveAccessibleDescription(
      'Check what was read and fix anything that’s off.',
    )
    expect(
      within(review).getByText(
        'Add an amount for Fresh cilantro. “To taste”, “a pinch” or “as needed” is fine.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Remove ai drafted' }),
    ).not.toBeInTheDocument()
    const isPublic = screen.getByRole('switch', { name: 'Public' })
    expect(isPublic).not.toBeChecked()

    // Not saved without the amount
    await user.click(button('Save recipe'))
    const cilantro = amountOf('Fresh cilantro')
    expect(cilantro).toHaveFocus()
    expect(cilantro).toHaveAccessibleDescription(NO_AMOUNT)
    expect(globalThis.fetch).not.toHaveBeenCalled()

    await user.type(cilantro, 'a handful')
    await user.click(isPublic)
    await user.click(button('Save recipe'))

    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled())
    const fetchMock = jest.mocked(globalThis.fetch)
    expect(
      fetchMock.mock.calls.map(([url, init]) => [init?.method, url]),
    ).toEqual([['POST', '/api/recipe']])
    const sent = JSON.parse(fetchMock.mock.calls[0][1]?.body as string)
    expect(sent).toMatchObject({
      title: 'Chicken Tortilla Soup',
      sourceUrl: '',
      public: true,
    })
    expect(sent.tags).not.toContain('ai drafted')
    expect(sent.ingredients).toContainEqual({
      quantity: 'a handful',
      name: 'Fresh cilantro',
      section: 'To serve',
    })
  })
})
