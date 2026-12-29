import { type ReactNode, useEffect } from 'react'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { RecipeForm } from './recipe-form'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import {
  NO_INGREDIENTS_ON_PAGE,
  NO_STEPS_ON_PAGE,
  RECIPE_LIMITS,
} from '@/constants'
import { useDataApis } from '@/hooks/use-recipes'
import { methodsOf } from '@/utils/cooking-methods'
import { PhotoError, RECIPE_PHOTO, shrinkPhoto } from '@/utils/shrink-photo'
import type { RecipeInput } from '@/schemas/recipe-schema'
import type { RecipeDetail } from '@/schemas/types'
import type { ShrunkPhoto } from '@/utils/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
// Browsers shrink photos with a canvas, which jsdom doesn't have
jest.mock('@/utils/shrink-photo', () => ({
  ...jest.requireActual('@/utils/shrink-photo'),
  shrinkPhoto: jest.fn(),
}))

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

// Written by hand, so its maker can make it public
const handWritten: RecipeInput = { ...draft, sourceUrl: '', sourceName: '' }

// The lock on a recipe that stays private, which says why when pressed
const LOCK = 'Imported: why it’s locked'

// A method some sites give as one paragraph, and the steps it reads as
const ONE_PARAGRAPH_STEPS = [
  'Heat oil and 1 tablespoon butter in a skillet over medium-high heat. Season the chicken breasts with salt and pepper, add to pan and sear until golden, about 4 minutes each side. Remove chicken from pan, and set aside.',
  'Add remaining butter and onion, apple, garlic, thyme and bay leaves. Saute until apple begins to get color and onions soften, about 6 minutes. Add flour and stir 2 to 3 minutes.',
  'Nestle chicken back into pan, add cider, bring to a boil, reduce to a simmer and cover. Cook until chicken is cooked through, about 12 minutes.',
]
const ONE_PARAGRAPH = ONE_PARAGRAPH_STEPS.join(' ')

const reply = (status: number, body: unknown) => ({
  ok: status < 400,
  status,
  json: () => Promise.resolve(body),
})

function mockFetch(status: number, body: unknown) {
  const fetchMock = jest.fn().mockResolvedValue(reply(status, body))
  globalThis.fetch = fetchMock
  return fetchMock
}

// One reply for each request in turn, such as the photo's, then the recipe's
function mockFetches(...replies: [number, unknown][]) {
  const fetchMock = jest.fn()
  for (const [status, body] of replies) {
    fetchMock.mockResolvedValueOnce(reply(status, body))
  }
  globalThis.fetch = fetchMock
  return fetchMock
}

function sentBody(fetchMock: jest.Mock, call = 0) {
  return JSON.parse(fetchMock.mock.calls[call][1].body)
}

const PHOTO_URL =
  'https://store.public.blob.vercel-storage.com/recipe-photos/photo-a1b2.jpg'
const PREVIEW = 'data:image/jpeg;base64,/9j/4A=='
const SHRUNK: ShrunkPhoto = {
  type: 'image/jpeg',
  data: '/9j/4A==',
  preview: PREVIEW,
}

const pickPhoto = () =>
  userEvent.upload(
    screen.getByLabelText('Choose a photo for the recipe'),
    new File(['photo'], 'soup.jpg', { type: 'image/jpeg' }),
  )

// As a browser does once a photo's taken or chosen: the hidden input changes,
// and focus stays where it was. userEvent.upload focuses the input instead.
function changePhoto(label: string) {
  const input = screen.getByLabelText(label)
  Object.defineProperty(input, 'files', {
    configurable: true,
    value: [new File(['photo'], 'soup.jpg', { type: 'image/jpeg' })],
  })
  fireEvent.change(input)
}

// A big photo takes a moment to get ready. Resolves it when called.
function shrinkSlowly() {
  let finish: ((photo: ShrunkPhoto) => void) | undefined
  jest.mocked(shrinkPhoto).mockImplementation(
    () =>
      new Promise(resolve => {
        finish = resolve
      }),
  )
  return () => act(async () => finish?.(SHRUNK))
}

// Phones and tablets match "(pointer: coarse)"; computers, as set up, don't
const asSetUp = jest.mocked(globalThis.matchMedia).getMockImplementation()
const screenIsTouch = () =>
  jest.mocked(globalThis.matchMedia).mockImplementation(
    query =>
      ({
        ...asSetUp?.(query),
        matches: query === '(pointer: coarse)',
      }) as MediaQueryList,
  )

// As a laptop folding into a tablet: "(pointer: coarse)" starts to match,
// and what's listening is told
function screenTurnsTouch() {
  const listeners = new Set<VoidFunction>()
  let touch = false
  jest.mocked(globalThis.matchMedia).mockImplementation(
    query =>
      ({
        ...asSetUp?.(query),
        get matches() {
          return touch && query === '(pointer: coarse)'
        },
        addEventListener: (_: string, listener: VoidFunction) =>
          listeners.add(listener),
        removeEventListener: (_: string, listener: VoidFunction) =>
          listeners.delete(listener),
      }) as unknown as MediaQueryList,
  )
  return () =>
    act(() => {
      touch = true
      for (const listener of listeners) listener()
    })
}

// Where the form starts, from where it opens
const START = {
  'its title': () => screen.getByRole('textbox', { name: /Title/ }),
  'the Details tab': () => screen.getByRole('tab', { name: 'Details' }),
}

// Lets whatever the form was still doing finish
const settle = () => act(() => new Promise(resolve => setTimeout(resolve, 0)))

const photo = () => screen.queryByRole('img', { name: 'Recipe photo' })
const button = (name: string) => screen.getByRole('button', { name })
const photoGroup = () => screen.getByRole('group', { name: 'Photo' })
const offer = () =>
  screen.queryByRole('list', { name: 'Use one of the photos you read' })

// A recipe as one written from scratch starts: a row each, ready to type into
const blank: RecipeInput = {
  ...draft,
  ingredients: [{ quantity: '', name: '' }],
  steps: [{ text: '' }],
}

// Shows a part of the recipe. The fields on the other tabs stay on the page,
// hidden, so role queries don't find them, as a screen reader wouldn't
const openTab = (name: 'Details' | 'Ingredients' | 'Steps') =>
  userEvent.click(
    screen.getByRole('tab', { name: label => label.startsWith(name) }),
  )

const ingredientList = () =>
  screen.getByRole('tabpanel', { name: 'Ingredients' })
const stepList = () => screen.getByRole('tabpanel', { name: 'Steps' })
const field = (label: string) => screen.getByLabelText(label)

// Each ingredient row's amount and ingredient, in order
const ingredientRows = () =>
  within(ingredientList())
    .queryAllByRole('textbox', { name: /^Amount \d+$/ })
    .map((amount, index) => [
      (amount as HTMLInputElement).value,
      (field(`Ingredient ${index + 1}`) as HTMLInputElement).value,
    ])

const splitButton = (step: number) =>
  within(stepList()).queryByRole('button', {
    name: `Split step ${step} into steps`,
  })

const stepRows = () =>
  within(stepList())
    .queryAllByRole('textbox', { name: /^Step \d+$/ })
    .map(step => (step as HTMLTextAreaElement).value)

// The names of a list's section headings, in order
const headings = (list: HTMLElement) =>
  within(list)
    .queryAllByRole('textbox', { name: /^Name of the section/ })
    .map(heading => (heading as HTMLInputElement).value)

// Opens Add several under a list, on its tab, and types or pastes the lines
// into it
async function addSeveral(many: 'ingredients' | 'steps', text: string) {
  await openTab(many === 'ingredients' ? 'Ingredients' : 'Steps')
  await userEvent.click(button(`Add several ${many}`))
  await userEvent.paste(text)
  await userEvent.click(button(`Add ${many}`))
}

// Pastes into a field, as from a copied list
async function pasteInto(label: string, text: string) {
  await userEvent.click(field(label))
  await userEvent.paste(text)
}

const spices = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    quantity: '1 tsp',
    name: `spice ${i + 1}`,
  }))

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
  jest.mocked(shrinkPhoto).mockResolvedValue(SHRUNK)
  // jsdom doesn't scroll
  Element.prototype.scrollIntoView = jest.fn()
})

afterEach(() => {
  if (asSetUp) jest.mocked(globalThis.matchMedia).mockImplementation(asSetUp)
})

describe('components/recipe/recipe-form', () => {
  it('shows the imported draft for review', async () => {
    render(
      <RecipeForm
        defaultValues={draft}
        warnings={[{ part: 'steps', text: NO_STEPS_ON_PAGE }]}
        onSaved={jest.fn()}
      />,
    )

    expect(screen.getByLabelText(/Title/)).toHaveValue('Tomato Soup')
    expect(screen.getByLabelText('Prep (min)')).toHaveValue(10)
    expect(screen.getByLabelText('Calories each')).toHaveValue(180)
    expect(screen.getByText('soup')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Soup Site' })).toHaveAttribute(
      'href',
      'https://soup.example.com/tomato',
    )
    await openTab('Ingredients')
    expect(screen.getByLabelText('Amount 1')).toHaveValue('2 lbs')
    expect(screen.getByLabelText('Ingredient 2')).toHaveValue('salt')
    expect(headings(ingredientList())).toEqual(['To finish'])
    await openTab('Steps')
    expect(screen.getByLabelText('Step 2')).toHaveValue('Blend.')
    expect(screen.getByText(NO_STEPS_ON_PAGE)).toBeInTheDocument()
  })

  it.each([
    ['a new recipe', 'a computer', 'its title', true, false],
    ['a new recipe', 'a phone', 'the Details tab', true, true],
    [
      'a recipe to review or edit',
      'a computer',
      'the Details tab',
      false,
      false,
    ],
    ['a recipe to review or edit', 'a phone', 'the Details tab', false, true],
  ] as const)(
    'starts %s on %s at %s',
    async (_, __, start, focusTitle, touch) => {
      if (touch) screenIsTouch()
      render(
        <RecipeForm
          defaultValues={draft}
          focusTitle={focusTitle}
          onSaved={jest.fn()}
        />,
      )

      // react-hook-form focuses a field a moment later
      await waitFor(() => expect(START[start]()).toHaveFocus())
    },
  )

  it('starts only once, though the screen turns to touch after', async () => {
    const turnTouch = screenTurnsTouch()
    render(<RecipeForm defaultValues={blank} focusTitle onSaved={jest.fn()} />)
    await waitFor(() => expect(START['its title']()).toHaveFocus())

    await userEvent.type(field('Description'), 'Smooth')
    await turnTouch()
    await settle()

    expect(field('Description')).toHaveFocus()
  })

  describe('its tabs', () => {
    it('shows each note on the tab it’s about, read first from the tab', async () => {
      render(
        <RecipeForm
          defaultValues={draft}
          warnings={[
            { part: 'details', text: 'Read by AI.' },
            { part: 'ingredients', text: NO_INGREDIENTS_ON_PAGE },
          ]}
          onSaved={jest.fn()}
        />,
      )
      const details = screen.getByRole('tabpanel', { name: 'Details' })

      expect(within(details).getByText('Read by AI.')).toBeInTheDocument()
      expect(screen.getByText(NO_INGREDIENTS_ON_PAGE)).not.toBeVisible()
      // Not read out again each time its tab's shown: Tab moves from the
      // tab to the panel, which starts with them
      expect(within(details).queryByRole('status')).not.toBeInTheDocument()
      await userEvent.tab()
      expect(details).toHaveFocus()

      await openTab('Ingredients')
      expect(
        within(ingredientList()).getByText(NO_INGREDIENTS_ON_PAGE),
      ).toBeVisible()
    })

    it('marks a tab with a note until it’s opened, saying which under the tabs', async () => {
      render(
        <RecipeForm
          defaultValues={draft}
          warnings={[{ part: 'steps', text: NO_STEPS_ON_PAGE }]}
          onSaved={jest.fn()}
        />,
      )
      const line = 'Check the Steps tab.'

      // Not by the dot alone: the line says it, and describes every tab
      const steps = screen.getByRole('tab', { name: /^Steps ?, check this$/ })
      expect(screen.getByText(line)).toBeInTheDocument()
      expect(steps).toHaveAccessibleDescription(line)
      expect(
        screen.getByRole('tab', { name: 'Details' }),
      ).toHaveAccessibleDescription(line)

      await userEvent.click(steps)

      expect(screen.queryByText(line)).not.toBeInTheDocument()
      expect(
        screen.getByRole('tab', { name: 'Steps' }),
      ).not.toHaveAccessibleDescription()
      // Only the dot goes: the note stays on its tab
      await openTab('Details')
      await openTab('Steps')
      expect(within(stepList()).getByText(NO_STEPS_ON_PAGE)).toBeVisible()
    })

    it('opens each tab at its top, as they scroll in one place', async () => {
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)
      const scrolls = screen.getByRole('tabpanel', { name: 'Details' })
        .parentElement as HTMLElement
      // As if scrolled down, which jsdom doesn't do
      Object.defineProperty(scrolls, 'scrollTop', {
        value: 300,
        writable: true,
      })

      // From the Details tab it starts at
      await userEvent.keyboard('{ArrowRight}')

      expect(screen.getByRole('tab', { name: 'Ingredients' })).toHaveFocus()
      expect(ingredientList()).toBeVisible()
      expect(scrolls.scrollTop).toBe(0)
    })

    it('opens the tab with the first mistake on Save, at that field, marking each tab till it’s fixed', async () => {
      const fetchMock = mockFetch(201, saved)
      render(
        <RecipeForm
          defaultValues={{
            ...draft,
            steps: [{ text: 'x'.repeat(RECIPE_LIMITS.step + 1) }],
          }}
          onSaved={jest.fn()}
        />,
      )
      // Added after the steps' fields, so react-hook-form's own focus, in
      // the order fields came, would go to the step, though it's after it
      await openTab('Ingredients')
      await userEvent.click(button('Add ingredient'))
      await userEvent.type(field('Amount 3'), '1 pinch')
      await openTab('Details')

      await userEvent.click(button('Save recipe'))
      // react-hook-form tries again a moment later
      await settle()

      expect(screen.getByRole('tab', { name: /^Ingredients/ })).toHaveAttribute(
        'aria-selected',
        'true',
      )
      expect(field('Ingredient 3')).toHaveFocus()
      expect(fetchMock).not.toHaveBeenCalled()
      // Each tab with a mistake is marked, opened or not, until it's fixed
      expect(
        screen.getByText('Check the Ingredients and Steps tabs.'),
      ).toBeInTheDocument()

      await userEvent.type(field('Ingredient 3'), 'salt')

      expect(
        await screen.findByText('Check the Steps tab.'),
      ).toBeInTheDocument()
    })
  })

  it('saves a new recipe with the edits made', async () => {
    const fetchMock = mockFetch(201, saved)
    const onSaved = jest.fn()
    render(<RecipeForm defaultValues={draft} onSaved={onSaved} />)

    await userEvent.clear(screen.getByLabelText(/Title/))
    await userEvent.type(screen.getByLabelText(/Title/), 'Roasted Tomato Soup')
    await openTab('Ingredients')
    await userEvent.click(button('More for ingredient 1'))
    await userEvent.click(button('Remove ingredient'))
    await openTab('Steps')
    await userEvent.click(screen.getByRole('button', { name: 'Add step' }))
    await userEvent.type(screen.getByLabelText('Step 3'), 'Serve hot.')
    await openTab('Details')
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

  it('saves rows without a section as they were, as a step every way to cook shares', async () => {
    const fetchMock = mockFetch(200, saved)
    const ingredients = [...draft.ingredients, { quantity: '1', name: 'lemon' }]
    const steps = [
      { text: 'Chop the onion.' },
      { text: 'Simmer 40 minutes.', section: 'Stovetop' },
      { text: 'Pressure cook 10 minutes.', section: 'Instant Pot' },
      { text: 'Serve with lemon.' },
    ]
    render(
      <RecipeForm
        defaultValues={{ ...draft, ingredients, steps }}
        recipeId={9}
        onSaved={jest.fn()}
      />,
    )

    await userEvent.type(screen.getByLabelText(/Title/), '!')
    await userEvent.click(button('Save recipe'))

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    const sent = sentBody(fetchMock)
    expect(sent.ingredients[2]).toEqual(ingredients[2])
    expect(sent.steps).toEqual(steps)
    expect(methodsOf(sent.steps)?.after).toEqual([steps[3]])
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

  describe('when each ingredient needs an amount', () => {
    const NO_AMOUNT = 'Add an amount, like “1 tsp”, “a pinch” or “to taste”.'
    const unmeasured: RecipeInput = {
      ...handWritten,
      ingredients: [
        { quantity: '2 lbs', name: 'tomatoes' },
        { quantity: '', name: 'salt' },
      ],
    }

    it('refuses an ingredient without one, under its row, until it has one in its name', async () => {
      const fetchMock = mockFetch(201, saved)
      render(
        <RecipeForm
          defaultValues={unmeasured}
          requireAmounts
          onSaved={jest.fn()}
        />,
      )

      await userEvent.click(button('Save recipe'))

      const amount = field('Amount 2')
      expect(amount).toHaveFocus()
      expect(amount).toHaveAttribute('aria-invalid', 'true')
      expect(amount).toHaveAccessibleDescription(NO_AMOUNT)
      expect(fetchMock).not.toHaveBeenCalled()

      await userEvent.type(field('Ingredient 2'), ', to taste')
      expect(amount).not.toHaveAttribute('aria-invalid')
      expect(screen.queryByText(NO_AMOUNT)).not.toBeInTheDocument()

      await userEvent.click(button('Save recipe'))
      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(sentBody(fetchMock).ingredients).toEqual([
        { quantity: '2 lbs', name: 'tomatoes' },
        { quantity: '', name: 'salt, to taste' },
      ])
    })

    it('saves one without an amount otherwise', async () => {
      const fetchMock = mockFetch(201, saved)
      render(<RecipeForm defaultValues={unmeasured} onSaved={jest.fn()} />)

      await userEvent.click(button('Save recipe'))

      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(screen.queryByText(NO_AMOUNT)).not.toBeInTheDocument()
    })
  })

  it('refuses a heading left without a name, focusing it, until it’s named', async () => {
    const fetchMock = mockFetch(201, saved)
    render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)
    const heading = field('Name of the section before ingredient 2')

    await userEvent.clear(heading)
    await userEvent.click(button('Save recipe'))

    expect(heading).toHaveFocus()
    expect(heading).toHaveAccessibleDescription(
      'Name this section, or remove it.',
    )
    expect(fetchMock).not.toHaveBeenCalled()

    // Enter moves on to the section's first row, rather than saving
    await userEvent.type(heading, 'To serve{Enter}')
    expect(heading).not.toHaveAccessibleDescription()
    expect(field('Amount 2')).toHaveFocus()
    expect(fetchMock).not.toHaveBeenCalled()
    await userEvent.click(button('Save recipe'))
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(sentBody(fetchMock).ingredients).toEqual([
      { quantity: '2 lbs', name: 'tomatoes' },
      { quantity: '1 tsp', name: 'salt', section: 'To serve' },
    ])
  })

  it('drops a heading’s error once it’s removed, so it isn’t shown on another', async () => {
    mockFetch(201, saved)
    const steps = [
      { text: 'Melt.', section: 'Sauce' },
      { text: 'Stir.', section: 'Sauce' },
      { text: 'Serve.', section: 'Serve' },
    ]
    render(
      <RecipeForm defaultValues={{ ...draft, steps }} onSaved={jest.fn()} />,
    )
    await openTab('Steps')
    await userEvent.click(button('More for step 2'))
    await userEvent.click(button('Start a section here'))
    await userEvent.click(button('Save recipe'))
    expect(
      field('Name of the section before step 2'),
    ).toHaveAccessibleDescription('Name this section, or remove it.')

    await userEvent.click(button('Remove the heading before step 2'))
    // Into the next section, its heading now over this step
    await userEvent.click(button('More for step 2'))
    await userEvent.click(button('Move down'))

    const serve = field('Name of the section before step 2')
    expect(serve).toHaveValue('Serve')
    expect(serve).not.toHaveAccessibleDescription()
    expect(serve).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('keeps the amount narrow beside the ingredient on a phone', () => {
    render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

    // w-auto would win over w-24 in the stylesheet, and the amount would take
    // the width of its text box, squeezing the ingredient on a phone
    const amount = screen.getByLabelText('Amount 1').parentElement
    expect(amount).toHaveClass('w-24')
    expect(amount).not.toHaveClass('w-auto')
  })

  it('moves on from the title with Enter, rather than saving', async () => {
    const fetchMock = mockFetch(201, saved)
    const onSaved = jest.fn()
    render(
      <RecipeForm
        defaultValues={{ ...draft, title: '' }}
        onSaved={onSaved}
        focusTitle
      />,
    )

    await userEvent.type(screen.getByLabelText(/^Title/), 'Pancakes{Enter}')

    expect(screen.getByLabelText('Description')).toHaveFocus()
    expect(screen.getByLabelText(/^Title/)).toHaveValue('Pancakes')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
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
        <RecipeForm defaultValues={handWritten} onSaved={jest.fn()} />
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
          defaultValues={{ ...handWritten, public: true }}
          recipeId={100}
          editAs='maker'
          onSaved={jest.fn()}
        />
      </WithRecipes>,
    )

    const toggle = screen.getByRole('switch', { name: 'Public' })
    expect(toggle).toBeEnabled()
    expect(toggle).toBeChecked()
    expect(within(document.body).getByText(/up to 3/)).toBeInTheDocument()
  })

  it.each([
    ['being reviewed from its site', {}],
    [
      'saved, once its link is cleared',
      {
        defaultValues: handWritten,
        recipeId: 9,
        editAs: 'maker' as const,
        imported: true,
      },
    ],
  ])(
    'says a recipe imported from a site stays private, in place of the switch, when it’s %s',
    async (_, props) => {
      render(
        <RecipeForm defaultValues={draft} onSaved={jest.fn()} {...props} />,
      )

      const lock = screen.getByRole('button', { name: LOCK })
      expect(
        screen.queryByRole('switch', { name: 'Public' }),
      ).not.toBeInTheDocument()
      await userEvent.click(lock)
      expect(lock).toHaveAccessibleDescription(
        'Locked because it was imported from another site, so it stays private.',
      )
    },
  )

  it('tells the maker of a copy someone shared that it stays private', async () => {
    render(
      <RecipeForm
        defaultValues={handWritten}
        recipeId={9}
        editAs='maker'
        sharedBy='Sam'
        onSaved={jest.fn()}
      />,
    )

    const lock = screen.getByRole('button', { name: LOCK })
    expect(
      screen.queryByRole('switch', { name: 'Public' }),
    ).not.toBeInTheDocument()
    await userEvent.click(lock)
    expect(lock).toHaveAccessibleDescription(
      'Locked because it’s a copy someone shared with you, so it stays private.',
    )
  })

  it('leaves whether another member’s recipe is public to them', () => {
    render(
      <RecipeForm
        defaultValues={{ ...handWritten, public: true }}
        recipeId={9}
        editAs='member'
        onSaved={jest.fn()}
      />,
    )

    expect(
      screen.queryByRole('switch', { name: 'Public' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: LOCK })).not.toBeInTheDocument()
  })

  describe('rows left empty', () => {
    it('saves a reviewed recipe without them', async () => {
      const fetchMock = mockFetch(201, saved)
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      await openTab('Ingredients')
      await userEvent.click(button('Add ingredient'))
      await openTab('Steps')
      await userEvent.click(button('Add step'))
      await userEvent.type(field('Step 3'), ' '.repeat(3))
      await userEvent.click(button('Save recipe'))

      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(sentBody(fetchMock)).toMatchObject({
        ingredients: draft.ingredients,
        steps: draft.steps,
      })
    })

    it('saves an edited recipe without them, wherever they are', async () => {
      const fetchMock = mockFetch(200, saved)
      render(
        <RecipeForm defaultValues={draft} recipeId={9} onSaved={jest.fn()} />,
      )

      await openTab('Ingredients')
      await userEvent.clear(field('Amount 1'))
      await userEvent.clear(field('Ingredient 1'))
      await userEvent.click(button('Add ingredient'))
      await openTab('Steps')
      await userEvent.clear(field('Step 1'))
      await userEvent.click(button('Save recipe'))

      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(fetchMock.mock.calls[0][0]).toBe('/api/recipe/9')
      expect(sentBody(fetchMock)).toMatchObject({
        ingredients: [
          { quantity: '1 tsp', name: 'salt', section: 'To finish' },
        ],
        steps: [{ text: 'Blend.' }],
      })
    })

    it('still refuses an amount with no ingredient', async () => {
      const fetchMock = mockFetch(201, saved)
      render(<RecipeForm defaultValues={blank} onSaved={jest.fn()} />)

      await userEvent.type(field('Amount 1'), '1 tsp')
      await userEvent.click(button('Save recipe'))

      expect(
        await screen.findByText('Enter the ingredient'),
      ).toBeInTheDocument()
      expect(field('Ingredient 1')).toHaveAttribute('aria-invalid', 'true')
      expect(fetchMock).not.toHaveBeenCalled()
    })
    it('clears the row’s error once its amount is emptied too', async () => {
      render(<RecipeForm defaultValues={blank} onSaved={jest.fn()} />)
      await userEvent.type(field('Amount 1'), '2 cups')
      await userEvent.click(button('Save recipe'))
      expect(
        await screen.findByText('Enter the ingredient'),
      ).toBeInTheDocument()

      await userEvent.clear(field('Amount 1'))

      await waitFor(() =>
        expect(field('Ingredient 1')).not.toHaveAttribute('aria-invalid'),
      )
      expect(screen.queryByText('Enter the ingredient')).not.toBeInTheDocument()
    })
  })

  describe('typing quickly', () => {
    it('adds an ingredient after the one Enter is pressed in, in its section', async () => {
      const fetchMock = mockFetch(201, saved)
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)
      await openTab('Ingredients')

      await userEvent.type(field('Ingredient 2'), '{Enter}')

      expect(field('Amount 3')).toHaveFocus()
      await userEvent.type(field('Amount 3'), '1 pinch{Enter}')
      expect(field('Ingredient 3')).toHaveFocus()
      await userEvent.type(field('Ingredient 3'), 'pepper')
      // Still one heading: the row is in the section it was added from
      expect(headings(ingredientList())).toEqual(['To finish'])

      await userEvent.type(field('Ingredient 1'), '{Enter}')
      expect(field('Amount 2')).toHaveFocus()
      expect(ingredientRows()).toEqual([
        ['2 lbs', 'tomatoes'],
        ['', ''],
        ['1 tsp', 'salt'],
        ['1 pinch', 'pepper'],
      ])
      // Enter never sent the form
      expect(fetchMock).not.toHaveBeenCalled()

      await userEvent.click(button('Save recipe'))
      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(sentBody(fetchMock).ingredients).toEqual([
        { quantity: '2 lbs', name: 'tomatoes' },
        { quantity: '1 tsp', name: 'salt', section: 'To finish' },
        { quantity: '1 pinch', name: 'pepper', section: 'To finish' },
      ])
    })

    it('moves on to the next ingredient when it’s already empty', async () => {
      render(<RecipeForm defaultValues={blank} onSaved={jest.fn()} />)
      await openTab('Ingredients')

      await userEvent.type(field('Ingredient 1'), 'flour{Enter}')
      expect(field('Amount 2')).toHaveFocus()

      await userEvent.type(field('Ingredient 1'), '{Enter}')

      expect(field('Amount 2')).toHaveFocus()
      expect(ingredientRows()).toEqual([
        ['', 'flour'],
        ['', ''],
      ])
    })

    it('goes from an amount to its ingredient on Enter', async () => {
      const fetchMock = mockFetch(201, saved)
      render(<RecipeForm defaultValues={blank} onSaved={jest.fn()} />)
      await openTab('Ingredients')

      await userEvent.type(field('Amount 1'), '2 cups{Enter}')

      expect(field('Ingredient 1')).toHaveFocus()
      expect(ingredientRows()).toEqual([['2 cups', '']])
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('adds a step after the one Enter is pressed in', async () => {
      const fetchMock = mockFetch(201, saved)
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)
      await openTab('Steps')

      await userEvent.type(field('Step 1'), '{Enter}')

      expect(field('Step 2')).toHaveFocus()
      expect(stepRows()).toEqual(['Roast the tomatoes.', '', 'Blend.'])
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('makes a new line in a step on Shift+Enter', async () => {
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)
      await openTab('Steps')

      await userEvent.type(field('Step 1'), '{Shift>}{Enter}{/Shift}Slowly.')

      expect(stepRows()).toEqual(['Roast the tomatoes.\nSlowly.', 'Blend.'])
      expect(field('Step 1')).toHaveFocus()
    })

    it.each([
      ['Amount 1', 'Ingredients'],
      ['Ingredient 1', 'Ingredients'],
      ['Step 1', 'Steps'],
    ] as const)(
      'leaves Enter in %s to an input method confirming a word',
      async (label, tab) => {
        render(<RecipeForm defaultValues={blank} onSaved={jest.fn()} />)
        await openTab(tab)
        await userEvent.click(field(label))

        // Safari ends the composition first, so only keyCode 229 shows it
        fireEvent.keyDown(field(label), { key: 'Enter', keyCode: 229 })
        fireEvent.keyDown(field(label), { key: 'Enter', isComposing: true })
        await settle()

        expect(field(label)).toHaveFocus()
        await openTab('Ingredients')
        expect(ingredientRows()).toEqual([['', '']])
        await openTab('Steps')
        expect(stepRows()).toEqual([''])
      },
    )

    it('works the same editing a saved recipe', async () => {
      render(
        <RecipeForm defaultValues={draft} recipeId={9} onSaved={jest.fn()} />,
      )

      await userEvent.type(field('Amount 1'), '{Enter}')
      expect(field('Ingredient 1')).toHaveFocus()
      await userEvent.type(field('Ingredient 1'), '{Enter}')
      expect(field('Amount 2')).toHaveFocus()
      await userEvent.type(field('Step 2'), '{Enter}')
      expect(field('Step 3')).toHaveFocus()
    })
  })

  describe('adding several', () => {
    it('adds ingredients one a line, in place of the empty row', async () => {
      const fetchMock = mockFetch(201, saved)
      render(<RecipeForm defaultValues={blank} onSaved={jest.fn()} />)
      await openTab('Ingredients')

      await userEvent.click(button('Add several ingredients'))
      expect(
        within(ingredientList()).getByRole('textbox', {
          name: 'One ingredient per line',
        }),
      ).toHaveFocus()
      await userEvent.paste(
        '- 2 cups flour\n\n• 1 tsp salt\nFor the sauce:\n1. 3 tbsp butter\n2) 1 cup cream\n',
      )
      await userEvent.click(button('Add ingredients'))

      expect(ingredientRows()).toEqual([
        ['2 cups', 'flour'],
        ['1 tsp', 'salt'],
        ['3 tbsp', 'butter'],
        ['1 cup', 'cream'],
      ])
      expect(headings(ingredientList())).toEqual(['For the sauce'])
      expect(field('Amount 1')).toHaveFocus()
      expect(within(ingredientList()).getByRole('status')).toHaveTextContent(
        'Added 4 ingredients.',
      )
      expect(
        screen.queryByRole('textbox', { name: 'One ingredient per line' }),
      ).not.toBeInTheDocument()

      await userEvent.click(button('Save recipe'))
      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(sentBody(fetchMock).ingredients).toEqual([
        { quantity: '2 cups', name: 'flour' },
        { quantity: '1 tsp', name: 'salt' },
        { quantity: '3 tbsp', name: 'butter', section: 'For the sauce' },
        { quantity: '1 cup', name: 'cream', section: 'For the sauce' },
      ])
    })

    it('adds them after the rows filled in, in the last one’s section', async () => {
      const fetchMock = mockFetch(201, saved)
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)
      await openTab('Ingredients')
      await userEvent.click(button('Add ingredient'))
      await userEvent.click(button('Add ingredient'))

      await addSeveral('ingredients', '1 lime\n2 sprigs mint')

      expect(ingredientRows()).toEqual([
        ['2 lbs', 'tomatoes'],
        ['1 tsp', 'salt'],
        ['1', 'lime'],
        ['2 sprigs', 'mint'],
      ])
      expect(field('Amount 3')).toHaveFocus()
      expect(headings(ingredientList())).toEqual(['To finish'])

      await userEvent.click(button('Save recipe'))
      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(sentBody(fetchMock).ingredients.slice(2)).toEqual([
        { quantity: '1', name: 'lime', section: 'To finish' },
        { quantity: '2 sprigs', name: 'mint', section: 'To finish' },
      ])
    })

    it('adds them to a section just added, in place of its empty row', async () => {
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)
      await openTab('Ingredients')
      await userEvent.click(button('Add section to ingredients'))
      await userEvent.keyboard('To serve')

      await addSeveral('ingredients', '1 lime\n2 sprigs mint')

      expect(ingredientRows()).toEqual([
        ['2 lbs', 'tomatoes'],
        ['1 tsp', 'salt'],
        ['1', 'lime'],
        ['2 sprigs', 'mint'],
      ])
      expect(headings(ingredientList())).toEqual(['To finish', 'To serve'])
    })

    it('adds as many ingredients as fit, and says how many didn’t', async () => {
      render(
        <RecipeForm
          defaultValues={{ ...draft, ingredients: spices(199) }}
          onSaved={jest.fn()}
        />,
      )

      await addSeveral('ingredients', '1 lime\n2 sprigs mint\nsalt')

      expect(ingredientRows()).toHaveLength(200)
      expect(field('Ingredient 200')).toHaveValue('lime')
      expect(within(ingredientList()).getByRole('status')).toHaveTextContent(
        'Added 1 ingredient. 2 were left out, as a recipe can have up to 200 ingredients.',
      )
    })

    it('says none fit once the list is full', async () => {
      render(
        <RecipeForm
          defaultValues={{ ...draft, ingredients: spices(200) }}
          onSaved={jest.fn()}
        />,
      )

      await addSeveral('ingredients', 'salt')

      expect(ingredientRows()).toHaveLength(200)
      expect(within(ingredientList()).getByRole('status')).toHaveTextContent(
        'No ingredients were added, as a recipe can have up to 200 ingredients.',
      )
      expect(button('Add several ingredients')).toHaveFocus()
    })

    it('adds steps one a line, without their numbers', async () => {
      render(<RecipeForm defaultValues={blank} onSaved={jest.fn()} />)

      await addSeveral(
        'steps',
        '1. Heat the oven.\nStep 2: Mix the flour.\n\n3) Bake.',
      )

      expect(stepRows()).toEqual(['Heat the oven.', 'Mix the flour.', 'Bake.'])
      expect(field('Step 1')).toHaveFocus()
      expect(within(stepList()).getByRole('status')).toHaveTextContent(
        'Added 3 steps.',
      )
    })

    it('splits a numbered paragraph into its steps', async () => {
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      await addSeveral(
        'steps',
        '1. Heat the oven. 2. Mix the flour. 3. Bake for 20 minutes.',
      )

      expect(stepRows()).toEqual([
        'Roast the tomatoes.',
        'Blend.',
        'Heat the oven.',
        'Mix the flour.',
        'Bake for 20 minutes.',
      ])
      expect(field('Step 3')).toHaveFocus()
    })

    it('adds as many steps as fit', async () => {
      const steps = Array.from({ length: 99 }, (_, i) => ({
        text: `Stir ${i + 1}.`,
      }))
      render(
        <RecipeForm defaultValues={{ ...draft, steps }} onSaved={jest.fn()} />,
      )

      await addSeveral('steps', 'Rest.\nServe.')

      expect(stepRows()).toHaveLength(100)
      expect(within(stepList()).getByRole('status')).toHaveTextContent(
        'Added 1 step. 1 was left out, as a recipe can have up to 100 steps.',
      )
    })

    it('makes a heading the section of the steps after it, as for each way to cook', async () => {
      const fetchMock = mockFetch(201, saved)
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      await addSeveral(
        'steps',
        'Instant Pot:\nPressure cook 10 minutes.\nStovetop:\nSimmer 40 minutes.',
      )

      expect(stepRows()).toEqual([
        'Roast the tomatoes.',
        'Blend.',
        'Pressure cook 10 minutes.',
        'Simmer 40 minutes.',
      ])
      expect(headings(stepList())).toEqual(['Instant Pot', 'Stovetop'])
      expect(within(stepList()).getByRole('status')).toHaveTextContent(
        'Added 2 steps.',
      )
      await userEvent.click(button('Save recipe'))
      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(sentBody(fetchMock).steps.slice(2)).toEqual([
        { text: 'Pressure cook 10 minutes.', section: 'Instant Pot' },
        { text: 'Simmer 40 minutes.', section: 'Stovetop' },
      ])
    })

    it('splits one long paragraph into steps', async () => {
      render(<RecipeForm defaultValues={blank} onSaved={jest.fn()} />)

      await addSeveral('steps', ONE_PARAGRAPH)

      expect(stepRows()).toEqual(ONE_PARAGRAPH_STEPS)
      expect(within(stepList()).getByRole('status')).toHaveTextContent(
        'Added 3 steps.',
      )
    })

    it('closes without adding anything on Cancel or Escape', async () => {
      render(<RecipeForm defaultValues={blank} onSaved={jest.fn()} />)
      await openTab('Steps')
      const openPanel = () => userEvent.click(button('Add several steps'))

      await openPanel()
      await userEvent.paste('Heat the oven.\nBake.')
      await userEvent.click(button('Cancel adding steps'))

      expect(button('Add several steps')).toHaveFocus()
      await openPanel()
      // Starts empty again
      expect(
        within(stepList()).getByRole('textbox', { name: 'One step per line' }),
      ).toHaveValue('')
      await userEvent.paste('Bake.')
      await userEvent.keyboard('{Escape}')

      expect(button('Add several steps')).toHaveFocus()
      expect(stepRows()).toEqual([''])
      expect(within(stepList()).getByRole('status')).toBeEmptyDOMElement()
    })

    it('says what each add did, even when it’s the same again', async () => {
      render(<RecipeForm defaultValues={blank} onSaved={jest.fn()} />)
      await openTab('Ingredients')
      const status = within(ingredientList()).getByRole('status')

      await addSeveral('ingredients', '1 egg\n2 cups flour')
      const said = status.firstChild
      expect(status).toHaveTextContent('Added 2 ingredients.')
      await addSeveral('ingredients', '1 tsp salt\n2 tbsp oil')

      // A live region only speaks when what's in it changes
      expect(status).toHaveTextContent('Added 2 ingredients.')
      expect(status.firstChild).not.toBe(said)
      expect(ingredientRows()).toHaveLength(4)
    })

    it('adds the lines left in it on saving, rather than losing them', async () => {
      const fetchMock = mockFetch(201, saved)
      render(<RecipeForm defaultValues={blank} onSaved={jest.fn()} />)

      await openTab('Steps')
      await userEvent.click(button('Add several steps'))
      await userEvent.paste('1. Heat the oven.\n2. Bake.')
      // Still there with its tab hidden, as each tab's kept as it was
      await openTab('Ingredients')
      await userEvent.click(button('Add several ingredients'))
      await userEvent.paste('2 cups flour')
      await userEvent.click(button('Save recipe'))

      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(sentBody(fetchMock)).toMatchObject({
        ingredients: [{ quantity: '2 cups', name: 'flour' }],
        steps: [{ text: 'Heat the oven.' }, { text: 'Bake.' }],
      })
      await openTab('Steps')
      expect(
        screen.queryByRole('textbox', { name: 'One step per line' }),
      ).not.toBeInTheDocument()
    })

    it('names its buttons for the list they’re in', async () => {
      render(
        <RecipeForm
          defaultValues={draft}
          recipeId={9}
          onSaved={jest.fn()}
          onCancel={jest.fn()}
        />,
      )

      await openTab('Ingredients')
      await userEvent.click(button('Add several ingredients'))
      expect(
        within(ingredientList()).getByRole('button', {
          name: 'Add ingredients',
        }),
      ).toHaveTextContent(/^Add$/)
      expect(
        within(ingredientList()).getByRole('button', {
          name: 'Cancel adding ingredients',
        }),
      ).toHaveTextContent(/^Cancel$/)
      await openTab('Steps')
      await userEvent.click(button('Add several steps'))
      expect(
        within(stepList()).getByRole('button', { name: 'Add steps' }),
      ).toBeInTheDocument()
      expect(
        within(stepList()).getByRole('button', { name: 'Cancel adding steps' }),
      ).toBeInTheDocument()
      // Only the form's own Cancel is just that
      expect(screen.getAllByRole('button', { name: 'Cancel' })).toHaveLength(1)
    })

    it('waits for something to add', async () => {
      render(<RecipeForm defaultValues={blank} onSaved={jest.fn()} />)
      await openTab('Ingredients')

      await userEvent.click(button('Add several ingredients'))
      await userEvent.paste('  \n ')

      expect(button('Add ingredients')).toBeDisabled()
    })
  })

  describe('pasting several lines into a row', () => {
    it('fills an empty row with the first, and adds the rest after it', async () => {
      render(<RecipeForm defaultValues={blank} onSaved={jest.fn()} />)
      await openTab('Ingredients')

      await pasteInto('Ingredient 1', '1 cup stock\n2 cloves garlic, crushed')

      expect(ingredientRows()).toEqual([
        ['1 cup', 'stock'],
        ['2 cloves', 'garlic, crushed'],
      ])
      expect(field('Amount 1')).toHaveFocus()
      expect(within(ingredientList()).getByRole('status')).toHaveTextContent(
        'Added 2 ingredients.',
      )
    })

    it('keeps the ingredient pasted into, and adds the list after it', async () => {
      const fetchMock = mockFetch(200, saved)
      render(
        <RecipeForm defaultValues={draft} recipeId={9} onSaved={jest.fn()} />,
      )
      await openTab('Ingredients')

      await pasteInto('Ingredient 1', '1 cup stock\n2 cloves garlic, crushed')

      expect(ingredientRows()).toEqual([
        ['2 lbs', 'tomatoes'],
        ['1 cup', 'stock'],
        ['2 cloves', 'garlic, crushed'],
        ['1 tsp', 'salt'],
      ])
      expect(field('Amount 2')).toHaveFocus()
      expect(within(ingredientList()).getByRole('status')).toHaveTextContent(
        'Added 2 ingredients.',
      )

      await userEvent.click(button('Save recipe'))
      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(sentBody(fetchMock).ingredients[0]).toEqual({
        quantity: '2 lbs',
        name: 'tomatoes',
      })
    })

    it('keeps the row’s ingredient when pasting into its amount, in its section', async () => {
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)
      await openTab('Ingredients')

      await pasteInto('Amount 2', 'Flaky salt\nTo serve:\n1 lemon')

      expect(ingredientRows()).toEqual([
        ['2 lbs', 'tomatoes'],
        ['1 tsp', 'salt'],
        ['', 'Flaky salt'],
        ['1', 'lemon'],
      ])
      expect(headings(ingredientList())).toEqual(['To finish', 'To serve'])
      expect(field('Amount 3')).toHaveFocus()
    })

    it('keeps an amount typed when the list is pasted into its ingredient', async () => {
      render(<RecipeForm defaultValues={blank} onSaved={jest.fn()} />)
      await openTab('Ingredients')

      await userEvent.type(field('Amount 1'), '2 cups')
      await pasteInto('Ingredient 1', 'flour\nsugar')

      expect(ingredientRows()).toEqual([
        ['2 cups', ''],
        ['', 'flour'],
        ['', 'sugar'],
      ])
    })

    it('fills a row when the paste replaces all that’s in it', async () => {
      render(
        <RecipeForm
          defaultValues={{
            ...draft,
            ingredients: [{ quantity: '', name: 'stok' }],
          }}
          onSaved={jest.fn()}
        />,
      )
      await openTab('Ingredients')

      await userEvent.tripleClick(field('Ingredient 1'))
      await userEvent.paste('1 cup stock\n2 cloves garlic')

      expect(ingredientRows()).toEqual([
        ['1 cup', 'stock'],
        ['2 cloves', 'garlic'],
      ])
    })

    it('pastes one line as usual', async () => {
      render(<RecipeForm defaultValues={blank} onSaved={jest.fn()} />)
      await openTab('Ingredients')

      await pasteInto('Ingredient 1', '1 tsp cumin\n')

      expect(ingredientRows()).toEqual([['', '1 tsp cumin']])
      expect(within(ingredientList()).getByRole('status')).toBeEmptyDOMElement()
    })

    it('fills an empty step with the first, and adds the rest after it', async () => {
      render(<RecipeForm defaultValues={blank} onSaved={jest.fn()} />)
      await openTab('Steps')

      await pasteInto('Step 1', '1. Chop the onion.\n2. Fry it.')

      expect(stepRows()).toEqual(['Chop the onion.', 'Fry it.'])
      expect(field('Step 1')).toHaveFocus()
      expect(within(stepList()).getByRole('status')).toHaveTextContent(
        'Added 2 steps.',
      )
    })

    it('keeps the step pasted into, and adds the list after it', async () => {
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)
      await openTab('Steps')

      await pasteInto('Step 2', '1. Chop the onion.\n2. Fry it.')

      expect(stepRows()).toEqual([
        'Roast the tomatoes.',
        'Blend.',
        'Chop the onion.',
        'Fry it.',
      ])
      expect(field('Step 3')).toHaveFocus()
      expect(within(stepList()).getByRole('status')).toHaveTextContent(
        'Added 2 steps.',
      )
    })

    it('makes a heading pasted into a step the section of the steps after it', async () => {
      render(<RecipeForm defaultValues={blank} onSaved={jest.fn()} />)
      await openTab('Steps')

      await pasteInto(
        'Step 1',
        'Instant Pot\nPressure cook 10 minutes.\nStovetop\nSimmer 40 minutes.',
      )

      expect(stepRows()).toEqual([
        'Pressure cook 10 minutes.',
        'Simmer 40 minutes.',
      ])
      expect(headings(stepList())).toEqual(['Instant Pot', 'Stovetop'])
    })

    it('keeps the steps after a heading pasted among them in their own section', async () => {
      const fetchMock = mockFetch(201, saved)
      const steps = [
        { text: 'Brown the chicken.', section: 'Chicken' },
        { text: 'Rest it.', section: 'Chicken' },
      ]
      render(
        <RecipeForm defaultValues={{ ...draft, steps }} onSaved={jest.fn()} />,
      )
      await openTab('Steps')

      await pasteInto('Step 1', '\nFor the sauce:\nMelt the butter.')
      expect(headings(stepList())).toEqual([
        'Chicken',
        'For the sauce',
        'Chicken',
      ])

      // Each its own section, renamed apart, and joined apart
      const last = field('Name of the section before step 3')
      await userEvent.clear(last)
      await userEvent.type(last, 'To finish')
      await userEvent.click(button('More for step 2'))
      await userEvent.click(button('Move up'))
      expect(headings(stepList())).toEqual(['Chicken', 'To finish'])
      await userEvent.click(button('Save recipe'))
      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(sentBody(fetchMock).steps).toEqual([
        { text: 'Brown the chicken.', section: 'Chicken' },
        { text: 'Melt the butter.', section: 'Chicken' },
        { text: 'Rest it.', section: 'To finish' },
      ])
    })

    it('keeps what a step says when more is pasted at its end', async () => {
      const fetchMock = mockFetch(200, saved)
      const steps = [{ text: 'Heat the oven to 200C and grease a tin.' }]
      render(
        <RecipeForm
          defaultValues={{ ...draft, steps }}
          recipeId={9}
          onSaved={jest.fn()}
        />,
      )
      await openTab('Steps')

      await pasteInto('Step 1', ' Then flour it.\nline the tin with paper')

      expect(stepRows()).toEqual([
        'Heat the oven to 200C and grease a tin.',
        'Then flour it.',
        'line the tin with paper',
      ])
      await userEvent.click(button('Save recipe'))
      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(sentBody(fetchMock).steps[0]).toEqual(steps[0])
    })

    it('moves the errors found on saving with their rows', async () => {
      const fetchMock = mockFetch(201, saved)
      render(
        <RecipeForm
          defaultValues={{
            ...draft,
            ingredients: [
              { quantity: '', name: 'eggs' },
              { quantity: '2 cups', name: '' },
            ],
          }}
          onSaved={jest.fn()}
        />,
      )
      await openTab('Ingredients')
      await userEvent.click(button('Save recipe'))
      expect(field('Ingredient 2')).toHaveAttribute('aria-invalid', 'true')

      await pasteInto('Ingredient 1', '3 eggs\n1 tsp salt\n2 tbsp oil')

      expect(ingredientRows()).toEqual([
        ['', 'eggs'],
        ['3', 'eggs'],
        ['1 tsp', 'salt'],
        ['2 tbsp', 'oil'],
        ['2 cups', ''],
      ])
      for (const row of [1, 2, 3, 4]) {
        expect(field(`Ingredient ${row}`)).not.toHaveAttribute('aria-invalid')
      }
      expect(field('Ingredient 5')).toHaveAttribute('aria-invalid', 'true')
      expect(field('Ingredient 5')).toHaveAccessibleDescription(
        'Enter the ingredient',
      )
      expect(screen.getAllByText('Enter the ingredient')).toHaveLength(1)
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('drops the error of a row the paste fills', async () => {
      render(
        <RecipeForm
          defaultValues={{
            ...draft,
            ingredients: [{ quantity: '2 cups', name: '' }],
          }}
          onSaved={jest.fn()}
        />,
      )
      await openTab('Ingredients')
      await userEvent.click(button('Save recipe'))
      expect(
        await screen.findByText('Enter the ingredient'),
      ).toBeInTheDocument()

      await userEvent.tripleClick(field('Amount 1'))
      await userEvent.paste('2 cups flour\n1 tsp salt')

      expect(ingredientRows()).toEqual([
        ['2 cups', 'flour'],
        ['1 tsp', 'salt'],
      ])
      expect(field('Ingredient 1')).not.toHaveAttribute('aria-invalid')
      expect(screen.queryByText('Enter the ingredient')).not.toBeInTheDocument()
    })
  })

  describe('splitting a step', () => {
    it.each([
      ['reviewing an import', undefined],
      ['editing a saved recipe', 9],
    ])(
      'offers it only for a step that reads as several, %s',
      async (_, recipeId) => {
        render(
          <RecipeForm
            defaultValues={{
              ...draft,
              steps: [{ text: 'Roast the tomatoes.' }, { text: ONE_PARAGRAPH }],
            }}
            recipeId={recipeId}
            onSaved={jest.fn()}
          />,
        )
        await openTab('Steps')

        expect(splitButton(1)).not.toBeInTheDocument()
        expect(splitButton(2)).toHaveTextContent('Split into steps')
        // Tall enough to tap, as the form's own buttons are
        expect(splitButton(2)).toHaveClass('min-h-11')
      },
    )

    it('offers it once a step reads as several, as when one is pasted', async () => {
      render(<RecipeForm defaultValues={blank} onSaved={jest.fn()} />)
      await openTab('Steps')
      expect(splitButton(1)).not.toBeInTheDocument()

      await pasteInto('Step 1', ONE_PARAGRAPH)

      expect(stepRows()).toEqual([ONE_PARAGRAPH])
      expect(splitButton(1)).toBeInTheDocument()
    })

    it('puts the steps in its place, in its section', async () => {
      const fetchMock = mockFetch(201, saved)
      render(
        <RecipeForm
          defaultValues={{
            ...draft,
            steps: [
              { text: 'Pat the chicken dry.' },
              { text: ONE_PARAGRAPH, section: 'Chicken' },
              { text: 'Serve with rice.', section: 'Chicken' },
            ],
          }}
          onSaved={jest.fn()}
        />,
      )
      await openTab('Steps')

      await userEvent.click(splitButton(2) as HTMLElement)

      expect(stepRows()).toEqual([
        'Pat the chicken dry.',
        ...ONE_PARAGRAPH_STEPS,
        'Serve with rice.',
      ])
      expect(field('Step 2')).toHaveFocus()
      expect(within(stepList()).getByRole('status')).toHaveTextContent(
        'Split into 3 steps.',
      )
      expect(splitButton(2)).not.toBeInTheDocument()
      // Its heading still over the first of them
      expect(headings(stepList())).toEqual(['Chicken'])
      expect(field('Name of the section before step 2')).toHaveValue('Chicken')

      await userEvent.click(button('Save recipe'))
      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(sentBody(fetchMock).steps).toEqual([
        { text: 'Pat the chicken dry.' },
        ...ONE_PARAGRAPH_STEPS.map(text => ({ text, section: 'Chicken' })),
        { text: 'Serve with rice.', section: 'Chicken' },
      ])
    })

    it('leaves it whole when its steps wouldn’t all fit', async () => {
      const steps = [
        ...Array.from({ length: 98 }, (_, i) => ({ text: `Stir ${i + 1}.` })),
        { text: ONE_PARAGRAPH },
      ]
      render(
        <RecipeForm defaultValues={{ ...draft, steps }} onSaved={jest.fn()} />,
      )
      await openTab('Steps')

      await userEvent.click(splitButton(99) as HTMLElement)

      expect(stepRows()).toHaveLength(99)
      expect(stepRows().at(-1)).toBe(ONE_PARAGRAPH)
      expect(within(stepList()).getByRole('status')).toHaveTextContent(
        'Step 99 wasn’t split, as a recipe can have up to 100 steps.',
      )
    })

    it('splits it when its steps just fit', async () => {
      const steps = [
        ...Array.from({ length: 97 }, (_, i) => ({ text: `Stir ${i + 1}.` })),
        { text: ONE_PARAGRAPH },
      ]
      render(
        <RecipeForm defaultValues={{ ...draft, steps }} onSaved={jest.fn()} />,
      )
      await openTab('Steps')

      await userEvent.click(splitButton(98) as HTMLElement)

      expect(stepRows()).toHaveLength(100)
      expect(stepRows().slice(-3)).toEqual(ONE_PARAGRAPH_STEPS)
      expect(within(stepList()).getByRole('status')).toHaveTextContent(
        'Split into 3 steps.',
      )
    })
  })

  describe('its photo', () => {
    it('offers to take a photo on phones, or choose one', () => {
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      expect(photo()).not.toBeInTheDocument()
      expect(button('Take a photo')).toHaveClass('not-pointer-coarse:hidden')
      expect(
        screen.getByLabelText('Take a photo for the recipe'),
      ).toHaveAttribute('capture', 'environment')
      expect(button('Choose a photo')).toBeInTheDocument()
      expect(
        screen.getByRole('group', { name: 'Photo' }),
      ).toHaveAccessibleDescription(
        'Hold your phone sideways for the best fit.',
      )
    })

    it('shows the recipe’s photo, to change or remove', () => {
      render(
        <RecipeForm
          defaultValues={{ ...draft, imageUrl: PHOTO_URL }}
          onSaved={jest.fn()}
        />,
      )

      expect(photo()).toBeInTheDocument()
      expect(button('Change photo')).toBeInTheDocument()
      expect(button('Remove photo')).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Take a photo' }),
      ).not.toBeInTheDocument()
    })

    it('shows a photo as soon as it’s picked, without sending it', async () => {
      const fetchMock = mockFetch(201, saved)
      const onCancel = jest.fn()
      render(
        <RecipeForm
          defaultValues={draft}
          onSaved={jest.fn()}
          onCancel={onCancel}
        />,
      )

      await pickPhoto()

      expect(shrinkPhoto).toHaveBeenCalledWith(expect.any(File), RECIPE_PHOTO)
      expect(photo()).toHaveAttribute('src', PREVIEW)
      expect(
        screen.getByText('Photo ready. It’s added when you save the recipe.'),
      ).toBeInTheDocument()

      await userEvent.click(button('Cancel'))
      expect(onCancel).toHaveBeenCalled()
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('sends the photo on Save, then saves the recipe with it', async () => {
      const fetchMock = mockFetches([201, { url: PHOTO_URL }], [201, saved])
      const onSaved = jest.fn()
      render(<RecipeForm defaultValues={draft} onSaved={onSaved} />)

      await pickPhoto()
      await userEvent.click(button('Save recipe'))

      await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved))
      const [url, upload] = fetchMock.mock.calls[0]
      expect(url).toBe('/api/recipe/photo')
      expect(upload).toMatchObject({
        method: 'POST',
        headers: { 'content-type': 'image/jpeg' },
      })
      // The JPEG's own bytes, not its base64
      expect(upload.body).toBeInstanceOf(Blob)
      expect(upload.body).toMatchObject({ type: 'image/jpeg', size: 4 })
      expect(fetchMock.mock.calls[1][0]).toBe('/api/recipe')
      expect(sentBody(fetchMock, 1)).toMatchObject({ imageUrl: PHOTO_URL })
    })

    it('replaces a saved recipe’s photo', async () => {
      const fetchMock = mockFetches([201, { url: PHOTO_URL }], [200, saved])
      render(
        <RecipeForm
          defaultValues={{
            ...draft,
            imageUrl: 'https://soup.example.com/old.jpg',
          }}
          recipeId={9}
          onSaved={jest.fn()}
        />,
      )

      await pickPhoto()
      expect(photo()).toHaveAttribute('src', PREVIEW)
      await userEvent.click(button('Save recipe'))

      await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
      expect(fetchMock.mock.calls[1][0]).toBe('/api/recipe/9')
      expect(sentBody(fetchMock, 1)).toMatchObject({ imageUrl: PHOTO_URL })
    })

    it('waits for a photo picked to be ready before saving', async () => {
      const finishShrinking = shrinkSlowly()
      const fetchMock = mockFetches([201, { url: PHOTO_URL }], [200, saved])
      const onSaved = jest.fn()
      render(
        <RecipeForm
          defaultValues={{
            ...draft,
            imageUrl: 'https://soup.example.com/old.jpg',
          }}
          recipeId={9}
          onSaved={onSaved}
        />,
      )

      await pickPhoto()
      expect(button('Save recipe')).toBeDisabled()
      await userEvent.click(button('Save recipe'))
      // However the form's sent
      fireEvent.submit(button('Save recipe').closest('form') as HTMLElement)
      await settle()
      expect(fetchMock).not.toHaveBeenCalled()

      await finishShrinking()
      await userEvent.click(button('Save recipe'))

      await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved))
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
        '/api/recipe/photo',
        '/api/recipe/9',
      ])
      expect(sentBody(fetchMock, 1)).toMatchObject({ imageUrl: PHOTO_URL })
    })

    it('saves nothing once the form’s closed while the photo is sent', async () => {
      let finishUpload: ((response: unknown) => void) | undefined
      const fetchMock = jest
        .fn()
        .mockImplementationOnce(
          () =>
            new Promise(resolve => {
              finishUpload = resolve
            }),
        )
        .mockResolvedValue(reply(201, saved))
      globalThis.fetch = fetchMock
      const onSaved = jest.fn()
      const { unmount } = render(
        <RecipeForm defaultValues={draft} onSaved={onSaved} />,
      )

      await pickPhoto()
      await userEvent.click(button('Save recipe'))
      // As Cancel, Start over and closing the modal do
      unmount()
      finishUpload?.(reply(201, { url: PHOTO_URL }))
      await settle()

      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
        '/api/recipe/photo',
      ])
      expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true)
      expect(onSaved).not.toHaveBeenCalled()
    })

    it('still passes on the recipe saved once the form’s closed while it’s sent', async () => {
      let finishSave: ((response: unknown) => void) | undefined
      const fetchMock = jest.fn().mockImplementationOnce(
        () =>
          new Promise(resolve => {
            finishSave = resolve
          }),
      )
      globalThis.fetch = fetchMock
      const onSaved = jest.fn()
      const { unmount } = render(
        <RecipeForm defaultValues={draft} onSaved={onSaved} />,
      )

      await userEvent.click(button('Save recipe'))
      unmount()
      finishSave?.(reply(201, saved))
      await settle()

      // The server saves it even so, so the lists and drafts still need it
      expect(fetchMock.mock.calls[0][1].signal).toBeUndefined()
      expect(onSaved).toHaveBeenCalledWith(saved)
    })

    it('shows it’s saving while the photo is sent', async () => {
      let finishUpload: ((response: unknown) => void) | undefined
      globalThis.fetch = jest.fn(
        () =>
          new Promise(resolve => {
            finishUpload = resolve
          }),
      ) as never
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      await pickPhoto()
      await userEvent.click(button('Save recipe'))

      expect(button('Save recipe')).toHaveAttribute('aria-busy', 'true')
      expect(button('Change photo')).toBeDisabled()
      expect(button('Remove photo')).toBeDisabled()
      finishUpload?.(
        reply(503, { message: 'Photos can’t be added right now.' }),
      )
      expect(await screen.findByRole('alert')).toBeInTheDocument()
    })

    it('keeps the form and the photo when the photo isn’t added', async () => {
      const fetchMock = mockFetches(
        [
          429,
          {
            error: 'PHOTO_LIMIT',
            message: 'You can add up to 20 photos a day. Try again tomorrow.',
          },
        ],
        [201, { url: PHOTO_URL }],
        [201, saved],
      )
      const onSaved = jest.fn()
      render(<RecipeForm defaultValues={draft} onSaved={onSaved} />)

      await pickPhoto()
      await userEvent.click(button('Save recipe'))

      // Next to the photo, at the top of the form, and scrolled to
      const alert = await within(photoGroup()).findByRole('alert')
      expect(alert).toHaveTextContent(
        'You can add up to 20 photos a day. Try again tomorrow.',
      )
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
        block: 'nearest',
      })
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(onSaved).not.toHaveBeenCalled()
      expect(photo()).toHaveAttribute('src', PREVIEW)
      expect(button('Save recipe')).toBeEnabled()

      // The same photo goes again, without picking it again
      await userEvent.click(button('Save recipe'))
      await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved))
      expect(fetchMock.mock.calls[1][0]).toBe('/api/recipe/photo')
    })

    it('shows the photo when it isn’t added, whichever tab was shown', async () => {
      mockFetch(429, {
        error: 'PHOTO_LIMIT',
        message: 'You can add up to 20 photos a day. Try again tomorrow.',
      })
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)
      await pickPhoto()
      await openTab('Steps')

      await userEvent.click(button('Save recipe'))

      await waitFor(() =>
        expect(screen.getByRole('tab', { name: 'Details' })).toHaveAttribute(
          'aria-selected',
          'true',
        ),
      )
      expect(within(photoGroup()).getByRole('alert')).toHaveTextContent(
        'You can add up to 20 photos a day. Try again tomorrow.',
      )
    })

    it('drops why the photo wasn’t added once it’s sent, when the recipe then fails', async () => {
      mockFetches(
        [
          429,
          {
            error: 'PHOTO_LIMIT',
            message: 'You can add up to 20 photos a day. Try again tomorrow.',
          },
        ],
        [201, { url: PHOTO_URL }],
        [500, { message: 'The recipe couldn’t be saved. Try again.' }],
      )
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      await pickPhoto()
      await userEvent.click(button('Save recipe'))
      expect(await within(photoGroup()).findByRole('alert')).toBeInTheDocument()
      await userEvent.click(button('Save recipe'))

      expect(
        await screen.findByText('The recipe couldn’t be saved. Try again.'),
      ).toBeInTheDocument()
      expect(within(photoGroup()).queryByRole('alert')).not.toBeInTheDocument()
    })

    it('says when the photo couldn’t be sent at all', async () => {
      globalThis.fetch = jest.fn().mockRejectedValue(new Error('Offline'))
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      await pickPhoto()
      await userEvent.click(button('Save recipe'))

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'The recipe couldn’t be saved. Check your connection.',
      )
      expect(photo()).toHaveAttribute('src', PREVIEW)
    })

    it('sends the photo once, even if the recipe then fails to save', async () => {
      const fetchMock = mockFetches(
        [201, { url: PHOTO_URL }],
        [409, { error: 'PUBLIC_LIMIT_REACHED', message: 'Too many public' }],
        [201, saved],
      )
      const onSaved = jest.fn()
      render(<RecipeForm defaultValues={draft} onSaved={onSaved} />)

      await pickPhoto()
      await userEvent.click(button('Save recipe'))
      expect(await screen.findByText('Too many public')).toBeInTheDocument()
      // Still the photo as picked, not the kept copy, which would be resized
      // just to show it here
      expect(photo()).toHaveAttribute('src', PREVIEW)
      await userEvent.click(button('Save recipe'))

      await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved))
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
        '/api/recipe/photo',
        '/api/recipe',
        '/api/recipe',
      ])
      expect(sentBody(fetchMock, 2)).toMatchObject({ imageUrl: PHOTO_URL })
    })

    it('removes the photo, then focuses choosing another', async () => {
      const fetchMock = mockFetch(200, saved)
      render(
        <RecipeForm
          defaultValues={{ ...draft, imageUrl: PHOTO_URL }}
          recipeId={9}
          onSaved={jest.fn()}
        />,
      )

      await userEvent.click(button('Remove photo'))

      expect(photo()).not.toBeInTheDocument()
      expect(button('Choose a photo')).toHaveFocus()
      await userEvent.click(button('Save recipe'))
      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(sentBody(fetchMock)).toMatchObject({ imageUrl: '' })
    })

    it('sends nothing for a photo picked, then removed', async () => {
      const fetchMock = mockFetch(201, saved)
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      await pickPhoto()
      await userEvent.click(button('Remove photo'))
      await userEvent.click(button('Save recipe'))

      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/recipe'])
      expect(sentBody(fetchMock)).toMatchObject({ imageUrl: '' })
    })

    it('goes back to the saved photo when a new one is removed', async () => {
      const fetchMock = mockFetch(200, saved)
      render(
        <RecipeForm
          defaultValues={{ ...draft, imageUrl: PHOTO_URL }}
          recipeId={9}
          onSaved={jest.fn()}
        />,
      )

      await pickPhoto()
      await userEvent.click(button('Remove photo'))

      expect(photo()).toHaveAttribute(
        'src',
        expect.stringContaining(encodeURIComponent(PHOTO_URL)),
      )
      expect(button('Change photo')).toHaveFocus()

      // Then the saved photo itself
      await userEvent.click(button('Remove photo'))
      expect(photo()).not.toBeInTheDocument()
      await userEvent.click(button('Save recipe'))
      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
        '/api/recipe/9',
      ])
      expect(sentBody(fetchMock)).toMatchObject({ imageUrl: '' })
    })

    it('drops why a photo wasn’t added once it’s changed or removed', async () => {
      mockFetch(400, {
        error: 'INVALID_PHOTO',
        message: 'That photo couldn’t be read. Try another.',
      })
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      await pickPhoto()
      await userEvent.click(button('Save recipe'))
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'That photo couldn’t be read. Try another.',
      )
      await pickPhoto()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()

      await userEvent.click(button('Save recipe'))
      expect(await screen.findByRole('alert')).toBeInTheDocument()
      await userEvent.click(button('Remove photo'))
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('keeps focus on the photo once one is taken', async () => {
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      // Take a photo goes once there's a photo
      button('Take a photo').focus()
      changePhoto('Take a photo for the recipe')

      await waitFor(() => expect(button('Change photo')).toHaveFocus())
    })

    it('keeps focus on the photo once one is taken where a tap focuses no button', async () => {
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      // As Safari leaves it: where the form starts, on the Details tab
      expect(screen.getByRole('tab', { name: 'Details' })).toHaveFocus()
      changePhoto('Take a photo for the recipe')

      await waitFor(() => expect(button('Change photo')).toHaveFocus())
    })

    it('leaves focus where it was moved while a photo was got ready', async () => {
      const finishShrinking = shrinkSlowly()
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      changePhoto('Choose a photo for the recipe')
      screen.getByRole('textbox', { name: /Title/ }).focus()
      await finishShrinking()

      expect(screen.getByRole('textbox', { name: /Title/ })).toHaveFocus()
    })

    it('keeps focus on the photo while one is got ready', async () => {
      const finishShrinking = shrinkSlowly()
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      // It's turned off meanwhile, so browsers drop its focus, which jsdom
      // doesn't do for a button that's turned off
      button('Choose a photo').focus()
      button('Choose a photo').blur()
      changePhoto('Choose a photo for the recipe')
      expect(button('Choose a photo')).toBeDisabled()
      await finishShrinking()

      expect(button('Change photo')).toHaveFocus()
    })

    it('says when each photo picked is ready', async () => {
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      await pickPhoto()
      const status = screen.getByText(
        'Photo ready. It’s added when you save the recipe.',
      )
      const finishShrinking = shrinkSlowly()
      await pickPhoto()
      expect(status).toHaveTextContent('Getting the photo ready…')
      await finishShrinking()

      expect(status).toHaveTextContent(
        'Photo ready. It’s added when you save the recipe.',
      )
    })

    it('doesn’t say a photo’s ready when the next one can’t be opened', async () => {
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      await pickPhoto()
      const status = screen.getByText(
        'Photo ready. It’s added when you save the recipe.',
      )
      jest
        .mocked(shrinkPhoto)
        .mockRejectedValueOnce(
          new PhotoError(
            'That photo couldn’t be opened. Try a JPEG or PNG photo.',
          ),
        )
      await pickPhoto()

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'That photo couldn’t be opened. Try a JPEG or PNG photo.',
      )
      expect(status).toBeEmptyDOMElement()
      // The photo picked before stays
      expect(photo()).toHaveAttribute('src', PREVIEW)
    })

    it('says when a photo can’t be opened', async () => {
      jest
        .mocked(shrinkPhoto)
        .mockRejectedValue(
          new PhotoError(
            'That photo couldn’t be opened. Try a JPEG or PNG photo.',
          ),
        )
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      await pickPhoto()

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'That photo couldn’t be opened. Try a JPEG or PNG photo.',
      )
      expect(photo()).not.toBeInTheDocument()
    })
  })

  describe('the photos it was read from', () => {
    // As photo import made them: 1568 px, and allowed to be bigger than a
    // recipe's photo. Six and nine bytes, to tell them apart once sent on.
    const READ: ShrunkPhoto[] = [
      {
        type: 'image/jpeg',
        data: '/9j/AAAA',
        preview: 'data:image/jpeg;base64,/9j/AAAA',
      },
      {
        type: 'image/jpeg',
        data: '/9j/BBBBBBBB',
        preview: 'data:image/jpeg;base64,/9j/BBBBBBBB',
      },
    ]

    it('offers them for the recipe’s photo, without choosing one', async () => {
      const fetchMock = mockFetch(201, saved)
      render(
        <RecipeForm
          defaultValues={draft}
          photosRead={READ}
          onSaved={jest.fn()}
        />,
      )

      const thumbnails = within(offer() as HTMLElement)
      expect(thumbnails.getAllByRole('button')).toHaveLength(2)
      // Named by the photo's alt text, as the photo is all the button holds
      expect(
        thumbnails.getByRole('button', { name: 'Use photo 1' }),
      ).toContainElement(screen.getByRole('img', { name: 'Use photo 1' }))
      expect(screen.getByRole('img', { name: 'Use photo 2' })).toHaveAttribute(
        'src',
        READ[1].preview,
      )
      // Most are pages of text
      expect(photo()).not.toBeInTheDocument()
      expect(button('Choose a photo')).toBeInTheDocument()

      await userEvent.click(button('Save recipe'))
      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/recipe'])
      expect(sentBody(fetchMock)).toMatchObject({ imageUrl: '' })
    })

    it('offers nothing for a recipe that wasn’t read from photos', () => {
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      expect(offer()).not.toBeInTheDocument()
    })

    it('makes the one chosen the recipe’s photo, shrunk as one picked is', async () => {
      const fetchMock = mockFetches([201, { url: PHOTO_URL }], [201, saved])
      const onSaved = jest.fn()
      render(
        <RecipeForm
          defaultValues={draft}
          photosRead={READ}
          onSaved={onSaved}
        />,
      )

      await userEvent.click(button('Use photo 2'))

      // Made to fit a recipe's photo, from the photo's own bytes
      expect(shrinkPhoto).toHaveBeenCalledTimes(1)
      expect(shrinkPhoto).toHaveBeenCalledWith(expect.any(Blob), RECIPE_PHOTO)
      expect(jest.mocked(shrinkPhoto).mock.calls[0][0]).toMatchObject({
        type: 'image/jpeg',
        size: 9,
      })
      expect(photo()).toHaveAttribute('src', PREVIEW)
      expect(
        screen.getByText('Photo ready. It’s added when you save the recipe.'),
      ).toBeInTheDocument()
      expect(button('Change photo')).toHaveFocus()
      expect(button('Remove photo')).toBeInTheDocument()
      expect(offer()).not.toBeInTheDocument()
      // Only sent once the recipe's saved
      expect(fetchMock).not.toHaveBeenCalled()

      await userEvent.click(button('Save recipe'))
      await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved))
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
        '/api/recipe/photo',
        '/api/recipe',
      ])
      expect(sentBody(fetchMock, 1)).toMatchObject({ imageUrl: PHOTO_URL })
    })

    it('waits while the one chosen is got ready', async () => {
      const finishShrinking = shrinkSlowly()
      render(
        <RecipeForm
          defaultValues={draft}
          photosRead={READ}
          onSaved={jest.fn()}
        />,
      )

      await userEvent.click(button('Use photo 1'))

      expect(button('Use photo 1')).toBeDisabled()
      expect(button('Use photo 2')).toBeDisabled()
      expect(button('Save recipe')).toBeDisabled()
      expect(screen.getByText('Getting the photo ready…')).toBeInTheDocument()
      await finishShrinking()

      expect(photo()).toHaveAttribute('src', PREVIEW)
      expect(button('Change photo')).toHaveFocus()
    })

    it('offers them again once the photo picked is removed', async () => {
      render(
        <RecipeForm
          defaultValues={draft}
          photosRead={READ}
          onSaved={jest.fn()}
        />,
      )

      await pickPhoto()
      expect(offer()).not.toBeInTheDocument()
      await userEvent.click(button('Remove photo'))

      expect(button('Use photo 1')).toBeInTheDocument()
      expect(button('Choose a photo')).toHaveFocus()
    })

    it('offers them once the recipe’s own photo is removed', async () => {
      render(
        <RecipeForm
          defaultValues={{ ...draft, imageUrl: PHOTO_URL }}
          photosRead={READ}
          onSaved={jest.fn()}
        />,
      )

      expect(offer()).not.toBeInTheDocument()
      await userEvent.click(button('Remove photo'))

      expect(button('Use photo 2')).toBeInTheDocument()
      expect(button('Choose a photo')).toHaveFocus()
    })

    it('says when the one chosen can’t be opened, and keeps offering them', async () => {
      jest
        .mocked(shrinkPhoto)
        .mockRejectedValue(
          new PhotoError(
            'That photo couldn’t be opened. Try a JPEG or PNG photo.',
          ),
        )
      render(
        <RecipeForm
          defaultValues={draft}
          photosRead={READ}
          onSaved={jest.fn()}
        />,
      )

      await userEvent.click(button('Use photo 1'))

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'That photo couldn’t be opened. Try a JPEG or PNG photo.',
      )
      expect(photo()).not.toBeInTheDocument()
      expect(button('Use photo 1')).toBeEnabled()
    })
  })
})
