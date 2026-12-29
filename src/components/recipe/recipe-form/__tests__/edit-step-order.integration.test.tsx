import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { dragRow, middleOf, stubPointerEvents } from '../fields/drag-test-utils'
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
  title: 'Macaroni Cheese',
  description: '',
  sourceUrl: '',
  sourceName: '',
  imageUrl: '',
  prepTime: 10,
  cookTime: 30,
  totalTime: 40,
  servings: 4,
  tags: [],
  ingredients: [{ quantity: '250 g', name: 'macaroni' }],
  steps: [
    { text: 'Heat the oven.' },
    { text: 'Melt the butter.', section: 'For the sauce' },
    { text: 'Whisk in the flour.', section: 'For the sauce' },
    { text: 'Bake.', section: 'To finish' },
  ],
  public: false,
}

const button = (name: string) => screen.getByRole('button', { name })

// Shows a part of the recipe, whose fields drop out of role queries while
// another's shown
const openTab = (name: string) =>
  userEvent.click(screen.getByRole('tab', { name }))

async function choose(step: number, item: string) {
  await userEvent.click(button(`More for step ${step}`))
  await userEvent.click(button(item))
}

beforeAll(() => {
  stubPointerEvents()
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
  globalThis.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: () => Promise.resolve(saved),
  })
})

describe('editing the order of a saved recipe’s steps', () => {
  it('saves the steps added, moved and dragged in their new order and sections', async () => {
    render(
      <RecipesProvider>
        <RecipeModal recipe={saved} />
      </RecipesProvider>,
    )
    expect(screen.getByRole('dialog', { name: 'Edit recipe' })).toBeVisible()
    await openTab('Steps')

    // A step put in after the first, typed straight into
    await choose(1, 'Add step below')
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Step 2' }),
      'Grease the dish.',
    )
    // Moved up past the first
    await choose(2, 'Move up')
    // The last step, dragged up between the second and the sauce's heading
    dragRow(button('Move step 5'), 5, middleOf(3) - 10)
    expect(
      within(screen.getByRole('tabpanel', { name: 'Steps' })).getByRole(
        'status',
      ),
    ).toHaveTextContent('Step 5 moved to step 3.')

    await userEvent.click(button('Save recipe'))

    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled())
    const [url, { method, body }] = jest.mocked(globalThis.fetch).mock
      .calls[0] as [string, RequestInit]
    expect([method, url]).toEqual(['PUT', '/api/recipe/5'])
    expect(JSON.parse(body as string).steps).toEqual([
      { text: 'Grease the dish.' },
      { text: 'Heat the oven.' },
      { text: 'Bake.' },
      { text: 'Melt the butter.', section: 'For the sauce' },
      { text: 'Whisk in the flour.', section: 'For the sauce' },
    ])
  })
})
