import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { RecipeModal } from '@/components/modals/recipe-modal'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { useModals } from '@/hooks/use-modals'
import type { RecipeDetail } from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))

const saved: RecipeDetail = {
  id: 5,
  authorId: 1,
  editAs: 'maker',
  title: 'Beef Chili',
  description: '',
  sourceUrl: '',
  sourceName: '',
  imageUrl: '',
  prepTime: 10,
  cookTime: 40,
  totalTime: 50,
  servings: 4,
  tags: [],
  ingredients: [
    { quantity: '1 lb', name: 'ground beef', swaps: ['ground turkey'] },
  ],
  steps: [{ text: 'Brown the beef.' }],
  public: false,
}

const button = (name: string) => screen.getByRole('button', { name })
const textbox = (name: string) => screen.getByRole('textbox', { name })

async function choose(menu: string, item: string) {
  await userEvent.click(button(menu))
  await userEvent.click(button(item))
}

// The saved recipe, open to edit on its ingredients
async function editIngredients() {
  render(
    <RecipesProvider>
      <RecipeModal recipe={saved} />
    </RecipesProvider>,
  )
  await userEvent.click(screen.getByRole('tab', { name: 'Ingredients' }))
}

// The recipe as the server saves it, from what the form sent
function mockSave() {
  globalThis.fetch = jest.fn((_url: string, init: RequestInit) => {
    const sent = JSON.parse(init.body as string)
    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ ...sent, id: 5, authorId: 1 }),
    })
  }) as jest.Mock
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

describe('swaps on a recipe’s ingredients', () => {
  it('opens with the swap saved, and saves the one added, leaving out a box left empty', async () => {
    await editIngredients()
    expect(textbox('Swap 1 for ingredient 1')).toHaveValue('ground turkey')

    await choose('More for ingredient 1', 'Add a swap')
    await userEvent.keyboard('ground chicken')
    await choose('More for ingredient 1', 'Add a swap')
    await userEvent.click(button('Save recipe'))

    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled())
    const [url, { method, body }] = jest.mocked(globalThis.fetch).mock
      .calls[0] as [string, RequestInit]
    expect([method, url]).toEqual(['PUT', '/api/recipe/5'])
    expect(JSON.parse(body as string).ingredients).toEqual([
      {
        quantity: '1 lb',
        name: 'ground beef',
        swaps: ['ground turkey', 'ground chicken'],
      },
    ])
  })

  it('refuses a swap without an ingredient, on that row’s ingredient, until the swap’s removed', async () => {
    await editIngredients()

    await choose('More for ingredient 1', 'Add ingredient below')
    await choose('More for ingredient 2', 'Add a swap')
    await userEvent.keyboard('ghee')
    await userEvent.click(button('Save recipe'))

    const ingredient = textbox('Ingredient 2')
    await waitFor(() => expect(ingredient).toHaveFocus())
    expect(ingredient).toHaveAccessibleDescription('Enter the ingredient')
    expect(globalThis.fetch).not.toHaveBeenCalled()

    await userEvent.click(button('Remove swap 1 for ingredient 2'))

    expect(ingredient).toHaveFocus()
    await waitFor(() => expect(ingredient).not.toHaveAttribute('aria-invalid'))
  })
})
