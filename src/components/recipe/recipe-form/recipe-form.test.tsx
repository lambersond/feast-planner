import { type ReactNode, useEffect } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { RecipeForm } from './recipe-form'
import { RecipesProvider, useDataApis } from '@/hooks/use-recipes'
import type { RecipeDetail, RecipeInput } from '@/schemas/recipe-schema'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))

const draft: RecipeInput = {
  title: 'Tomato Soup',
  description: 'Bright and simple.',
  sourceUrl: 'https://soup.example.com/tomato',
  sourceName: 'Soup Site',
  imageUrl: '',
  prepTime: 10,
  cookTime: 30,
  totalTime: 40,
  servings: 4,
  calories: 180,
  tags: ['soup'],
  ingredients: [
    { quantity: '2 lbs', name: 'tomatoes' },
    { quantity: '1 tsp', name: 'salt', section: 'To finish' },
  ],
  steps: [{ text: 'Roast the tomatoes.' }, { text: 'Blend.' }],
  public: false,
}

const saved = { ...draft, id: 9, authorId: 1 } as RecipeDetail

function mockFetch(status: number, body: unknown) {
  const fetchMock = jest.fn().mockResolvedValue({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })
  globalThis.fetch = fetchMock
  return fetchMock
}

function sentBody(fetchMock: jest.Mock) {
  return JSON.parse(fetchMock.mock.calls[0][1].body)
}

// Seeds the recipe list so the form can count the user's public recipes
function WithRecipes({
  publicCount,
  children,
}: Readonly<{ publicCount: number; children: ReactNode }>) {
  const Seed = () => {
    const { setRecipes } = useDataApis()
    useEffect(() => {
      setRecipes(
        Array.from({ length: publicCount }, (_, i) => ({
          ...saved,
          id: 100 + i,
          public: true,
        })),
      )
    }, [setRecipes])
    return <>{children}</>
  }
  return (
    <RecipesProvider>
      <Seed />
    </RecipesProvider>
  )
}

beforeEach(() => {
  jest.mocked(useSession).mockReturnValue({
    data: { user: { id: 1 }, expires: '' },
    status: 'authenticated',
    update: jest.fn(),
  })
})

describe('components/recipe/recipe-form', () => {
  it('shows the imported draft for review', () => {
    render(
      <RecipeForm
        defaultValues={draft}
        warnings={["We couldn't find the steps on this page."]}
        onSaved={jest.fn()}
      />,
    )

    expect(screen.getByLabelText(/Title/)).toHaveValue('Tomato Soup')
    expect(screen.getByLabelText('Prep (min)')).toHaveValue(10)
    expect(screen.getByLabelText('Calories each')).toHaveValue(180)
    expect(screen.getByLabelText('Amount 1')).toHaveValue('2 lbs')
    expect(screen.getByLabelText('Ingredient 2')).toHaveValue('salt')
    expect(screen.getByText('To finish')).toBeInTheDocument()
    expect(screen.getByLabelText('Step 2')).toHaveValue('Blend.')
    expect(screen.getByText('soup')).toBeInTheDocument()
    expect(
      screen.getByText("We couldn't find the steps on this page."),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Soup Site' })).toHaveAttribute(
      'href',
      'https://soup.example.com/tomato',
    )
  })

  it('saves a new recipe with the edits made', async () => {
    const fetchMock = mockFetch(201, saved)
    const onSaved = jest.fn()
    render(<RecipeForm defaultValues={draft} onSaved={onSaved} />)

    await userEvent.clear(screen.getByLabelText(/Title/))
    await userEvent.type(screen.getByLabelText(/Title/), 'Roasted Tomato Soup')
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove ingredient 1' }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Add step' }))
    await userEvent.type(screen.getByLabelText('Step 3'), 'Serve hot.')
    await userEvent.clear(screen.getByLabelText('Calories each'))
    await userEvent.type(screen.getByLabelText('Calories each'), '210')
    await userEvent.click(screen.getByRole('button', { name: 'Save recipe' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved))
    expect(fetchMock.mock.calls[0][0]).toBe('/api/recipe')
    expect(fetchMock.mock.calls[0][1].method).toBe('POST')
    expect(sentBody(fetchMock)).toMatchObject({
      title: 'Roasted Tomato Soup',
      calories: 210,
      ingredients: [{ quantity: '1 tsp', name: 'salt', section: 'To finish' }],
      steps: [
        { text: 'Roast the tomatoes.' },
        { text: 'Blend.' },
        { text: 'Serve hot.' },
      ],
    })
  })

  it('updates a saved recipe', async () => {
    const fetchMock = mockFetch(200, saved)
    render(
      <RecipeForm defaultValues={draft} recipeId={9} onSaved={jest.fn()} />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Save recipe' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(fetchMock.mock.calls[0][0]).toBe('/api/recipe/9')
    expect(fetchMock.mock.calls[0][1].method).toBe('PUT')
  })

  it('requires a title before saving', async () => {
    const fetchMock = mockFetch(201, saved)
    render(
      <RecipeForm
        defaultValues={{ ...draft, title: '' }}
        onSaved={jest.fn()}
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Save recipe' }))

    expect(await screen.findByText('Title is required')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows why the server refused to save', async () => {
    mockFetch(409, {
      error: 'PUBLIC_LIMIT_REACHED',
      message: 'Too many public',
    })
    render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

    await userEvent.click(screen.getByRole('button', { name: 'Save recipe' }))

    expect(await screen.findByText('Too many public')).toBeInTheDocument()
  })

  it('turns off making the recipe public once three are public', () => {
    render(
      <WithRecipes publicCount={3}>
        <RecipeForm defaultValues={draft} onSaved={jest.fn()} />
      </WithRecipes>,
    )

    expect(screen.getByRole('switch', { name: 'Public' })).toBeDisabled()
    expect(
      screen.getByText(/You already have 3 public recipes/),
    ).toBeInTheDocument()
  })

  it('still lets an already public recipe stay public', () => {
    render(
      <WithRecipes publicCount={3}>
        <RecipeForm
          defaultValues={{ ...draft, public: true }}
          recipeId={100}
          onSaved={jest.fn()}
        />
      </WithRecipes>,
    )

    const toggle = screen.getByRole('switch', { name: 'Public' })
    expect(toggle).toBeEnabled()
    expect(toggle).toBeChecked()
    expect(within(document.body).getByText(/up to 3/)).toBeInTheDocument()
  })
})
