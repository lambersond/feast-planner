import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { redirect, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { watchResizes } from '../page-end-room/resize-test-utils'
import { RecipeLibrary } from './recipe-library'
import { PlannedMealsProvider } from '@/components/providers/planned-meals-provider'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { NO_STEPS_ON_PAGE } from '@/constants'
import { useModals } from '@/hooks/use-modals'
import { useLoadPlannedMeals } from '@/hooks/use-planned-meals'
import { useLoadRecipes } from '@/hooks/use-recipes'
import type { PlannedMeal, RecipeSummary } from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({
  redirect: jest.fn(),
  useRouter: jest.fn(),
}))
jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))

function recipe(id: number, title: string, tags: string[]): RecipeSummary {
  return {
    id,
    authorId: 1,
    title,
    tags,
    sourceUrl: '',
    sourceName: '',
    imageUrl: '',
    public: false,
    prepTime: 0,
    cookTime: 0,
    totalTime: 30,
    editAs: 'maker',
  }
}

// 13 tags: dinner on 3, five on 2, then seven on 1
const RECIPES = [
  recipe(1, 'Tomato Soup', ['soup', 'dinner', 'vegetarian']),
  recipe(2, 'Pancakes', ['breakfast', 'sweet']),
  recipe(3, 'Chicken Chili', ['dinner', 'chicken', 'spicy']),
  recipe(4, 'Gazpacho', ['soup', 'summer', 'vegetarian']),
  recipe(5, 'Chicken Caesar Salad', ['lunch', 'chicken', 'salad']),
  recipe(6, 'Fish Tacos', ['dinner', 'fish', 'mexican']),
  recipe(7, 'Banana Bread', ['baking', 'sweet', 'breakfast']),
]

const openModal = jest.fn()

const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

type Api = {
  recipes?: RecipeSummary[]
  /** The recipes when they're loaded again, as after labels change. */
  reloaded?: RecipeSummary[]
  planned?: PlannedMeal[]
  fail?: boolean
  drafts?: object[]
  /** A draft to open straight away, as from the extension's link. */
  draftId?: number
}

function Loaded({ draftId }: Readonly<{ draftId?: number }>) {
  useLoadRecipes(true)
  useLoadPlannedMeals(true)
  return <RecipeLibrary draftId={draftId} />
}

const DRAFT_RECIPE = { ...recipe(0, 'Fish Pie', ['dinner']), steps: [] }

async function renderLibrary({
  recipes = RECIPES,
  reloaded = recipes,
  planned = [],
  fail,
  drafts = [],
  draftId,
}: Api = {}) {
  let loads = 0
  globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
    if (url === '/api/user') {
      loads++
      if (fail) return json({ error: 'OOPS' }, 500)
      return json({ recipes: loads === 1 ? recipes : reloaded })
    }
    if (url === '/api/recipe/drafts') return json({ drafts })
    if (url.startsWith('/api/recipe/drafts/')) {
      return init?.method === 'DELETE'
        ? json({}, 204)
        : json({
            id: Number(url.split('/').at(-1)),
            recipe: DRAFT_RECIPE,
            warnings: [NO_STEPS_ON_PAGE],
            found: true,
          })
    }
    if (url.startsWith('/api/meal-plan/history?')) return json({ recipes: [] })
    if (url.startsWith('/api/meal-plan?')) return json({ meals: planned })
    return Promise.reject(new Error(`Unexpected fetch: ${url}`))
  }) as never
  render(
    <RecipesProvider>
      <PlannedMealsProvider>
        <Loaded draftId={draftId} />
      </PlannedMealsProvider>
    </RecipesProvider>,
  )
  await screen.findByRole('heading', { name: 'My recipes', level: 1 })
}

// The recipes shown, in order, by their titles
const shown = () =>
  screen
    .queryAllByRole('article')
    .map(item => within(item).getByRole('heading').textContent)

const tags = () => within(screen.getByRole('group', { name: 'Filter by tag' }))
const tag = (name: string) =>
  tags().getByRole('button', { name: new RegExp(String.raw`^${name} \d+$`) })
// A recipe's row, by its title
const row = (title: string) =>
  screen.getByRole('link', { name: title }).closest('article') as HTMLElement
const searchBox = () =>
  screen.getByRole('searchbox', { name: 'Search recipes' })

// Cards from the sm breakpoint up, as the screen says
function screenIsLarge(large: boolean) {
  jest.mocked(globalThis.matchMedia).mockImplementation(
    (query: string) =>
      ({
        matches: large,
        media: query,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      }) as never,
  )
}

const drafts = () =>
  within(screen.getByRole('region', { name: 'Drafts to finish' }))
const deletes = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([, init]) => init?.method === 'DELETE')
    .map(([url]) => url)

// What a recipe's More menu offers, once open
async function menuFor(title: string) {
  await userEvent.click(
    screen.getByRole('button', { name: `More for ${title}` }),
  )
  const items = within(screen.getByRole('dialog'))
    .getAllByRole('button')
    .map(item => item.textContent)
  await userEvent.keyboard('{Escape}')
  return items
}

// While selecting recipes: the button that starts it, the bar, and a
// recipe's checkbox, by its title
const selectButton = () => screen.getByRole('button', { name: 'Select' })
const bar = () =>
  within(screen.getByRole('region', { name: 'Selected recipes' }))
const box = (title: string) => screen.getByRole('checkbox', { name: title })
const startSelecting = () => userEvent.click(selectButton())

const editLabels = () =>
  userEvent.click(screen.getByRole('button', { name: 'Edit labels' }))

// Says what the labels dialog last opened did, as it does once they're
// changed
async function labelsChanged(change: object, counts: object) {
  const { onChanged } = openModal.mock.calls.at(-1)[1]
  await act(async () => onChanged(change, counts))
}

// How many times the library's been loaded
const loads = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([url]) => url === '/api/user').length

const replace = jest.fn()

beforeEach(() => {
  openModal.mockReset()
  replace.mockReset()
  jest.mocked(useRouter).mockReturnValue({ replace } as never)
  jest.mocked(useModals).mockReturnValue({ openModal, closeModal: jest.fn() })
  jest.mocked(useSession).mockReturnValue({
    data: { user: { id: 1 }, expires: '' },
    status: 'authenticated',
    update: jest.fn(),
  })
  screenIsLarge(false)
  // Saturday, October 10, 2026 at 9am
  jest.useFakeTimers({
    now: new Date(2026, 9, 10, 9),
    doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'setTimeout'],
  })
})

afterEach(() => {
  jest.useRealTimers()
})

describe('components/recipe/recipe-library', () => {
  it('shows a loader until the recipes are in, then every recipe', async () => {
    const loaded = renderLibrary()
    expect(screen.getByRole('status')).toBeInTheDocument()
    await loaded

    expect(shown()).toEqual(RECIPES.map(({ title }) => title))
    expect(screen.getByText('7 recipes')).toBeInTheDocument()
  })

  it('sends visitors who aren’t signed in home', () => {
    jest
      .mocked(useSession)
      .mockReturnValue({ status: 'unauthenticated' } as never)
    globalThis.fetch = jest.fn() as never
    render(<RecipeLibrary />)

    expect(redirect).toHaveBeenCalledWith('/')
  })

  it('has buttons for All and the 9 most used tags, with their counts', async () => {
    await renderLibrary()

    expect(
      tags()
        .getAllByRole('button')
        .map(button => button.textContent),
    ).toEqual([
      'All 7',
      'dinner 3',
      'breakfast 2',
      'chicken 2',
      'soup 2',
      'sweet 2',
      'vegetarian 2',
      'baking 1',
      'fish 1',
      'lunch 1',
    ])
    expect(tag('All')).toHaveAttribute('aria-pressed', 'true')
  })

  it('filters by a tag, and the tag again shows them all', async () => {
    await renderLibrary()

    await userEvent.click(tag('dinner'))

    expect(shown()).toEqual(['Tomato Soup', 'Chicken Chili', 'Fish Tacos'])
    expect(
      screen.getByText('3 of 7 recipes, tagged dinner'),
    ).toBeInTheDocument()
    expect(tag('dinner')).toHaveAttribute('aria-pressed', 'true')
    expect(tag('All')).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(tag('dinner'))
    expect(shown()).toHaveLength(7)
    expect(screen.getByText('7 recipes')).toBeInTheDocument()

    await userEvent.click(tag('soup'))
    await userEvent.click(tag('All'))
    expect(shown()).toHaveLength(7)
  })

  it('searches the titles and every tag, even ones without a button', async () => {
    await renderLibrary()

    await userEvent.type(searchBox(), 'Chicken')
    expect(shown()).toEqual(['Chicken Chili', 'Chicken Caesar Salad'])
    expect(screen.getByText('2 of 7 recipes')).toBeInTheDocument()

    await userEvent.clear(searchBox())
    await userEvent.type(searchBox(), 'mex')
    expect(shown()).toEqual(['Fish Tacos'])
  })

  it('searches within the chosen tag', async () => {
    await renderLibrary()

    await userEvent.click(tag('dinner'))
    await userEvent.type(searchBox(), 'chicken')

    expect(shown()).toEqual(['Chicken Chili'])
    expect(
      screen.getByText('1 of 7 recipes, tagged dinner'),
    ).toBeInTheDocument()
  })

  it('offers to show them all when nothing matches', async () => {
    await renderLibrary()
    await userEvent.click(tag('soup'))
    await userEvent.type(searchBox(), 'pizza')

    expect(shown()).toEqual([])
    expect(screen.getByText('No recipes match “pizza”')).toBeInTheDocument()
    expect(screen.getByText('0 of 7 recipes, tagged soup')).toBeInTheDocument()

    await userEvent.click(
      screen.getByRole('button', { name: 'Show all recipes' }),
    )

    expect(shown()).toHaveLength(7)
    expect(searchBox()).toHaveValue('')
    expect(searchBox()).toHaveFocus()
    expect(tag('All')).toHaveAttribute('aria-pressed', 'true')
  })

  it('clears the search with Escape', async () => {
    await renderLibrary()
    await userEvent.type(searchBox(), 'soup')
    expect(shown()).toHaveLength(2)

    await userEvent.keyboard('{Escape}')

    expect(searchBox()).toHaveValue('')
    expect(shown()).toHaveLength(7)
  })

  it('shows rows on phones, without the tags', async () => {
    await renderLibrary()
    // Rows leave out the tags
    expect(screen.queryAllByRole('list', { name: 'Tags' })).toHaveLength(0)
    expect(shown()).toHaveLength(7)
  })

  it('shows cards, with their tags, on larger screens', async () => {
    screenIsLarge(true)
    await renderLibrary()

    expect(screen.getAllByRole('list', { name: 'Tags' })).toHaveLength(7)
    expect(shown()).toHaveLength(7)
  })

  it('says which recipes are on the plan', async () => {
    await renderLibrary({
      planned: [
        { id: 1, recipeId: 3, date: '2026-10-10', slot: 'dinner' },
        { id: 2, recipeId: 2, date: '2026-10-11', slot: 'breakfast' },
      ],
    })

    expect(
      await within(row('Chicken Chili')).findByText('On your plan tonight'),
    ).toBeInTheDocument()
    expect(
      within(row('Pancakes')).getByText('On your plan tomorrow'),
    ).toBeInTheDocument()
    expect(
      within(row('Gazpacho')).queryByText(/On your plan/),
    ).not.toBeInTheDocument()
  })

  describe('in a household', () => {
    const HOUSEHOLDS = [
      RECIPES[0],
      {
        ...recipe(8, 'Lasagna', ['dinner']),
        authorId: 2,
        addedBy: 'Sam',
        editAs: 'member' as const,
      },
      // Theirs, as they saved it, whoever made it
      { ...RECIPES[1], addedBy: '' },
      // A public recipe someone outside the household made, which they saved
      {
        ...recipe(9, 'Shakshuka', ['breakfast']),
        authorId: 5,
        public: true,
        editAs: undefined,
      },
    ]

    it.each([
      ['rows, on phones', false],
      ['cards, on larger screens', true],
    ])('says whose another member’s recipe is, in %s', async (_, large) => {
      screenIsLarge(large)
      await renderLibrary({ recipes: HOUSEHOLDS })

      expect(shown()).toEqual([
        'Tomato Soup',
        'Lasagna',
        'Pancakes',
        'Shakshuka',
      ])
      expect(within(row('Lasagna')).getByText('Sam’s')).toBeVisible()
      expect(within(row('Tomato Soup')).queryByText(/’s$/)).toBeNull()
      expect(within(row('Pancakes')).queryByText(/’s$/)).toBeNull()
      expect(screen.getByText('4 recipes')).toBeInTheDocument()
    })

    it('lets anyone plan with and edit another member’s recipe, which only its maker deletes or shares', async () => {
      await renderLibrary({ recipes: HOUSEHOLDS })

      expect(await menuFor('Lasagna')).toEqual(['Add to plan', 'Edit'])
      expect(await menuFor('Tomato Soup')).toEqual([
        'Add to plan',
        'Share',
        'Edit',
        'Delete',
      ])
    })

    it('shares a copy of a public recipe the person saved, from its menu', async () => {
      await renderLibrary({ recipes: HOUSEHOLDS })

      expect(await menuFor('Shakshuka')).toEqual(['Add to plan', 'Share'])
      await userEvent.click(
        screen.getByRole('button', { name: 'More for Shakshuka' }),
      )
      await userEvent.click(screen.getByRole('button', { name: 'Share' }))

      expect(openModal).toHaveBeenCalledWith('ShareModal', {
        recipe: { id: 9, title: 'Shakshuka' },
      })
    })
  })

  describe('editing labels', () => {
    it('opens with every label in the library and how many recipes have it', async () => {
      await renderLibrary()

      await editLabels()

      expect(openModal).toHaveBeenCalledWith('EditLabelsModal', {
        labels: expect.arrayContaining([
          { tag: 'dinner', count: 3 },
          // Even those without a button to filter by
          { tag: 'mexican', count: 1 },
        ]),
        onChanged: expect.any(Function),
      })
      expect(openModal.mock.calls[0][1].labels).toHaveLength(13)
    })

    it('isn’t offered without a label to edit', async () => {
      await renderLibrary({ recipes: [recipe(1, 'Toast', [])] })

      expect(
        screen.queryByRole('button', { name: 'Edit labels' }),
      ).not.toBeInTheDocument()
    })

    it('says what changed, and shows the recipes again with All once the label filtered by is gone', async () => {
      await renderLibrary({
        reloaded: RECIPES.map(item => ({
          ...item,
          tags: item.tags.map(name => (name === 'soup' ? 'soups' : name)),
        })),
      })
      await userEvent.click(tag('soup'))
      await editLabels()

      await labelsChanged(
        { from: ['soup'], to: 'soups' },
        { changed: 2, kept: 0 },
      )

      expect(screen.getByRole('status')).toHaveTextContent('Changed 2 recipes.')
      expect(loads()).toBe(2)
      expect(await screen.findByText('7 recipes')).toBeInTheDocument()
      expect(tag('All')).toHaveAttribute('aria-pressed', 'true')
      expect(tag('soups')).toBeInTheDocument()
    })

    it('keeps filtering by a label that recipes saved from others still have', async () => {
      await renderLibrary({
        reloaded: RECIPES.map(item =>
          item.id === 1 ? { ...item, tags: ['soups'] } : item,
        ),
      })
      await userEvent.click(tag('soup'))
      await editLabels()

      await labelsChanged(
        { from: ['soup'], to: 'soups' },
        { changed: 1, kept: 1 },
      )

      expect(screen.getByRole('status')).toHaveTextContent('Changed 1 recipe.')
      await waitFor(() => expect(shown()).toEqual(['Gazpacho']))
      expect(
        screen.getByText('1 of 7 recipes, tagged soup'),
      ).toBeInTheDocument()
    })

    it('changes the labels on the recipes the person can edit itself when the library can’t load again', async () => {
      const saved = { ...recipe(8, 'Miso Soup', ['soup']), editAs: undefined }
      await renderLibrary({ recipes: [...RECIPES, saved] })
      await userEvent.click(tag('soup'))
      await editLabels()
      jest
        .mocked(globalThis.fetch)
        .mockImplementationOnce(() => json({ error: 'OOPS' }, 500) as never)

      await labelsChanged(
        { from: ['soup'], to: 'soups' },
        { changed: 2, kept: 1 },
      )

      expect(screen.getByRole('status')).toHaveTextContent('Changed 2 recipes.')
      expect(loads()).toBe(2)
      expect(
        await screen.findByRole('button', { name: 'soups 2' }),
      ).toBeVisible()
      // Saved from someone else, it keeps its label, which is still filtered by
      expect(shown()).toEqual(['Miso Soup'])
      expect(
        screen.getByText('1 of 8 recipes, tagged soup'),
      ).toBeInTheDocument()
    })

    it('says what changed again after another change like it', async () => {
      await renderLibrary()
      await editLabels()
      await labelsChanged(
        { from: ['soup'], to: 'soups' },
        { changed: 2, kept: 0 },
      )
      expect(screen.getByRole('status')).toHaveTextContent('Changed 2 recipes.')

      await editLabels()

      // Cleared as it opens, so the same words are heard once said again
      expect(screen.getByRole('status')).toBeEmptyDOMElement()
      await labelsChanged(
        { from: ['sweet'], to: 'dessert' },
        { changed: 2, kept: 0 },
      )
      expect(screen.getByRole('status')).toHaveTextContent('Changed 2 recipes.')
    })
  })

  describe('selecting recipes', () => {
    // Theirs, another member's, and a public one saved from outside the
    // household, which they can't edit
    const MIXED = [
      RECIPES[0],
      {
        ...recipe(8, 'Lasagna', ['dinner']),
        authorId: 2,
        addedBy: 'Sam',
        editAs: 'member' as const,
      },
      {
        ...recipe(9, 'Shakshuka', ['breakfast']),
        authorId: 5,
        public: true,
        editAs: undefined,
      },
    ]

    it('lets the person tick the recipes they can edit, and not those saved from others', async () => {
      const resize = watchResizes()
      await renderLibrary({ recipes: MIXED })

      await startSelecting()

      expect(selectButton()).toHaveAttribute('aria-pressed', 'true')
      expect(bar().getByText('None selected')).toHaveAttribute(
        'aria-live',
        'polite',
      )
      expect(bar().getByRole('button', { name: 'Add labels' })).toBeDisabled()
      // On phones, at the bottom just above the tab bar, over the button to
      // save from anywhere, with room left for it at the very end of the
      // page, after the footer
      const region = screen.getByRole('region', { name: 'Selected recipes' })
      expect(region).toHaveClass(
        'max-md:fixed',
        'max-md:bottom-[calc(3.9375rem+max(0.625rem,env(safe-area-inset-bottom)))]',
        'max-md:z-40',
      )
      // As tall as the bar, however many rows its buttons wrap to
      resize(region, 173)
      expect(document.body.lastElementChild).toHaveStyle({ height: '173px' })
      expect(document.body.lastElementChild).toHaveClass('md:hidden')
      expect(
        screen
          .getAllByRole('checkbox')
          .map(item => item.getAttribute('aria-label')),
      ).toEqual(['Tomato Soup', 'Lasagna'])
      expect(
        screen.getByText('Saved from others, so it can’t be selected'),
      ).toBeInTheDocument()
      // Their menus make way for the checkboxes
      expect(
        screen.queryByRole('button', { name: /^More for/ }),
      ).not.toBeInTheDocument()

      await userEvent.click(box('Lasagna'))

      expect(box('Lasagna')).toBeChecked()
      expect(bar().getByText('1 selected')).toBeInTheDocument()
      expect(bar().getByRole('button', { name: 'Add labels' })).toBeEnabled()
    })

    it('puts a checkbox on each card in place of its menu', async () => {
      screenIsLarge(true)
      await renderLibrary({ recipes: MIXED })

      await startSelecting()

      expect(screen.getAllByRole('checkbox')).toHaveLength(2)
      expect(box('Lasagna')).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /^More for/ }),
      ).not.toBeInTheDocument()
    })

    it('reaches only the checkboxes from the keyboard, so no recipe is opened by mistake', async () => {
      await renderLibrary({ recipes: MIXED })
      await startSelecting()
      act(() => bar().getByRole('button', { name: 'Select all shown' }).focus())

      await userEvent.tab()
      expect(box('Tomato Soup')).toHaveFocus()
      await userEvent.tab()
      expect(box('Lasagna')).toHaveFocus()
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
      expect(shown()).toEqual(['Tomato Soup', 'Lasagna', 'Shakshuka'])
    })

    it('selects every recipe shown, keeping those the search and filter leave out, until cleared', async () => {
      await renderLibrary()
      await startSelecting()
      expect(bar().getByRole('button', { name: 'Clear' })).toBeDisabled()

      await userEvent.click(tag('soup'))
      await userEvent.click(
        bar().getByRole('button', { name: 'Select all shown' }),
      )
      expect(bar().getByText('2 selected')).toBeInTheDocument()

      await userEvent.click(tag('soup'))
      await userEvent.type(searchBox(), 'chicken')
      expect(shown()).toEqual(['Chicken Chili', 'Chicken Caesar Salad'])
      expect(bar().getByText('2 selected, 2 not shown')).toBeInTheDocument()
      expect(box('Chicken Chili')).not.toBeChecked()

      await userEvent.click(
        bar().getByRole('button', { name: 'Select all shown' }),
      )
      expect(bar().getByText('4 selected, 2 not shown')).toBeInTheDocument()

      await userEvent.click(bar().getByRole('button', { name: 'Clear' }))
      expect(bar().getByText('None selected')).toBeInTheDocument()
      expect(box('Chicken Chili')).not.toBeChecked()
    })

    it('stops with Done, forgetting what was ticked', async () => {
      await renderLibrary()
      await startSelecting()
      await userEvent.click(box('Pancakes'))
      const room = document.body.lastElementChild

      await userEvent.click(bar().getByRole('button', { name: 'Done' }))

      expect(
        screen.queryByRole('region', { name: 'Selected recipes' }),
      ).not.toBeInTheDocument()
      // Its room at the end of the page goes with it
      expect(room).toHaveClass('md:hidden')
      expect(room).not.toBeInTheDocument()
      expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
      expect(selectButton()).toHaveFocus()
      expect(selectButton()).toHaveAttribute('aria-pressed', 'false')
      expect(
        screen.getByRole('button', { name: 'More for Pancakes' }),
      ).toBeInTheDocument()

      await startSelecting()
      expect(bar().getByText('None selected')).toBeInTheDocument()
    })

    it('isn’t offered without a recipe the person can edit', async () => {
      await renderLibrary({ recipes: [MIXED[2]] })

      expect(
        screen.queryByRole('button', { name: 'Select' }),
      ).not.toBeInTheDocument()
    })

    it('adds labels to the recipes ticked, says so, and keeps them ticked', async () => {
      await renderLibrary({
        reloaded: RECIPES.map(item =>
          item.id <= 2 ? { ...item, tags: [...item.tags, 'quick'] } : item,
        ),
      })
      await startSelecting()
      await userEvent.click(box('Tomato Soup'))
      await userEvent.click(box('Pancakes'))

      await userEvent.click(bar().getByRole('button', { name: 'Add labels' }))

      expect(openModal).toHaveBeenCalledWith('AddLabelsModal', {
        recipeIds: [1, 2],
        // Every label in the library, A to Z, to suggest
        labels: [
          'baking',
          'breakfast',
          'chicken',
          'dinner',
          'fish',
          'lunch',
          'mexican',
          'salad',
          'soup',
          'spicy',
          'summer',
          'sweet',
          'vegetarian',
        ],
        onAdded: expect.any(Function),
      })
      const { onAdded } = openModal.mock.calls.at(-1)[1]
      await act(async () =>
        onAdded(
          { recipeIds: [1, 2], add: ['quick'] },
          { changed: 2, unchanged: 0, full: 0, noRoom: 0, kept: 0 },
        ),
      )

      expect(screen.getByRole('status')).toHaveTextContent(
        'Added labels to 2 recipes.',
      )
      expect(loads()).toBe(2)
      expect(
        await screen.findByRole('button', { name: 'quick 2' }),
      ).toBeVisible()
      expect(bar().getByText('2 selected')).toBeInTheDocument()
      expect(box('Tomato Soup')).toBeChecked()
    })

    it('adds labels to no recipe deleted since it was selected', async () => {
      await renderLibrary({
        reloaded: RECIPES.filter(item => item.title !== 'Pancakes'),
      })
      await startSelecting()
      await userEvent.click(box('Tomato Soup'))
      await userEvent.click(box('Pancakes'))
      await userEvent.click(bar().getByRole('button', { name: 'Add labels' }))
      // The library loads again once they're added, without Pancakes
      const { onAdded } = openModal.mock.calls.at(-1)[1]
      await act(async () =>
        onAdded(
          { recipeIds: [1, 2], add: ['quick'] },
          { changed: 2, unchanged: 0, full: 0, noRoom: 0, kept: 0 },
        ),
      )
      expect(await bar().findByText('1 selected')).toBeInTheDocument()

      await userEvent.click(bar().getByRole('button', { name: 'Add labels' }))

      expect(openModal).toHaveBeenLastCalledWith(
        'AddLabelsModal',
        expect.objectContaining({ recipeIds: [1] }),
      )
    })

    it('adds the labels itself to the recipes it can edit when the library can’t load again', async () => {
      await renderLibrary({ recipes: MIXED })
      await startSelecting()
      await userEvent.click(box('Lasagna'))
      await userEvent.click(bar().getByRole('button', { name: 'Add labels' }))
      jest
        .mocked(globalThis.fetch)
        .mockImplementationOnce(() => json({ error: 'OOPS' }, 500) as never)

      const { onAdded } = openModal.mock.calls.at(-1)[1]
      await act(async () =>
        onAdded(
          // As though the saved one had been asked for too
          { recipeIds: [8, 9], add: ['quick'] },
          { changed: 1, unchanged: 0, full: 0, noRoom: 0, kept: 1 },
        ),
      )

      expect(
        await screen.findByRole('button', { name: 'quick 1' }),
      ).toBeVisible()
      await userEvent.click(tag('quick'))
      expect(shown()).toEqual(['Lasagna'])
    })
  })

  it('helps add a first recipe when there are none', async () => {
    await renderLibrary({ recipes: [] })

    expect(screen.getByText('No recipes yet')).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('group', { name: 'Filter by tag' }),
    ).not.toBeInTheDocument()

    await userEvent.click(
      screen.getByRole('button', { name: 'Add your first recipe' }),
    )
    expect(openModal).toHaveBeenCalledWith('RecipeModal', {})
  })

  it('says when the recipes couldn’t be loaded', async () => {
    await renderLibrary({ fail: true })

    expect(
      screen.getByText(/Your recipes couldn’t be loaded/),
    ).toBeInTheDocument()
    expect(screen.queryByText('No recipes yet')).not.toBeInTheDocument()
  })

  describe('drafts', () => {
    const DRAFTS = [
      {
        id: 12,
        title: 'Fish Pie',
        sourceUrl: 'https://www.pies.example.com/fish',
        sourceName: '',
        warnings: ['We couldn’t find the steps on this page.'],
        updatedAt: '2026-10-10T08:00:00.000Z',
      },
      {
        id: 13,
        title: '',
        sourceUrl: '',
        sourceName: 'Grandma',
        warnings: [],
        updatedAt: '2026-10-09T08:00:00.000Z',
      },
    ]

    it('lists the drafts to finish, with what’s missing', async () => {
      await renderLibrary({ drafts: DRAFTS })

      const items = await drafts().findAllByRole('listitem')
      expect(items.map(item => item.querySelector('p')?.textContent)).toEqual([
        'Fish Pie',
        'Untitled recipe',
      ])
      expect(
        drafts().getByText(
          'pies.example.com · We couldn’t find the steps on this page.',
        ),
      ).toBeInTheDocument()
      expect(drafts().getByText('Grandma')).toBeInTheDocument()
    })

    it('has nothing to show without drafts', async () => {
      await renderLibrary()

      expect(
        screen.queryByRole('region', { name: 'Drafts to finish' }),
      ).not.toBeInTheDocument()
    })

    it('opens a draft in the recipe form, and drops it once saved', async () => {
      await renderLibrary({ drafts: DRAFTS })

      await userEvent.click(
        await drafts().findByRole('button', { name: 'Finish Fish Pie' }),
      )

      expect(openModal).toHaveBeenCalledWith('RecipeModal', {
        imported: {
          id: 12,
          recipe: DRAFT_RECIPE,
          warnings: [{ part: 'steps', text: NO_STEPS_ON_PAGE }],
          found: true,
        },
        onSaved: expect.any(Function),
      })
      const [[, { onSaved }]] = openModal.mock.calls
      await act(async () => onSaved())

      expect(deletes()).toEqual(['/api/recipe/drafts/12'])
      expect(
        drafts().queryByRole('button', { name: 'Finish Fish Pie' }),
      ).not.toBeInTheDocument()
    })

    it('asks before discarding a draft', async () => {
      await renderLibrary({ drafts: DRAFTS })

      await userEvent.click(
        await drafts().findByRole('button', { name: 'Discard Fish Pie' }),
      )

      expect(openModal).toHaveBeenCalledWith(
        'ConfirmationModal',
        expect.objectContaining({
          title: 'Discard this draft?',
          message: '“Fish Pie” will be deleted for good.',
        }),
      )
      expect(deletes()).toEqual([])
      const [[, { onConfirm }]] = openModal.mock.calls
      await act(async () => onConfirm())
      expect(deletes()).toEqual(['/api/recipe/drafts/12'])
      expect(drafts().getAllByRole('listitem')).toHaveLength(1)
    })

    it('opens the draft the extension linked to, once', async () => {
      await renderLibrary({ drafts: DRAFTS, draftId: 13 })

      await waitFor(() =>
        expect(openModal).toHaveBeenCalledWith(
          'RecipeModal',
          expect.objectContaining({
            imported: expect.objectContaining({ id: 13 }),
          }),
        ),
      )
      // Going back or refreshing doesn't open it again
      await waitFor(() =>
        expect(replace).toHaveBeenCalledWith('/my-recipes', { scroll: false }),
      )
      expect(openModal).toHaveBeenCalledTimes(1)
    })
  })
})
