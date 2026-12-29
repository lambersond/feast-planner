import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { RecipeModal } from '@/components/modals/recipe-modal'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { importedFromServer } from '@/components/recipe/utils/server-recipe'
import { NO_STEPS_ON_PAGE } from '@/constants'
import { useModals } from '@/hooks/use-modals'
import type { ServerImportedRecipe } from '@/components/recipe/utils/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))

// A page with its ingredients but no steps, as the server sends it
const read: ServerImportedRecipe = {
  recipe: {
    title: 'Tomato Soup',
    description: '',
    sourceUrl: 'https://soup.example.com/tomato',
    sourceName: 'Soup Site',
    imageUrl: '',
    prepTime: 0,
    cookTime: 0,
    totalTime: 0,
    servings: 4,
    tags: [],
    ingredients: [{ quantity: '2 lbs', name: 'tomatoes' }],
    steps: [],
    public: false,
  },
  warnings: [NO_STEPS_ON_PAGE],
  found: true,
}

const button = (name: string) => screen.getByRole('button', { name })

// Shows a part of the recipe, whose fields drop out of role queries while
// another's shown
const openTab = (name: string) =>
  userEvent.click(screen.getByRole('tab', { name }))

beforeEach(() => {
  jest
    .mocked(useSession)
    .mockReturnValue({ data: { user: { id: 1 } } } as never)
  jest
    .mocked(useModals)
    .mockReturnValue({ openModal: jest.fn(), closeModal: jest.fn() })
  globalThis.fetch = jest.fn((_url: string, init: RequestInit) =>
    Promise.resolve({
      ok: true,
      status: 201,
      json: () =>
        Promise.resolve({
          ...JSON.parse(init.body as string),
          id: 7,
          authorId: 1,
        }),
    }),
  ) as jest.Mock
})

describe('reviewing a recipe read without its steps', () => {
  it('points to the Steps tab until it’s opened, then saves what’s added there, from the Save bar', async () => {
    render(
      <RecipesProvider>
        <RecipeModal imported={importedFromServer(read)} />
      </RecipesProvider>,
    )

    // The note is on its own tab, which has a dot and a line saying so
    expect(screen.getByText(NO_STEPS_ON_PAGE)).not.toBeVisible()
    expect(screen.getByText('Check the Steps tab.')).toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('tab', { name: /^Steps ?, check this$/ }),
    )

    const steps = screen.getByRole('tabpanel', { name: 'Steps' })
    expect(within(steps).getByText(NO_STEPS_ON_PAGE)).toBeVisible()
    expect(screen.getByRole('tab', { name: 'Steps' })).toBeInTheDocument()
    expect(screen.queryByText('Check the Steps tab.')).not.toBeInTheDocument()

    // The tab shown scrolls; the Save bar under it doesn't
    expect(steps.closest('.overflow-y-auto')).not.toBeNull()
    expect(button('Save recipe').closest('.overflow-y-auto')).toBeNull()

    await userEvent.click(button('Add step'))
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Step 1' }),
      'Simmer and blend.',
    )
    await openTab('Details')
    await userEvent.click(button('Save recipe'))

    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalledTimes(1))
    const [url, init] = jest.mocked(globalThis.fetch).mock.calls[0] as [
      string,
      RequestInit,
    ]
    expect([init.method, url]).toEqual(['POST', '/api/recipe'])
    expect(JSON.parse(init.body as string)).toMatchObject({
      title: 'Tomato Soup',
      ingredients: [{ quantity: '2 lbs', name: 'tomatoes' }],
      steps: [{ text: 'Simmer and blend.' }],
    })
  })
})
