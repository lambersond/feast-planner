import {
  act,
  createEvent,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RecipeDetails } from './recipe-details'
import { RecipeTabs } from './recipe-tabs'
import { PRIVACY_CONTACT } from '@/constants'
import type { RecipeDetail } from '@/schemas/types'
import type { ReactNode } from 'react'

// The actions have their own tests
jest.mock('../recipe-actions', () => ({ RecipeActions: () => {} }))
jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}))

const RECIPE: RecipeDetail = {
  id: 7,
  authorId: 1,
  title: 'Cornbread',
  description: 'A skillet cornbread.',
  sourceUrl: 'https://www.example.com/cornbread',
  sourceName: '',
  imageUrl: '',
  prepTime: 10,
  cookTime: 20,
  totalTime: 30,
  servings: 8,
  calories: 1200,
  tags: ['side'],
  ingredients: [
    { quantity: '1 cup', name: 'cornmeal' },
    { quantity: '', name: 'Salt, to taste' },
  ],
  steps: [{ text: 'Heat the oven.' }, { text: 'Bake for 20 minutes.' }],
  public: true,
}

// Wide screens, from the md breakpoint, have no tabs. Motion's reduced when
// the person's asked for less of it
function screenIsWide(wide: boolean, reducedMotion = false) {
  jest.mocked(globalThis.matchMedia).mockImplementation(
    (query: string) =>
      ({
        matches: query.includes('reduced-motion') ? reducedMotion : wide,
        media: query,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      }) as never,
  )
}

const tab = (name: RegExp) => screen.getByRole('tab', { name })

const tabsOf = (ingredients: ReactNode) => (
  <RecipeTabs
    ingredients={ingredients}
    steps={<p>The steps</p>}
    ingredientCount={8}
    stepCount={5}
  />
)

function renderTabs(ingredients: ReactNode = <p>The ingredients</p>) {
  return render(tabsOf(ingredients))
}

beforeEach(() => screenIsWide(false))

describe('components/recipe/recipe-details/recipe-tabs', () => {
  it('opens on the ingredients on phones', () => {
    renderTabs()

    expect(screen.getAllByRole('tab').map(each => each.textContent)).toEqual([
      'Ingredients (8)',
      'Steps (5)',
    ])
    expect(tab(/^Ingredients/)).toHaveAttribute('aria-selected', 'true')
    const panel = screen.getByRole('tabpanel', { name: 'Ingredients (8)' })
    expect(panel).toHaveTextContent('The ingredients')
    expect(panel).not.toHaveClass('max-md:hidden')
    // The steps wait their turn
    expect(screen.getByText('The steps').parentElement).toHaveClass(
      'max-md:hidden',
    )
  })

  it('switches to the steps and back', async () => {
    renderTabs()

    await userEvent.click(tab(/^Steps/))

    expect(tab(/^Steps/)).toHaveAttribute('aria-selected', 'true')
    expect(tab(/^Ingredients/)).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByRole('tabpanel', { name: 'Steps (5)' })).not.toHaveClass(
      'max-md:hidden',
    )

    await userEvent.click(tab(/^Ingredients/))
    expect(tab(/^Ingredients/)).toHaveAttribute('aria-selected', 'true')
  })

  it('moves between the tabs with the arrow keys', async () => {
    renderTabs()
    // Only the chosen tab is a stop for Tab
    expect(tab(/^Ingredients/)).toHaveAttribute('tabindex', '0')
    expect(tab(/^Steps/)).toHaveAttribute('tabindex', '-1')

    await userEvent.tab()
    expect(tab(/^Ingredients/)).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    expect(tab(/^Steps/)).toHaveFocus()
    expect(tab(/^Steps/)).toHaveAttribute('aria-selected', 'true')
    await userEvent.keyboard('{ArrowRight}')
    expect(tab(/^Ingredients/)).toHaveFocus()
    await userEvent.keyboard('{End}')
    expect(tab(/^Steps/)).toHaveFocus()
    await userEvent.keyboard('{Home}')
    expect(tab(/^Ingredients/)).toHaveAttribute('aria-selected', 'true')
  })

  it('shows both side by side on larger screens, without tab roles', () => {
    screenIsWide(true)
    renderTabs()

    expect(screen.queryByRole('tabpanel')).not.toBeInTheDocument()
    expect(screen.getByText('The ingredients')).toBeInTheDocument()
    expect(screen.getByText('The steps')).toBeInTheDocument()
  })

  it('keeps the ingredients narrower only beside the steps', () => {
    screenIsWide(true)
    renderTabs()

    const ingredients = screen.getByText('The ingredients').parentElement
    const steps = screen.getByText('The steps').parentElement
    expect(ingredients).toHaveClass('md:flex-[1_1_24rem]')
    expect(steps).toHaveClass('md:flex-[999_1_26rem]')
    // With no most width, they're the whole width on a row of their own
    expect(ingredients?.className).not.toMatch(/max-w/)
  })
})

// jsdom has no pointer events, which swiping goes by, and its events' times
// don't go by the test's clock, which a swipe's speed is read from
class TestPointerEvent extends MouseEvent {
  pointerId: number
  pointerType: string
  isPrimary: boolean

  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init)
    this.pointerId = init.pointerId ?? 1
    this.pointerType = init.pointerType ?? 'mouse'
    this.isPrimary = init.isPrimary ?? true
    Object.defineProperty(this, 'timeStamp', { value: Date.now() })
  }
}

// A phone's screen, and the panels on it, inside the page's margins
const SCREEN = 390
const PANEL = 358
// How far apart the panels are, side by side, while a swipe's followed
const APART = PANEL + 32

const panel = (name: RegExp) => screen.getByRole('tabpanel', { name })
const shown = () => screen.getByRole('tab', { selected: true }).textContent
const ingredientsText = () => screen.getByText('The ingredients')
const stepsText = () => screen.getByText('The steps')
const scroller = () => screen.getByText('A wide table').parentElement

// Where a panel is in what they slide in: beside the one shown while a
// swipe's followed, or else at its start, as one hidden is too
function offsetOf(panel: Element) {
  if (panel.classList.contains('max-md:left-[calc(100%+2rem)]')) return APART
  if (panel.classList.contains('max-md:right-[calc(100%+2rem)]')) return -APART
  return 0
}

// Lays the panels out as on a phone, side by side while a swipe's followed,
// returning what they slide in
function layOut() {
  const track = stepsText().parentElement?.parentElement as HTMLElement
  jest
    .spyOn(track, 'getBoundingClientRect')
    .mockReturnValue({ width: PANEL } as DOMRect)
  for (const panel of track.children) {
    Object.defineProperty(panel, 'offsetLeft', { get: () => offsetOf(panel) })
  }
  return track
}

// A finger at `x`, `y`, unless `more` says otherwise
const touch = (x: number, y = 300, more: PointerEventInit = {}) => ({
  pointerId: 1,
  pointerType: 'touch',
  clientX: x,
  clientY: y,
  ...more,
})

// Swipes `dx` across from `x` on `target`, in four moves over `ms`, going
// `dy` down on the way, and lets go
function swipe(
  target: Element,
  dx: number,
  {
    x = 200,
    dy = 0,
    ms = 400,
    ...more
  }: PointerEventInit & { x?: number; dy?: number; ms?: number } = {},
) {
  const at = (part: number) => touch(x + dx * part, 300 + dy * part, more)
  fireEvent.pointerDown(target, at(0))
  for (const part of [0.25, 0.5, 0.75, 1]) {
    act(() => jest.advanceTimersByTime(ms / 4))
    fireEvent.pointerMove(target, at(part))
  }
  fireEvent.pointerUp(target, at(1))
}

// The panels slide to where they go
const settle = () => act(() => jest.advanceTimersByTime(200))

describe('components/recipe/recipe-details/recipe-tabs swiping', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    globalThis.PointerEvent = TestPointerEvent as unknown as typeof PointerEvent
    Object.defineProperty(globalThis, 'innerWidth', {
      configurable: true,
      value: SCREEN,
    })
  })

  afterEach(() => jest.useRealTimers())

  it.each(['touch', 'pen'])(
    'follows a %s swiping left to the steps, and right back',
    pointerType => {
      renderTabs()
      const track = layOut()
      // The browser keeps scrolling up and down, and zooming, and leaves a
      // finger moving sideways to the swipe, rather than cancel it
      expect(track.parentElement).toHaveClass('touch-pan-y', 'touch-pinch-zoom')

      fireEvent.pointerDown(ingredientsText(), touch(200, 300, { pointerType }))
      fireEvent.pointerMove(ingredientsText(), touch(150, 305, { pointerType }))
      // The steps come in beside the ingredients as they go
      expect(track).toHaveStyle({ transform: 'translateX(-50px)' })
      expect(panel(/^Steps/)).not.toHaveClass('max-md:hidden')
      expect(panel(/^Steps/)).toHaveClass('max-md:left-[calc(100%+2rem)]')

      fireEvent.pointerMove(ingredientsText(), touch(100, 305, { pointerType }))
      fireEvent.pointerUp(ingredientsText(), touch(100, 305, { pointerType }))
      expect(track).toHaveStyle({
        transform: `translateX(-${APART}px)`,
        transition: 'transform 200ms ease-out',
      })
      expect(shown()).toBe('Ingredients (8)')

      settle()
      // As if the tab had been chosen, the focus left where it was
      expect(tab(/^Steps/)).toHaveAttribute('aria-selected', 'true')
      expect(panel(/^Ingredients/)).toHaveClass('max-md:hidden')
      expect(track.style.transform).toBe('')
      expect(document.body).toHaveFocus()

      swipe(stepsText(), 100, { pointerType })
      settle()
      expect(shown()).toBe('Ingredients (8)')
    },
  )

  it('springs back from a short swipe, and goes on from one far enough', () => {
    renderTabs()
    const track = layOut()

    swipe(ingredientsText(), -40)
    expect(track.style.transform).toBe('')
    settle()
    expect(shown()).toBe('Ingredients (8)')
    expect(panel(/^Steps/)).toHaveClass('max-md:hidden')

    swipe(ingredientsText(), -60)
    settle()
    expect(shown()).toBe('Steps (5)')
  })

  it('goes on from a quick flick, however short', () => {
    renderTabs()
    layOut()

    swipe(ingredientsText(), -30, { ms: 40 })
    settle()

    expect(shown()).toBe('Steps (5)')
  })

  it('slides all the way to the tab from a flick that lifts before the next frame', () => {
    renderTabs()
    const track = layOut()

    fireEvent.pointerDown(ingredientsText(), touch(250))
    act(() => jest.advanceTimersByTime(40))
    // The browser sends the move held for the next frame as the finger
    // lifts, nothing shown in between
    act(() => {
      fireEvent.pointerMove(ingredientsText(), touch(180))
      fireEvent.pointerUp(ingredientsText(), touch(180))
    })

    expect(track).toHaveStyle({ transform: `translateX(-${APART}px)` })
    settle()
    expect(shown()).toBe('Steps (5)')
  })

  it('springs back when the browser or system takes the touch', () => {
    renderTabs()
    const track = layOut()

    fireEvent.pointerDown(ingredientsText(), touch(200))
    fireEvent.pointerMove(ingredientsText(), touch(150))
    fireEvent.pointerCancel(ingredientsText(), touch(150))
    expect(track.style.transform).toBe('')
    settle()
    expect(shown()).toBe('Ingredients (8)')
    expect(panel(/^Steps/)).toHaveClass('max-md:hidden')

    // The next touch is a swipe of its own
    swipe(ingredientsText(), -100)
    settle()
    expect(shown()).toBe('Steps (5)')
  })

  it('holds back past the ends, staying on the tab', () => {
    renderTabs()
    const track = layOut()

    fireEvent.pointerDown(ingredientsText(), touch(100))
    fireEvent.pointerMove(ingredientsText(), touch(200))
    expect(track).toHaveStyle({ transform: 'translateX(30px)' })
    fireEvent.pointerUp(ingredientsText(), touch(200))
    settle()
    expect(shown()).toBe('Ingredients (8)')

    swipe(ingredientsText(), -100)
    settle()
    fireEvent.pointerDown(stepsText(), touch(300))
    fireEvent.pointerMove(stepsText(), touch(200))
    expect(track).toHaveStyle({ transform: 'translateX(-30px)' })
    fireEvent.pointerUp(stepsText(), touch(200))
    settle()
    expect(shown()).toBe('Steps (5)')
  })

  it('leaves swipes from the screen’s sides to the system', () => {
    renderTabs()
    layOut()

    // As Android's Back, from the right
    swipe(ingredientsText(), -100, { x: 380 })
    settle()
    expect(shown()).toBe('Ingredients (8)')
    swipe(ingredientsText(), -100, { x: 360 })
    settle()
    expect(shown()).toBe('Steps (5)')

    // As iOS's Back, from the left
    swipe(stepsText(), 100, { x: 10 })
    settle()
    expect(shown()).toBe('Steps (5)')
    swipe(stepsText(), 100, { x: 30 })
    settle()
    expect(shown()).toBe('Ingredients (8)')
  })

  it.each([
    [
      'a mouse’s drag',
      () => swipe(ingredientsText(), -100, { pointerType: 'mouse' }),
    ],
    [
      'a scroll that turns sideways',
      () => {
        fireEvent.pointerDown(ingredientsText(), touch(200, 300))
        fireEvent.pointerMove(ingredientsText(), touch(198, 315))
        fireEvent.pointerMove(ingredientsText(), touch(80, 330))
        fireEvent.pointerUp(ingredientsText(), touch(80, 330))
      },
    ],
    [
      'a pinch',
      () => {
        fireEvent.pointerDown(ingredientsText(), touch(200))
        fireEvent.pointerMove(ingredientsText(), touch(170))
        fireEvent.pointerDown(
          ingredientsText(),
          touch(250, 300, { pointerId: 2, isPrimary: false }),
        )
        fireEvent.pointerMove(ingredientsText(), touch(80))
        fireEvent.pointerUp(ingredientsText(), touch(80))
      },
    ],
    [
      'a second finger, the first having started at the screen’s side',
      () => {
        fireEvent.pointerDown(ingredientsText(), touch(10))
        const second = { pointerId: 2, isPrimary: false }
        fireEvent.pointerDown(ingredientsText(), touch(200, 300, second))
        fireEvent.pointerMove(ingredientsText(), touch(80, 300, second))
        fireEvent.pointerUp(ingredientsText(), touch(80, 300, second))
        fireEvent.pointerUp(ingredientsText(), touch(10))
      },
    ],
    [
      'a box’s text moved through',
      () => swipe(screen.getByRole('textbox', { name: 'Note' }), -100),
    ],
    [
      'what scrolls sideways',
      () => {
        Object.defineProperty(scroller(), 'scrollWidth', { value: 600 })
        Object.defineProperty(scroller(), 'clientWidth', { value: 300 })
        swipe(screen.getByText('A wide table'), -100)
      },
    ],
    [
      'text being selected',
      () => {
        const selection = jest
          .spyOn(document, 'getSelection')
          .mockReturnValue({ isCollapsed: false } as Selection)
        swipe(ingredientsText(), -100)
        selection.mockRestore()
      },
    ],
  ])('leaves %s alone', (_, gesture) => {
    renderTabs(
      <>
        <p>The ingredients</p>
        <input aria-label='Note' />
        <div style={{ overflowX: 'auto' }}>
          <p>A wide table</p>
        </div>
      </>,
    )
    const track = layOut()

    gesture()
    settle()
    expect(shown()).toBe('Ingredients (8)')
    expect(track.style.transform).toBe('')
    expect(panel(/^Steps/)).toHaveClass('max-md:hidden')

    // Where a finger's swipe goes on
    swipe(ingredientsText(), -100)
    settle()
    expect(shown()).toBe('Steps (5)')
  })

  it('changes the tab without the panels moving when motion’s reduced', () => {
    screenIsWide(false, true)
    renderTabs()
    const track = layOut()

    fireEvent.pointerDown(ingredientsText(), touch(200))
    fireEvent.pointerMove(ingredientsText(), touch(100))
    expect(track.style.transform).toBe('')
    expect(panel(/^Steps/)).toHaveClass('max-md:hidden')

    fireEvent.pointerUp(ingredientsText(), touch(100))
    expect(shown()).toBe('Steps (5)')
  })

  it('follows a tap on a link in the panels, but not the click a swipe ends in', () => {
    const onClick = jest.fn()
    renderTabs(
      <a href='#salt' onClick={onClick}>
        Salt
      </a>,
    )
    layOut()
    const link = screen.getByRole('link', { name: 'Salt' })

    fireEvent.pointerDown(link, touch(200))
    fireEvent.pointerUp(link, touch(200))
    fireEvent.click(link, { detail: 1 })
    expect(onClick).toHaveBeenCalledTimes(1)

    swipe(link, -100)
    const swipeClick = createEvent.click(link, { detail: 1 })
    fireEvent(link, swipeClick)
    settle()
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(swipeClick.defaultPrevented).toBe(true)
    expect(shown()).toBe('Steps (5)')

    // A keyboard's click, which no finger made, is followed
    swipe(stepsText(), 100)
    settle()
    fireEvent.click(link)
    expect(onClick).toHaveBeenCalledTimes(2)

    // As is the next tap after swipes that ended in no click, as a finger's
    // swipe on a phone doesn't
    swipe(link, -100)
    settle()
    swipe(stepsText(), 100)
    settle()
    fireEvent.pointerDown(link, touch(200))
    fireEvent.pointerUp(link, touch(200))
    fireEvent.click(link, { detail: 1 })
    expect(onClick).toHaveBeenCalledTimes(3)
  })

  it('leaves the panels where they are on larger screens', () => {
    screenIsWide(true)
    const { rerender } = renderTabs()
    const track = layOut()

    swipe(ingredientsText(), -100)
    settle()
    expect(track.style.transform).toBe('')
    expect(tab(/^Ingredients/)).toHaveAttribute('aria-selected', 'true')

    // Narrower, they're tabs a finger swipes between
    screenIsWide(false)
    rerender(tabsOf(<p>The ingredients</p>))
    swipe(ingredientsText(), -100)
    settle()
    expect(shown()).toBe('Steps (5)')
  })
})

describe('components/recipe/recipe-details', () => {
  it('leads back to your recipes when signed in', () => {
    const { rerender } = render(
      <RecipeDetails recipe={RECIPE} isAuthor signedIn />,
    )
    expect(screen.getByRole('link', { name: 'My recipes' })).toHaveAttribute(
      'href',
      '/my-recipes',
    )

    rerender(
      <RecipeDetails recipe={RECIPE} isAuthor={false} signedIn={false} />,
    )
    expect(
      screen.queryByRole('link', { name: 'My recipes' }),
    ).not.toBeInTheDocument()
  })

  it('shows the facts, the ingredients and the numbered steps', () => {
    render(<RecipeDetails recipe={RECIPE} isAuthor signedIn />)

    expect(
      screen.getByRole('heading', { name: 'Cornbread', level: 1 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'example.com' })).toHaveAttribute(
      'href',
      'https://www.example.com/cornbread',
    )
    const facts = [...document.querySelectorAll('dt')].map(term => [
      term.textContent,
      term.nextElementSibling?.textContent,
    ])
    expect(facts).toEqual([
      ['Prep', '10 min'],
      ['Cook', '20 min'],
      ['Total', '30 min'],
      ['Servings', '8'],
      ['Calories', '1,200 a serving'],
    ])

    expect(tab(/^Ingredients/)).toHaveTextContent('Ingredients (2)')
    const ingredients = within(
      screen.getByRole('region', { name: 'Ingredients' }),
    )
    // The amounts sit in a column of their own, empty when there's none
    expect(
      ingredients
        .getAllByRole('listitem')
        .map(item => [...item.children].map(part => part.textContent)),
    ).toEqual([
      ['1 cup', 'cornmeal'],
      ['', 'Salt, to taste'],
    ])
    const steps = within(screen.getByRole('region', { name: 'Steps' }))
    expect(
      steps.getAllByRole('listitem').map(item => item.textContent),
    ).toEqual(['1Heat the oven.', '2Bake for 20 minutes.'])
  })

  it('shows its photo without reading the title out twice', () => {
    render(
      <RecipeDetails
        recipe={{ ...RECIPE, imageUrl: 'https://example.com/cornbread.jpg' }}
        isAuthor
        signedIn
      />,
    )

    expect(screen.getByRole('presentation')).toHaveAttribute('alt', '')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('offers the author a photo of the dish where a recipe without one has it', () => {
    render(
      <RecipeDetails
        recipe={{ ...RECIPE, editAs: 'maker' }}
        isAuthor
        signedIn
      />,
    )

    const photo = screen.getByRole('group', { name: 'Photo' })
    expect(photo).toHaveTextContent('Add a photo of your dish')
    expect(
      within(photo).getByRole('button', { name: 'Choose a photo' }),
    ).toBeInTheDocument()
    // Above the title, as a photo would be
    const title = screen.getByRole('heading', { level: 1 })
    expect(photo.compareDocumentPosition(title)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
  })

  it.each([
    ['someone else signed in', true],
    ['someone signed out', false],
  ])('offers %s no photo to add', (_, signedIn) => {
    render(
      <RecipeDetails recipe={RECIPE} isAuthor={false} signedIn={signedIn} />,
    )

    expect(screen.queryByText('Add a photo of your dish')).toBeNull()
    expect(
      screen.queryByRole('button', { name: 'Choose a photo' }),
    ).not.toBeInTheDocument()
  })

  it('offers the author no photo to add once the recipe has one', () => {
    render(
      <RecipeDetails
        recipe={{ ...RECIPE, imageUrl: 'https://example.com/cornbread.jpg' }}
        isAuthor
        signedIn
      />,
    )

    expect(screen.queryByText('Add a photo of your dish')).toBeNull()
    expect(screen.getByRole('presentation')).toBeInTheDocument()
  })

  it('lets anyone report a public recipe, signed in or not', () => {
    render(<RecipeDetails recipe={RECIPE} isAuthor={false} signedIn={false} />)

    const report = screen.getByRole('link', { name: 'Report this recipe' })
    const email = new URL(report.getAttribute('href') ?? '')
    expect(email.protocol).toBe('mailto:')
    expect(email.pathname).toBe(PRIVACY_CONTACT)
    expect(email.searchParams.get('subject')).toBe('Report a recipe: Cornbread')
    // Which recipe it is, wherever the email's read
    expect(email.searchParams.get('body')).toMatch(
      /^https:\/\/\S+\/recipes\/7\n/,
    )
  })

  it('leaves out the report link for the recipe’s author', () => {
    render(<RecipeDetails recipe={RECIPE} isAuthor signedIn />)

    expect(
      screen.queryByRole('link', { name: 'Report this recipe' }),
    ).not.toBeInTheDocument()
  })
})
