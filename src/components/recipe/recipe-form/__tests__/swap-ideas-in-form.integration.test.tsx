import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { RecipeModal } from '@/components/modals/recipe-modal'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { useModals } from '@/hooks/use-modals'
import type { RecipeDetail, SwapIdea } from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))

const IDEAS_URL = '/api/recipe/5/swap-ideas'
const RECIPE_URL = '/api/recipe/5'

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
    { quantity: '2 cups', name: 'chicken broth' },
  ],
  steps: [{ text: 'Brown the beef.' }],
  public: false,
}

const CHICKEN: SwapIdea = {
  line: 0,
  use: 'Ground chicken',
  how: 'same-amount',
  insteadOf: 'ground beef',
}
const LENTILS: SwapIdea = {
  line: 0,
  use: 'Lentils',
  how: 'a-little-more',
  insteadOf: 'ground beef',
}

const button = (name: string) => screen.getByRole('button', { name })
const textbox = (name: string) => screen.getByRole('textbox', { name })
const panelFor = (name: string) =>
  within(screen.getByRole('region', { name: `Swap ideas for ${name}` }))

const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

// AI's ideas for a line, and the recipe as the server saves it, from what
// the form sent
function mockApi() {
  globalThis.fetch = jest.fn((url: string, init: RequestInit) => {
    if (url === IDEAS_URL)
      return json({ ideas: [CHICKEN, LENTILS], cut: false })
    const sent = JSON.parse(init.body as string)
    return json({ ...sent, id: 5, authorId: 1 })
  }) as jest.Mock
}

// What each request to a URL sent
const sentTo = (url: string) =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([to]) => to === url)
    .map(([, init]) => JSON.parse(String(init?.body)))

async function choose(menu: string, item: string) {
  await userEvent.click(button(menu))
  await userEvent.click(button(item))
}

// The saved recipe, open to edit on its ingredients
async function editIngredients(recipe = saved) {
  render(
    <RecipesProvider>
      <RecipeModal recipe={recipe} />
    </RecipesProvider>,
  )
  await userEvent.click(screen.getByRole('tab', { name: 'Ingredients' }))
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
  mockApi()
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('swap ideas in the recipe form', () => {
  it('asks about a saved line, and Add puts an idea in its swaps, reading ✓ Added, which Save then sends', async () => {
    await editIngredients()

    await choose('More for ingredient 1', 'Swap ideas')
    const panel = panelFor('ground beef')
    expect(panel.getByRole('button', { name: 'Healthier' })).toHaveFocus()
    await userEvent.click(panel.getByRole('button', { name: 'Other options' }))
    expect(await panel.findByText('Ground chicken')).toBeInTheDocument()
    expect(sentTo(IDEAS_URL)).toEqual([
      { goal: 'other', line: 0, names: ['ground beef'] },
    ])

    const add = panel.getByRole('button', {
      name: 'Add ground chicken as a swap',
    })
    await userEvent.click(add)

    expect(textbox('Swap 2 for ingredient 1')).toHaveValue('ground chicken')
    expect(add).toHaveAccessibleName('Added ground chicken as a swap')
    expect(add).toHaveTextContent('✓ Added')
    expect(add).toHaveAttribute('aria-disabled', 'true')
    expect(add).toHaveFocus()
    // Pressed again, it adds nothing more
    await userEvent.click(add)
    expect(
      screen.queryByRole('textbox', { name: 'Swap 3 for ingredient 1' }),
    ).toBeNull()

    await userEvent.click(button('Save recipe'))
    await waitFor(() => expect(sentTo(RECIPE_URL)).toHaveLength(1))
    expect(sentTo(RECIPE_URL)[0].ingredients[0]).toEqual({
      quantity: '1 lb',
      name: 'ground beef',
      swaps: ['ground turkey', 'ground chicken'],
    })
  })

  it('says to save a line changed since it was saved first, asking nothing, until it’s as saved again', async () => {
    await editIngredients()
    const amount = textbox('Amount 1')
    await userEvent.clear(amount)
    await userEvent.type(amount, '2 lb')

    await choose('More for ingredient 1', 'Swap ideas')
    const panel = panelFor('ground beef')
    expect(
      panel.getByText('Save the recipe to get swap ideas for this ingredient.'),
    ).toBeInTheDocument()
    expect(panel.queryByRole('button', { name: 'Healthier' })).toBeNull()
    expect(
      panel.getByRole('button', { name: 'Close swap ideas for ingredient 1' }),
    ).toHaveFocus()

    await userEvent.clear(amount)
    await userEvent.type(amount, '1 lb')
    expect(panel.getByRole('button', { name: 'Healthier' })).toBeEnabled()
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('has no Add once the ingredient has 3 swaps, saying so, with focus left on the one just added', async () => {
    await editIngredients({
      ...saved,
      ingredients: [
        {
          quantity: '1 lb',
          name: 'ground beef',
          swaps: ['ground turkey', 'ground pork'],
        },
      ],
    })
    await choose('More for ingredient 1', 'Swap ideas')
    const panel = panelFor('ground beef')
    await userEvent.click(panel.getByRole('button', { name: 'Healthier' }))
    const add = await panel.findByRole('button', {
      name: 'Add ground chicken as a swap',
    })
    expect(panel.queryByText(/the most it can have/)).toBeNull()

    await userEvent.click(add)

    expect(
      panel.getByText('This ingredient has 3 swaps, the most it can have.'),
    ).toBeInTheDocument()
    expect(add).toHaveFocus()
    expect(panel.getByText('Lentils')).toBeInTheDocument()
    expect(panel.queryAllByRole('button', { name: /^Add / })).toEqual([])
  })

  it.each([
    [
      'an answer',
      () =>
        json({
          ideas: [{ ...CHICKEN, line: 1, use: 'Vegetable broth' }],
          cut: false,
        }),
      'Vegetable broth',
    ],
    [
      'why there’s none',
      () => json({}, 502),
      'Feast Planner couldn’t get swap ideas just now. Try again.',
    ],
    ['the wait for one', () => new Promise(() => {}), 'Finding swap ideas…'],
  ])(
    'shows %s only on the row at the saved line’s place it was asked about, not once rows have moved and the row has another saved line’s words',
    async (_case, answer, said) => {
      jest.mocked(globalThis.fetch).mockImplementation(answer as never)
      await editIngredients()
      await choose('More for ingredient 2', 'Swap ideas')
      await userEvent.click(
        panelFor('chicken broth').getByRole('button', {
          name: 'Other options',
        }),
      )
      expect(
        await panelFor('chicken broth').findByText(said),
      ).toBeInTheDocument()

      // The broth row moves up a place, then gets the saved first line's words
      await choose('More for ingredient 1', 'Remove ingredient')
      await userEvent.clear(textbox('Amount 1'))
      await userEvent.type(textbox('Amount 1'), '1 lb')
      await userEvent.clear(textbox('Ingredient 1'))
      await userEvent.type(textbox('Ingredient 1'), 'ground beef')

      const panel = panelFor('ground beef')
      expect(panel.queryByText(said)).toBeNull()
      expect(
        panel.getByRole('button', { name: 'Other options', pressed: false }),
      ).toBeEnabled()
      expect(sentTo(IDEAS_URL)).toHaveLength(1)
    },
  )

  it('puts focus on ✕ as it opens offline, where it can’t ask', async () => {
    jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    await editIngredients()

    await choose('More for ingredient 1', 'Swap ideas')
    const panel = panelFor('ground beef')
    expect(panel.getByRole('button', { name: 'Healthier' })).toBeDisabled()
    expect(
      panel.getByRole('button', { name: 'Close swap ideas for ingredient 1' }),
    ).toHaveFocus()
  })

  it('opens one row’s ideas at a time, and ✕ or Escape closes them, giving focus back to the row’s menu, and its answers show again with no request', async () => {
    await editIngredients()

    await choose('More for ingredient 1', 'Swap ideas')
    await choose('More for ingredient 2', 'Swap ideas')
    expect(screen.getAllByRole('region')).toHaveLength(1)
    const panel = panelFor('chicken broth')
    await userEvent.click(panel.getByRole('button', { name: 'Healthier' }))
    expect(await panel.findByText('Ground chicken')).toBeInTheDocument()

    await userEvent.click(
      panel.getByRole('button', { name: 'Close swap ideas for ingredient 2' }),
    )
    expect(screen.queryByRole('region')).toBeNull()
    expect(button('More for ingredient 2')).toHaveFocus()

    await choose('More for ingredient 2', 'Swap ideas')
    const again = panelFor('chicken broth')
    await userEvent.click(again.getByRole('button', { name: 'Healthier' }))
    expect(again.getByText('Ground chicken')).toBeInTheDocument()
    expect(sentTo(IDEAS_URL)).toEqual([
      { goal: 'healthier', line: 1, names: ['chicken broth'] },
    ])
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('region')).toBeNull()
    expect(button('More for ingredient 2')).toHaveFocus()
    expect(useModals().closeModal).not.toHaveBeenCalled()
  })
})
