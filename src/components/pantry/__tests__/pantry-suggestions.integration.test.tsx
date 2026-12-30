import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { PantryPage } from '../pantry-page'
import { ModalProvider } from '@/components/modals/modal-provider'
import { PlannedMealsProvider } from '@/components/providers/planned-meals-provider'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { resetHouseholdState } from '@/hooks/household-state'
import { forgetPlanScope } from '@/hooks/plan-scope'
import { useLoadPlannedMeals } from '@/hooks/use-planned-meals'
import { useLoadRecipes } from '@/hooks/use-recipes'
import { householdState } from '@/utils/household-fixtures'
import type {
  PantryItem,
  PlannedMeal,
  RecipeNeeds,
  RecipeSummary,
} from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({ redirect: jest.fn() }))

// Monday, December 28, 2026 at noon
const NOW = new Date(2026, 11, 28, 12)
const TODAY = '2026-12-28'

const recipe = (id: number, title: string): RecipeSummary => ({
  id,
  authorId: 1,
  title,
  tags: [],
  sourceUrl: '',
  sourceName: '',
  imageUrl: '',
  public: false,
  prepTime: 0,
  cookTime: 0,
  totalTime: 30,
})

const RECIPES = [
  recipe(1, 'Spinach and Feta Omelette'),
  recipe(2, 'Lemon Garlic Chicken'),
  recipe(3, 'Saag Paneer'),
  recipe(4, 'Shakshuka'),
  recipe(5, 'Pilaf'),
]

// What each needs, by the pantry's names in lower case, as the API's keys
// are tested with it. The omelette has everything at home, using spinach
// and feta, soon to expire; the chicken misses two things and uses chicken
// thighs, soon to expire; the saag paneer uses spinach but misses four; the
// shakshuka misses two and uses feta, one of them a pepper, which adding
// "Pepper" wouldn't count, as the pantry reads it as black pepper; the pilaf
// lists no ingredients.
const needs = (...names: string[]) =>
  names.map(name => ({ match: name.toLowerCase(), name, canAdd: true }))
const NEEDS: RecipeNeeds = {
  recipes: [
    { recipeId: 5, listed: false, needs: [] },
    {
      recipeId: 4,
      listed: true,
      needs: [
        ...needs('Eggs', 'Feta', 'Ground cumin'),
        { match: 'bell pepper', name: '1 pepper', canAdd: false },
      ],
    },
    {
      recipeId: 3,
      listed: true,
      needs: needs('Spinach', 'Garlic', 'Ghee', 'Paneer', 'Cream', 'Ginger'),
    },
    {
      recipeId: 2,
      listed: true,
      needs: needs(
        'Chicken thighs',
        'Garlic',
        'Rice',
        'Lemon juice',
        'Dried oregano',
      ),
    },
    {
      recipeId: 1,
      listed: true,
      needs: needs('Eggs', 'Spinach', 'Feta', 'Butter', 'Salt'),
    },
  ],
  partial: false,
}

// A recipe the person's own AI wrote in the format, using what's at home
const FETA_RICE = `Copy this whole message into Feast Planner.

Feast Planner recipe v1
Title: Feta Rice
Servings: 2

Ingredients:
- 1 cup rice
- 1/2 cup feta, crumbled

Steps:
1. Cook the rice.
2. Stir in the feta.

End of recipe`

// Pilaf tonight, so the next dinner with nothing planned is tomorrow's
const PILAF_TONIGHT: PlannedMeal = {
  id: 1,
  recipeId: 5,
  date: TODAY,
  slot: 'dinner',
}

const stored = (
  id: number,
  name: string,
  more: Partial<PantryItem> = {},
): PantryItem => ({
  id,
  name,
  key: name.toLowerCase(),
  match: name.toLowerCase(),
  seenOn: '2026-12-01',
  ...more,
})

// The pantry as the API keeps it
let items: PantryItem[]
let nextId: number
// What the API answers an add with instead, as when it fails
let refused: number | undefined
// What the API waits for before it answers an add, as on a slow connection
let held: Promise<void> | undefined

const json = (data: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(data),
  })

const body = (init?: RequestInit) => JSON.parse(String(init?.body ?? '{}'))

// An add, as the API makes it: what's new goes in, from A to Z
function add(names: string[]) {
  const added: string[] = []
  for (const written of names) {
    const name = written[0].toUpperCase() + written.slice(1)
    added.push(name)
    nextId += 1
    items = [...items, stored(nextId, name, { seenOn: TODAY })]
  }
  items = items.toSorted((a, b) => a.name.localeCompare(b.name))
  return json({ items, scope: 'me', added, already: [] }, 201)
}

function answer(url: string, init?: RequestInit) {
  if (url === '/api/household') return json(householdState())
  if (url === '/api/user') return json({ recipes: RECIPES })
  if (url === '/api/pantry/recipe-needs') return json(NEEDS)
  if (url.startsWith('/api/meal-plan/history?')) return json({ recipes: [] })
  if (url.startsWith('/api/meal-plan?')) {
    return json({ meals: [PILAF_TONIGHT], scope: 'me' })
  }
  if (url === '/api/meal-plan') {
    const { meals } = body(init)
    return json(
      { meals: meals.map((meal: object) => ({ id: 100, ...meal })) },
      201,
    )
  }
  if (init?.method === 'POST') {
    const added = () => (refused ? json({}, refused) : add(body(init).names))
    return held ? held.then(added) : added()
  }
  if (init?.method === 'DELETE') {
    const id = Number(url.split('/').at(-1))
    items = items.filter(item => item.id !== id)
    return json({}, 204)
  }
  return json({ items, scope: 'me' })
}

// The page as the app shows it, with the recipes and the plan loaded
function App() {
  useLoadRecipes(true)
  useLoadPlannedMeals(true)
  return <PantryPage />
}

function renderPage() {
  render(
    <RecipesProvider>
      <PlannedMealsProvider>
        <ModalProvider>
          <App />
        </ModalProvider>
      </PlannedMealsProvider>
    </RecipesProvider>,
  )
}

const make = () => screen.getByRole('region', { name: 'What you can make' })
const soon = () => screen.getByRole('region', { name: 'Use soon' })

// What you can make's groups, and Use soon's things, as headed, without
// the offer of new ideas under the groups
const headings = (region: HTMLElement) =>
  within(region)
    .getAllByRole('heading', { level: 3 })
    .map(heading => heading.textContent)
    .filter(heading => heading !== 'Want new ideas?')

// A recipe's card in What you can make
const card = (title: string) =>
  within(make()).getByRole('link', { name: title }).closest('li') as HTMLElement

// The pantry adds sent, with what each carried
const adds = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(
      ([url, init]) => url === '/api/pantry/items' && init?.method === 'POST',
    )
    .map(([, init]) => body(init).names)

// Holds the adds until what's given back lets them through
function holdAdds() {
  const { promise, resolve } = Promise.withResolvers<void>()
  held = promise
  return resolve
}

// A recipe's Have it buttons in What you can make, by what each adds
const haveIts = (title: string) =>
  within(card(title))
    .queryAllByRole('button', { name: /^Have it/ })
    .map(button => button.getAttribute('aria-label'))

const needsLoads = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([url]) => url === '/api/pantry/recipe-needs').length

// What's pinned in sight at the bottom of the screen
const pinned = () =>
  screen.getByText(
    (_, element) =>
      element?.classList.contains('sticky') === true &&
      element.textContent !== '',
  )

// A browser's speech recognition, which only listens here: what's said
// into it is tested with dictation itself
class FakeRecognition extends EventTarget {
  start = jest.fn()
  stop = jest.fn(() => this.dispatchEvent(new Event('end')))
  abort = jest.fn()
}

// Waits for What you can make to have counted what's there
const opened = () =>
  waitFor(() => within(make()).getByRole('link', { name: 'Shakshuka' }))

beforeEach(() => {
  resetHouseholdState()
  forgetPlanScope()
  localStorage.clear()
  jest.mocked(useSession).mockReturnValue({ status: 'authenticated' } as never)
  items = [
    stored(1, 'Butter', { always: true }),
    stored(2, 'Chicken thighs', { expiresOn: '2026-12-30' }),
    stored(3, 'Eggs'),
    stored(4, 'Feta', { expiresOn: '2026-12-31' }),
    stored(5, 'Garlic', { always: true }),
    stored(6, 'Rice'),
    stored(7, 'Salt', { always: true }),
    stored(8, 'Spinach', { expiresOn: '2026-12-29' }),
  ]
  nextId = 100
  refused = undefined
  held = undefined
  globalThis.fetch = jest.fn(answer) as never
  // Only the clock is fake, so promises, timers and user events run as usual
  jest.useFakeTimers({
    now: NOW,
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  })
})

afterEach(() => {
  jest.useRealTimers()
})

describe('what the pantry page suggests', () => {
  it('recounts at once when something’s used up, What you can make and Use soon alike', async () => {
    const user = userEvent.setup()
    renderPage()
    await opened()

    expect(headings(make())).toEqual([
      'Everything at home (1)',
      'Missing 1 to 3 things (2)',
    ])
    expect(card('Spinach and Feta Omelette')).toHaveTextContent(
      /All 5 at home.*Spinach · Expires tomorrow.*Feta · Expires on Thursday/,
    )
    expect(headings(soon())).toEqual([
      'Spinach · Expires tomorrow',
      'Chicken thighs · Expires on Wednesday',
      'Feta · Expires on Thursday',
    ])
    expect(soon()).toHaveTextContent(
      '1 more recipe uses spinach but needs more than 3 things.',
    )

    await user.click(screen.getByRole('button', { name: 'Used up: Spinach' }))

    expect(headings(make())).toEqual(['Missing 1 to 3 things (3)'])
    expect(card('Spinach and Feta Omelette')).toHaveTextContent(
      /4 of 5 at home.*Feta · Expires on Thursday.*Missing.*Spinach/,
    )
    expect(headings(soon())).toEqual([
      'Chicken thighs · Expires on Wednesday',
      'Feta · Expires on Thursday',
    ])
    // Counted from the pantry the page holds, with nothing more to load
    expect(needsLoads()).toBe(1)
  })

  it('asks for what recipes need once, as the last thing that isn’t always here goes and comes back', async () => {
    items = items.filter(item => item.always || item.name === 'Spinach')
    const user = userEvent.setup()
    renderPage()
    const omelette = () =>
      within(make()).queryByRole('link', { name: 'Spinach and Feta Omelette' })
    await waitFor(() => expect(omelette()).toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'Used up: Spinach' }))
    expect(make()).toHaveTextContent(
      'Add what you have at home, and the recipes you can make show up here.',
    )
    await user.click(screen.getByRole('button', { name: 'Undo' }))

    await waitFor(() => expect(omelette()).toBeInTheDocument())
    expect(needsLoads()).toBe(1)
  })

  it('loads the library again on Try again after it failed, checking meanwhile, and says to save some recipes when it has none', async () => {
    const library = Promise.withResolvers<void>()
    let libraryLoads = 0
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      if (url !== '/api/user') return answer(url, init)
      libraryLoads += 1
      return libraryLoads === 1
        ? json({}, 500)
        : library.promise.then(() => json({ recipes: [] }))
    }) as never
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Try again' }))

    expect(make()).toHaveTextContent('Checking your pantry')
    library.resolve()
    expect(
      await within(make()).findByRole('button', { name: 'Add a recipe' }),
    ).toBeInTheDocument()
    expect(make()).toHaveTextContent(
      'Save some recipes, and the ones you can make with your pantry show up here.',
    )
    expect(libraryLoads).toBe(2)
  })

  it('adds what Have it’s on, spinning while the others wait, recounts once it’s saved, says so in sight, and moves focus to the next Have it, then the title', async () => {
    const user = userEvent.setup()
    renderPage()
    await opened()
    expect(card('Lemon Garlic Chicken')).toHaveTextContent(
      /3 of 5 at home.*Missing.*Dried oregano.*Lemon juice/,
    )
    const lemon = within(make()).getByRole('button', {
      name: 'Have it: Lemon juice',
    })
    const release = holdAdds()

    await user.click(lemon)

    // Busy, it keeps focus, which a browser takes from a disabled button,
    // and ignores another press, while the others wait
    expect(lemon).toHaveAttribute('aria-disabled', 'true')
    expect(lemon).toBeEnabled()
    expect(lemon).toHaveFocus()
    expect(
      within(make()).getByRole('button', { name: 'Have it: Dried oregano' }),
    ).toBeDisabled()
    await user.click(lemon)
    release()

    await waitFor(() =>
      expect(
        within(make()).getByRole('button', { name: 'Have it: Dried oregano' }),
      ).toHaveFocus(),
    )
    expect(adds()).toEqual([['Lemon juice']])
    expect(card('Lemon Garlic Chicken')).toHaveTextContent('4 of 5 at home')
    expect(pinned()).toHaveTextContent('Added lemon juice to your pantry.')

    await user.click(
      within(make()).getByRole('button', { name: 'Have it: Dried oregano' }),
    )

    // Everything's at home now, so it's in that group, with nothing to add
    await waitFor(() =>
      expect(headings(make())).toEqual([
        'Everything at home (2)',
        'Missing 1 to 3 things (1)',
      ]),
    )
    expect(
      within(make()).getByRole('link', { name: 'Lemon Garlic Chicken' }),
    ).toHaveFocus()
    expect(card('Lemon Garlic Chicken')).toHaveTextContent('All 5 at home')
    expect(pinned()).toHaveTextContent('Added dried oregano to your pantry.')

    // Adding "Pepper" wouldn't count the pepper, so it has no Have it, and
    // once the rest is added, focus goes to the title, with it still missing
    expect(haveIts('Shakshuka')).toEqual(['Have it: Ground cumin'])
    await user.click(
      within(make()).getByRole('button', { name: 'Have it: Ground cumin' }),
    )

    await waitFor(() =>
      expect(
        within(make()).getByRole('link', { name: 'Shakshuka' }),
      ).toHaveFocus(),
    )
    expect(card('Shakshuka')).toHaveTextContent(
      /3 of 4 at home.*Missing.*1 pepper/,
    )
    expect(haveIts('Shakshuka')).toEqual([])
  })

  it('leaves focus where the person went while Have it was adding', async () => {
    const user = userEvent.setup()
    renderPage()
    await opened()
    const release = holdAdds()
    await user.click(
      within(make()).getByRole('button', { name: 'Have it: Lemon juice' }),
    )
    const field = screen.getByRole('textbox', { name: 'Add what you have' })
    await user.type(field, 'mi')

    release()
    // Once it's added, the other Have it buttons stop waiting
    await waitFor(() =>
      expect(
        within(make()).getByRole('button', { name: 'Have it: Dried oregano' }),
      ).toBeEnabled(),
    )
    await user.keyboard('lk')

    expect(field).toHaveFocus()
    expect(field).toHaveValue('milk')
    expect(adds()).toEqual([['Lemon juice']])
  })

  it('says in sight why Have it couldn’t add, with focus back on it', async () => {
    refused = 500
    const user = userEvent.setup()
    renderPage()
    await opened()
    const haveIt = within(make()).getByRole('button', {
      name: 'Have it: Lemon juice',
    })
    const release = holdAdds()
    await user.click(haveIt)
    // As a browser can leave it after a tap, as Safari does
    haveIt.blur()

    release()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That couldn’t be saved. Try again.',
    )
    expect(screen.getByRole('alert').closest('.sticky')).toBeInTheDocument()
    await waitFor(() => expect(haveIt).toHaveFocus())
    expect(card('Lemon Garlic Chicken')).toHaveTextContent('3 of 5 at home')
  })

  it('plans a recipe from Use soon, keeping it there, saying to update the list, and gives focus back to its Plan it', async () => {
    const user = userEvent.setup()
    renderPage()
    await opened()

    await user.click(
      within(soon()).getByRole('button', {
        name: 'Plan it: Lemon Garlic Chicken',
      }),
    )
    const dialog = await screen.findByRole('dialog', { name: 'Add to plan' })
    await user.click(
      within(dialog).getByRole('button', { name: 'Add to plan' }),
    )

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(pinned()).toHaveTextContent(
      'Added to dinner tomorrow. Update your shopping list to add what it needs.',
    )
    expect(
      within(pinned()).getByRole('link', { name: 'Shopping list' }),
    ).toHaveAttribute('href', '/shopping-list')
    expect(
      within(soon()).getByRole('button', {
        name: 'Plan it: Lemon Garlic Chicken',
      }),
    ).toHaveFocus()
    const planned = jest
      .mocked(globalThis.fetch)
      .mock.calls.find(([url]) => url === '/api/meal-plan')
    expect(body(planned?.[1])).toMatchObject({
      meals: [{ recipeId: 2, date: '2026-12-29', slot: 'dinner' }],
    })
  })

  it('shows two tabs on a phone, and a link to What you can make opens its tab, once the pantry shows, with focus on its heading', async () => {
    globalThis.location.hash = '#what-you-can-make'
    try {
      renderPage()

      const tabs = await screen.findByRole('tablist', { name: 'Show' })
      expect(
        within(tabs)
          .getAllByRole('tab')
          .map(tab => tab.textContent),
      ).toEqual(['Pantry', 'What you can make'])
      await waitFor(() =>
        expect(
          within(tabs).getByRole('tab', { name: 'What you can make' }),
        ).toHaveAttribute('aria-selected', 'true'),
      )
      expect(
        screen.getByRole('heading', { level: 2, name: 'What you can make' }),
      ).toHaveFocus()
      expect(
        screen.getByRole('tabpanel', { name: 'What you can make' }),
      ).toContainElement(make())
    } finally {
      globalThis.location.hash = ''
    }
  })

  it('offers new ideas under the recipes, opening Add a recipe at the AI assistant’s way, and counts a recipe pasted there once it’s saved', async () => {
    // Once it's saved, what the API says recipes need has it too
    let saved = false
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      if (url === '/api/recipe') {
        saved = true
        return json({ ...body(init), id: 9, authorId: 1 }, 201)
      }
      if (url === '/api/pantry/recipe-needs' && saved) {
        return json({
          ...NEEDS,
          recipes: [
            { recipeId: 9, listed: true, needs: needs('Rice', 'Feta') },
            ...NEEDS.recipes,
          ],
        })
      }
      return answer(url, init)
    }) as never
    const user = userEvent.setup()
    renderPage()
    await opened()
    const ideas = within(make()).getByRole('region', {
      name: 'Want new ideas?',
    })
    // Under the recipes, after the notes on what isn't counted
    expect(
      within(make())
        .getByText('Things for serving and water aren’t counted.')
        .compareDocumentPosition(ideas),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING)

    await user.click(
      within(ideas).getByRole('button', { name: 'Paste a recipe' }),
    )

    const dialog = await screen.findByRole('dialog', { name: 'Add a recipe' })
    expect(
      within(dialog).getByRole('heading', { name: 'Your AI assistant' }),
    ).toHaveFocus()
    await user.click(
      within(dialog).getByRole('textbox', {
        name: 'Paste your assistant’s answer',
      }),
    )
    await user.paste(FETA_RICE)
    await user.click(
      within(screen.getByRole('dialog', { name: 'Review recipe' })).getByRole(
        'button',
        { name: 'Save recipe' },
      ),
    )

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(
      await within(make()).findByRole('link', { name: 'Feta Rice' }),
    ).toBeInTheDocument()
    expect(card('Feta Rice')).toHaveTextContent('All 2 at home')
    expect(needsLoads()).toBe(2)
  })

  it('counts a swap the recipe offers as at home, saying what it uses, after a recipe made as written that’s otherwise the same', async () => {
    // Both chilis need two things, with ground turkey and onions at home:
    // the beef chili's beef line offers ground turkey instead
    items = [stored(1, 'Ground turkey'), stored(2, 'Onions')]
    const chilis = [recipe(6, 'Beef Chili'), recipe(7, 'Turkey Chili')]
    const beef = {
      match: 'ground beef',
      name: 'Ground beef',
      canAdd: true,
      swaps: ['ground turkey'],
    }
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      if (url === '/api/user') return json({ recipes: [...RECIPES, ...chilis] })
      if (url === '/api/pantry/recipe-needs') {
        return json({
          recipes: [
            {
              recipeId: 7,
              listed: true,
              needs: needs('Ground turkey', 'Onions'),
            },
            { recipeId: 6, listed: true, needs: [beef, ...needs('Onions')] },
          ],
          partial: false,
        })
      }
      return answer(url, init)
    }) as never
    renderPage()

    await waitFor(() =>
      within(make()).getByRole('link', { name: 'Beef Chili' }),
    )
    expect(headings(make())).toEqual(['Everything at home (2)'])
    expect(
      within(make())
        .getAllByRole('link', { name: /Chili$/ })
        .map(link => link.textContent),
    ).toEqual(['Turkey Chili', 'Beef Chili'])
    expect(card('Beef Chili')).toHaveTextContent(
      /All 2 at home.*Using ground turkey for ground beef/,
    )
    expect(card('Turkey Chili')).not.toHaveTextContent('Using')
  })

  it('keeps what’s pinned in sight as dictation starts', async () => {
    const speech = globalThis as { SpeechRecognition?: unknown }
    speech.SpeechRecognition = FakeRecognition
    try {
      const user = userEvent.setup()
      renderPage()
      await opened()
      await user.click(
        within(make()).getByRole('button', { name: 'Have it: Lemon juice' }),
      )
      await screen.findByText('Added lemon juice to your pantry.')

      await user.click(screen.getByRole('button', { name: 'Dictate' }))

      expect(
        screen.getByText(/^Listening… pause or say “next” between things/),
      ).toBeVisible()
      expect(pinned()).toHaveTextContent('Added lemon juice to your pantry.')
    } finally {
      delete speech.SpeechRecognition
    }
  })
})
