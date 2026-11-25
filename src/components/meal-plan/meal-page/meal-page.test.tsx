import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToString } from 'react-dom/server'
import { MealPage } from './meal-page'
import { ModalProvider } from '@/components/modals/modal-provider'
import { PlannedMealsProvider } from '@/components/providers/planned-meals-provider'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import type { MealPageProps } from './types'
import type { MealPageDish, RecipeDetail } from '@/schemas/types'

const refresh = jest.fn()
jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh, push: jest.fn() }),
}))
jest.mock('next-auth/react', () => ({
  useSession: () => ({ data: { user: { id: 1 } } }),
}))

const TONIGHT = { date: '2026-11-25', slot: 'dinner' } as const

const recipe = (id: number, title: string, imageUrl = ''): RecipeDetail => ({
  id,
  authorId: 1,
  title,
  description: '',
  sourceUrl: '',
  sourceName: '',
  imageUrl,
  prepTime: 10,
  cookTime: 20,
  totalTime: 30,
  servings: 4,
  calories: 0,
  tags: [],
  ingredients: [{ quantity: '1 cup', name: `${title} ingredient` }],
  steps: [{ text: `Make the ${title}.` }],
  public: false,
  editAs: 'maker',
})

const dish = (
  id: number,
  title: string,
  more: Partial<MealPageDish> = {},
): MealPageDish => ({
  id,
  recipeId: id + 100,
  ...TONIGHT,
  title,
  recipe: recipe(id + 100, title),
  ...more,
})

// Tonight's dinner, as the server lists it: the cornbread, planned first,
// so the main dish, then the chili and the slaw
const DINNER = [
  dish(11, 'Skillet Cornbread'),
  dish(12, 'Weeknight Chili', {
    recipe: recipe(112, 'Weeknight Chili', 'https://example.com/chili.jpg'),
  }),
  dish(13, 'Lemony Slaw'),
]

const page = (props: Partial<MealPageProps> = {}) => (
  <ModalProvider>
    <RecipesProvider>
      <PlannedMealsProvider>
        <MealPage
          time={TONIGHT}
          meal={{ scope: 'household', justYou: false, dishes: DINNER }}
          from='week'
          {...props}
        />
      </PlannedMealsProvider>
    </RecipesProvider>
  </ModalProvider>
)

// As the server renders it for its address, which names the dish asked for
const renderPage = (props: Partial<MealPageProps> = {}) => {
  if (props.dishId !== undefined) {
    globalThis.history.replaceState(
      {},
      '',
      `/meals/2026-11-25/dinner?dish=${props.dishId}&from=week`,
    )
  }
  return render(page(props))
}

// The meal's dishes' tabs, apart from each recipe's own, for its parts
const dishTabs = () => screen.getByRole('tablist', { name: /^Dishes for/ })
const tabs = () => within(dishTabs()).getAllByRole('tab')
const tab = (name: string | RegExp) =>
  within(dishTabs()).getByRole('tab', { name })
const panel = (name: string | RegExp) => screen.getByRole('tabpanel', { name })
// The dish shown's title, over its recipe's parts
const shown = () => screen.getAllByRole('heading', { level: 2 })[0]

// The PATCH requests sent, with their bodies
const patches = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([, init]) => init?.method === 'PATCH')
    .map(([url, init]) => [url, JSON.parse(String(init?.body))])

// Answers the PATCH waiting longest, or fails it for want of a connection
let answer: (status: number | 'offline') => Promise<void>

beforeEach(() => {
  jest.useFakeTimers({
    now: new Date(2026, 10, 25, 12),
    doNotFake: [
      'nextTick',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  })
  globalThis.history.replaceState({}, '', '/meals/2026-11-25/dinner?from=week')
  // Each PATCH waits to be answered
  const waiting: ((status: number | 'offline') => void)[] = []
  globalThis.fetch = jest.fn(
    (_url: string, init?: RequestInit) =>
      new Promise((resolve, reject) => {
        if (init?.method !== 'PATCH') {
          resolve({ ok: true, status: 200, json: async () => ({}) })
          return
        }
        waiting.push(status =>
          status === 'offline'
            ? reject(new TypeError('Failed to fetch'))
            : resolve({
                ok: status < 400,
                status,
                json: async () => ({ meal: { id: 13, main: true } }),
              }),
        )
      }),
  ) as never
  answer = status => act(async () => waiting.shift()?.(status))
  globalThis.scrollBy = jest.fn()
})

afterEach(() => {
  jest.useRealTimers()
  document.head.innerHTML = ''
})

describe('MealPage', () => {
  it('lists the meal’s dishes as tabs, main first and starred, showing the main dish', () => {
    renderPage({ meal: { scope: 'me', justYou: true, dishes: DINNER } })

    expect(
      screen.getByRole('heading', { level: 1, name: 'Dinner tonight' }),
    ).toBeVisible()
    expect(screen.getByText('Wed, Nov 25 · 3 dishes · Just you')).toBeVisible()
    expect(
      screen.getByRole('tablist', { name: 'Dishes for dinner tonight' }),
    ).toBeVisible()
    expect(tabs().map(each => each.textContent)).toEqual([
      'Main dish: Skillet Cornbread',
      'Weeknight Chili',
      'Lemony Slaw',
    ])
    expect(tab(/Cornbread/)).toHaveAttribute('aria-selected', 'true')
    expect(panel('Main dish: Skillet Cornbread')).toBeVisible()
    // Only the dish shown is on the page, under the meal's heading
    expect(shown()).toHaveTextContent('Skillet Cornbread')
    expect(screen.getByText('Main dish')).toBeVisible()
    expect(screen.queryByText('Weeknight Chili ingredient')).toBeNull()
    expect(screen.getByRole('link', { name: 'Week' })).toHaveAttribute(
      'href',
      '/week',
    )
  })

  it('puts the dish’s parts and their sections under its title, a level down', () => {
    const cornbread = recipe(111, 'Skillet Cornbread')
    cornbread.ingredients = [
      { quantity: '1 cup', name: 'Cornmeal', section: 'For the batter' },
    ]
    renderPage({
      meal: {
        scope: 'household',
        justYou: false,
        dishes: [{ ...DINNER[0], recipe: cornbread }, DINNER[1]],
      },
    })

    // Its printout, apart from them, has its own, as the page it prints in
    // place of
    const levels = screen
      .getAllByRole('heading', { hidden: true })
      .map(heading => `${heading.tagName} ${heading.textContent}`)
    expect(levels).toEqual(
      expect.arrayContaining([
        'H2 Skillet Cornbread',
        'H3 Ingredients',
        'H4 For the batter',
        'H3 Steps',
      ]),
    )
  })

  it('names the meal by its kind on the server, which can’t say when today is where the person is', () => {
    const html = renderToString(page())

    expect(html).toMatch(/<h1[^>]*>Dinner<\/h1>/)
    expect(html).toContain('aria-label="Dishes for dinner"')
  })

  it('opens on the dish asked for, or the main dish when it’s none of the meal’s', () => {
    const { unmount } = renderPage({ dishId: 13 })
    expect(shown()).toHaveTextContent('Lemony Slaw')
    unmount()

    renderPage({ dishId: 99 })
    expect(shown()).toHaveTextContent('Skillet Cornbread')
  })

  it('shows a dish chosen from the page, saying so in the address without a new history entry', async () => {
    renderPage()
    const entries = globalThis.history.length

    await userEvent.click(tab('Lemony Slaw'))

    expect(tab('Lemony Slaw')).toHaveAttribute('aria-selected', 'true')
    expect(shown()).toHaveTextContent('Lemony Slaw')
    expect(globalThis.location.search).toBe('?from=week&dish=13')
    expect(globalThis.history.length).toBe(entries)
    // Shown from what's on the page
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('moves between the tabs with the arrow keys, Home and End', async () => {
    renderPage()
    tab(/Cornbread/).focus()

    await userEvent.keyboard('{ArrowRight}')
    expect(tab('Weeknight Chili')).toHaveFocus()
    expect(shown()).toHaveTextContent('Weeknight Chili')

    await userEvent.keyboard('{End}')
    expect(tab('Lemony Slaw')).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    expect(tab(/Cornbread/)).toHaveFocus()
    expect(tabs().map(each => each.tabIndex)).toEqual([0, -1, -1])
  })

  it('shows a dish chosen from its top, just under the tabs, once scrolled past them', async () => {
    renderPage()
    const shownIn = panel(/Cornbread/)
    const pinned = dishTabs().parentElement as HTMLElement
    pinned.getBoundingClientRect = () => ({ bottom: 120 }) as DOMRect

    // Its top is under the tabs, so it stays where it is
    shownIn.getBoundingClientRect = () => ({ top: 140 }) as DOMRect
    await userEvent.click(tab('Weeknight Chili'))
    expect(globalThis.scrollBy).not.toHaveBeenCalled()

    // Scrolled past them, it comes back to just under them
    shownIn.getBoundingClientRect = () => ({ top: -900 }) as DOMRect
    await userEvent.click(tab('Lemony Slaw'))
    expect(globalThis.scrollBy).toHaveBeenCalledWith({ top: -1020 })
  })

  it('goes on to the next dish at the end of each, and back to the first after the last', async () => {
    renderPage({ dishId: 12 })

    await userEvent.click(
      screen.getByRole('button', { name: 'Next dish: Lemony Slaw' }),
    )
    expect(tab('Lemony Slaw')).toHaveFocus()
    expect(shown()).toHaveTextContent('Lemony Slaw')

    await userEvent.click(
      screen.getByRole('button', {
        name: 'Back to the first dish: Skillet Cornbread',
      }),
    )
    expect(tab(/Cornbread/)).toHaveFocus()
  })

  it('makes the dish shown the main dish at once, saving it to the page’s plan, then loads the page again', async () => {
    renderPage({
      meal: { scope: 'me', justYou: true, dishes: DINNER },
      dishId: 13,
    })

    await userEvent.click(
      screen.getByRole('button', { name: 'Make main dish' }),
    )

    // First at once, still shown, with focus on its tab
    expect(tabs().map(each => each.textContent)).toEqual([
      'Main dish: Lemony Slaw',
      'Skillet Cornbread',
      'Weeknight Chili',
    ])
    expect(tab(/Slaw/)).toHaveFocus()
    expect(tab(/Slaw/)).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('Main dish')).toBeVisible()
    expect(patches()).toEqual([
      ['/api/meal-plan/13', { main: true, scope: 'me' }],
    ])
    expect(refresh).not.toHaveBeenCalled()
    // Another can't be made main till it's saved
    await userEvent.click(tab(/Cornbread/))
    expect(
      screen.getByRole('button', { name: 'Make main dish' }),
    ).toBeDisabled()

    await answer(200)

    expect(screen.getByRole('status')).toHaveTextContent(
      'Lemony Slaw is now the main dish.',
    )
    expect(refresh).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Make main dish' })).toBeEnabled()
  })

  it('puts the main dish back, saying why, when the dish shown can’t be made main, as offline', async () => {
    renderPage({ dishId: 13 })
    await userEvent.click(
      screen.getByRole('button', { name: 'Make main dish' }),
    )

    const offline = jest.spyOn(navigator, 'onLine', 'get')
    offline.mockReturnValue(false)
    await answer('offline')
    offline.mockRestore()

    expect(screen.getByRole('alert')).toHaveTextContent(
      'You’re offline. Try again once you’re connected.',
    )
    expect(tabs()[0]).toHaveTextContent('Main dish: Skillet Cornbread')
    expect(screen.getByRole('button', { name: 'Make main dish' })).toBeVisible()
    expect(refresh).not.toHaveBeenCalled()
  })

  it('shows the dishes the server gives once it loads the page again', () => {
    const { rerender } = renderPage()

    // As another member added one meanwhile
    const added = dish(14, 'Garlic Bread')
    rerender(
      page({
        meal: {
          scope: 'household',
          justYou: false,
          dishes: [...DINNER, added],
        },
      }),
    )

    expect(tabs().at(-1)).toHaveTextContent('Garlic Bread')
  })

  it('offers no Make main dish for a dish cooked already', () => {
    renderPage({
      dishId: 13,
      meal: {
        scope: 'household',
        justYou: false,
        dishes: [
          DINNER[0],
          DINNER[1],
          { ...DINNER[2], cookedOn: '2026-11-25' },
        ],
      },
    })

    expect(shown()).toHaveTextContent('Lemony Slaw')
    expect(screen.queryByRole('button', { name: 'Make main dish' })).toBeNull()
  })

  it('shows a dish whose recipe the person can’t open by its title, saying so', () => {
    renderPage({
      dishId: 12,
      meal: {
        scope: 'household',
        justYou: false,
        dishes: [DINNER[0], { ...DINNER[1], recipe: undefined }, DINNER[2]],
      },
    })

    expect(shown()).toHaveTextContent('Weeknight Chili')
    expect(screen.getByText('This recipe isn’t shared with you.')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Make main dish' })).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Next dish: Lemony Slaw' }),
    ).toBeVisible()
  })

  it('shows a meal of one dish without tabs, a main dish or a next one', () => {
    renderPage({
      meal: { scope: 'household', justYou: false, dishes: [DINNER[1]] },
    })

    expect(screen.queryByRole('tablist', { name: /^Dishes/ })).toBeNull()
    expect(shown()).toHaveTextContent('Weeknight Chili')
    expect(screen.getByText('Wed, Nov 25 · 1 dish')).toBeVisible()
    expect(screen.queryByText('Main dish')).toBeNull()
    expect(screen.queryByRole('button', { name: /dish/ })).toBeNull()
  })

  it('opens a copy saved for offline on another dish on the main dish when its address names none', () => {
    globalThis.history.replaceState(
      {},
      '',
      '/meals/2026-11-25/dinner?from=plan',
    )

    // The copy was saved as the slaw was shown
    render(page({ dishId: 13 }))

    expect(shown()).toHaveTextContent('Skillet Cornbread')
  })

  it('opens a copy saved for offline on the dish its address asks for, going back where it says', () => {
    globalThis.history.replaceState(
      {},
      '',
      '/meals/2026-11-25/dinner?dish=13&from=plan',
    )

    // The copy was saved without either
    renderPage()

    expect(shown()).toHaveTextContent('Lemony Slaw')
    expect(screen.getByRole('link', { name: 'Meal plan' })).toHaveAttribute(
      'href',
      '/',
    )
  })

  it('has the browser load the other dishes’ photos, so choosing one shows it at once', () => {
    // A photo of its own, as the browser loads each once a page
    const photo = 'https://example.com/slaw.jpg'
    const slaw = { ...DINNER[2], recipe: recipe(113, 'Lemony Slaw', photo) }
    renderPage({
      meal: { scope: 'household', justYou: false, dishes: [DINNER[0], slaw] },
    })

    const preloaded = [
      ...document.head.querySelectorAll('link[rel="preload"][as="image"]'),
    ].map(link => link.getAttribute('imagesrcset'))
    expect(preloaded).toEqual([
      expect.stringContaining(encodeURIComponent(photo)),
    ])
  })

  it('fades the end of the tabs with more past it, as they’re scrolled', () => {
    renderPage()
    const row = dishTabs()
    const scrolled = (scrollLeft: number) => {
      Object.defineProperties(row, {
        scrollLeft: { configurable: true, value: scrollLeft },
        clientWidth: { configurable: true, value: 300 },
        scrollWidth: { configurable: true, value: 600 },
      })
      act(() => {
        row.dispatchEvent(new Event('scroll'))
      })
      return row.className
    }

    expect(scrolled(0)).toContain('to_right,#000')
    expect(scrolled(300)).toContain('to_left')
  })

  it('scrolls the tab chosen into view again as it’s made main, which moves it', async () => {
    renderPage({ dishId: 13 })
    const row = dishTabs()
    row.scrollTo = jest.fn()
    Object.defineProperties(row, {
      scrollLeft: { configurable: true, value: 300 },
      clientWidth: { configurable: true, value: 300 },
      scrollWidth: { configurable: true, value: 600 },
    })

    await userEvent.click(
      screen.getByRole('button', { name: 'Make main dish' }),
    )

    // First now, at the row's start
    expect(row.scrollTo).toHaveBeenCalledWith({ left: 0, behavior: 'smooth' })
  })

  it('scrolls the tab chosen into view along the row', async () => {
    renderPage()
    const row = dishTabs()
    row.scrollTo = jest.fn()
    Object.defineProperties(row, {
      scrollLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 300 },
      scrollWidth: { configurable: true, value: 600 },
    })
    Object.defineProperties(tab('Lemony Slaw'), {
      offsetLeft: { configurable: true, value: 400 },
      offsetWidth: { configurable: true, value: 150 },
    })

    await userEvent.click(tab('Lemony Slaw'))

    expect(row.scrollTo).toHaveBeenCalledWith({
      left: 266,
      behavior: 'smooth',
    })
  })
})
