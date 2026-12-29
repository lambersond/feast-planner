import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { RecipeModal } from '@/components/modals/recipe-modal'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { PrintableRecipeDetails } from '@/components/recipe/recipe-details'
import { useModals } from '@/hooks/use-modals'
import type { RecipeDetail } from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))
// The recipe page's actions have their own tests
jest.mock('@/components/recipe/recipe-actions', () => ({
  RecipeActions: () => {},
}))
jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}))

const button = (name: string) => screen.getByRole('button', { name })
const textbox = (name: string | RegExp) => screen.getByRole('textbox', { name })

// Shows a part of the recipe, whose fields drop out of role queries while
// another's shown
const openTab = (name: string) =>
  userEvent.click(screen.getByRole('tab', { name }))

async function choose(menu: string, item: string) {
  await userEvent.click(button(menu))
  await userEvent.click(button(item))
}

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

describe('writing a recipe in sections', () => {
  it('saves the sections made, renamed and removed, and the page offers a way to cook for each method', async () => {
    render(
      <RecipesProvider>
        <RecipeModal />
      </RecipesProvider>,
    )
    await userEvent.click(button('Write it yourself'))
    await userEvent.type(textbox(/Title/), 'Weeknight Chili')

    // An ingredient for the sauce, its section started from its menu, then
    // renamed
    await openTab('Ingredients')
    await userEvent.type(textbox('Amount 1'), '1 lb')
    await userEvent.type(textbox('Ingredient 1'), 'beef{Enter}')
    await userEvent.keyboard('1 cup')
    await userEvent.type(textbox('Ingredient 2'), 'cream')
    await choose('More for ingredient 2', 'Start a section here')
    await userEvent.keyboard('Sauce')
    const sauce = textbox('Name of the section before ingredient 2')
    await userEvent.clear(sauce)
    await userEvent.type(sauce, 'For the sauce')

    // A shared step, then a section for each way to cook it: one added at
    // the end, one started from a step's menu
    await openTab('Steps')
    await userEvent.type(textbox('Step 1'), 'Brown the beef.')
    await userEvent.click(button('Add section to steps'))
    await userEvent.keyboard('Stovetop')
    await userEvent.type(textbox('Step 2'), 'Simmer for 40 minutes.{Enter}')
    await userEvent.keyboard('Pressure cook for 10 minutes.')
    await choose('More for step 3', 'Start a section here')
    await userEvent.keyboard('Instant Pot')

    // One more section, whose heading is then taken away
    await userEvent.click(button('Add section to steps'))
    await userEvent.keyboard('Extra')
    await userEvent.type(textbox('Step 4'), 'Release the pressure.')
    await userEvent.click(button('Remove the heading Extra before step 4'))
    expect(
      within(screen.getByRole('tabpanel', { name: 'Steps' })).getByRole(
        'status',
      ),
    ).toHaveTextContent('Heading removed; its steps joined Instant Pot.')

    await userEvent.click(button('Save recipe'))

    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled())
    const [url, init] = jest.mocked(globalThis.fetch).mock.calls[0] as [
      string,
      RequestInit,
    ]
    expect([init.method, url]).toEqual(['POST', '/api/recipe'])
    const sent = JSON.parse(init.body as string)
    expect(sent.ingredients).toEqual([
      { quantity: '1 lb', name: 'beef' },
      { quantity: '1 cup', name: 'cream', section: 'For the sauce' },
    ])
    expect(sent.steps).toEqual([
      { text: 'Brown the beef.' },
      { text: 'Simmer for 40 minutes.', section: 'Stovetop' },
      { text: 'Pressure cook for 10 minutes.', section: 'Instant Pot' },
      { text: 'Release the pressure.', section: 'Instant Pot' },
    ])

    // The sections named as ways to cook it offer a choice of method
    const saved = (await jest.mocked(globalThis.fetch).mock.results[0]
      .value) as Response
    const recipe = (await saved.json()) as RecipeDetail
    render(<PrintableRecipeDetails recipe={recipe} isAuthor signedIn />)
    const method = screen.getByRole('group', { name: 'Method' })
    expect(
      within(method)
        .getAllByRole('radio')
        .map(option => option.getAttribute('value')),
    ).toEqual(['Stovetop', 'Instant Pot'])
  })
})
