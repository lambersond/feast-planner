import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToString } from 'react-dom/server'
import { RecipeDetails } from './recipe-details'
import type { RecipeDetail } from '@/schemas/recipe-schema'

// The actions have their own tests
jest.mock('../recipe-actions', () => ({ RecipeActions: () => {} }))
jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}))

// Shared steps, then two ways to cook it, the first with a part of its
// own, then a shared step to finish
const STEPS: RecipeDetail['steps'] = [
  { text: 'Chop the onions.' },
  { text: 'Brown the beef.' },
  { text: 'Pressure cook for 10 minutes.', section: 'Instant Pot' },
  { text: 'Release the pressure.', section: 'Instant Pot' },
  { text: 'Stir in the cream.', section: 'For the sauce' },
  { text: 'Bring to a simmer.', section: 'Stovetop' },
  { text: 'Cover and cook for 40 minutes.', section: 'Stovetop' },
  { text: 'Stir now and then.', section: 'Stovetop' },
  { text: 'Season to taste.', section: 'Stovetop' },
  { text: 'Top with cheese.', section: 'To serve' },
]

const RECIPE: RecipeDetail = {
  id: 12,
  authorId: 1,
  title: 'Weeknight Chili',
  description: '',
  sourceUrl: '',
  sourceName: '',
  imageUrl: '',
  prepTime: 10,
  cookTime: 40,
  totalTime: 50,
  servings: 4,
  calories: 0,
  tags: [],
  ingredients: [{ quantity: '1 lb', name: 'beef' }],
  steps: STEPS,
  public: false,
}

const IN_THE_POT = [
  '1Chop the onions.',
  '2Brown the beef.',
  '3Pressure cook for 10 minutes.',
  '4Release the pressure.',
  '5Stir in the cream.',
  '6Top with cheese.',
]
const ON_THE_STOVE = [
  '1Chop the onions.',
  '2Brown the beef.',
  '3Bring to a simmer.',
  '4Cover and cook for 40 minutes.',
  '5Stir now and then.',
  '6Season to taste.',
  '7Top with cheese.',
]

const KEY = 'feast-planner:method:12'

const page = (recipe: RecipeDetail = RECIPE) => (
  <RecipeDetails recipe={recipe} isAuthor signedIn />
)

const stepsRegion = () => within(screen.getByRole('region', { name: 'Steps' }))
const shownSteps = () =>
  stepsRegion()
    .getAllByRole('listitem')
    .map(item => item.textContent)
const headings = () =>
  stepsRegion()
    .getAllByRole('heading', { level: 3 })
    .map(heading => heading.textContent)
const radio = (name: string) => screen.getByRole('radio', { name })
const stepsTab = () => screen.getByRole('tab', { name: /^Steps/ })

function storageRefuses(...actions: ('getItem' | 'setItem')[]) {
  for (const action of actions) {
    jest.spyOn(Storage.prototype, action).mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
  }
}

beforeEach(() => localStorage.clear())
afterEach(() => jest.restoreAllMocks())

describe('components/recipe/recipe-details/method-steps', () => {
  it('offers the methods between the shared steps, numbering through the first one’s', () => {
    render(page())

    const choice = screen.getByRole('group', { name: 'Method' })
    expect(
      within(choice)
        .getAllByRole('radio')
        .map(option => option.getAttribute('value')),
    ).toEqual(['Instant Pot', 'Stovetop'])
    expect(radio('Instant Pot')).toBeChecked()
    expect(shownSteps()).toEqual(IN_THE_POT)

    // Shared steps, then the choice, then its steps, then the shared ones
    const items = stepsRegion().getAllByRole('listitem')
    expect(items[1].compareDocumentPosition(choice)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
    expect(choice.compareDocumentPosition(items[2])).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
    // The chosen method isn't named again over its steps; its parts are
    expect(headings()).toEqual(['For the sauce', 'To serve'])
  })

  it('switches methods, numbering through the new one’s and leaving the other’s out', async () => {
    render(page())

    await userEvent.click(radio('Stovetop'))

    expect(radio('Stovetop')).toBeChecked()
    expect(radio('Instant Pot')).not.toBeChecked()
    expect(shownSteps()).toEqual(ON_THE_STOVE)
    expect(headings()).toEqual(['To serve'])
    expect(screen.queryByText('Release the pressure.')).not.toBeInTheDocument()

    await userEvent.click(radio('Instant Pot'))
    expect(shownSteps()).toEqual(IN_THE_POT)
  })

  it('switches methods from the keyboard, keeping focus on the one chosen', async () => {
    render(page())

    await userEvent.click(radio('Stovetop'))
    expect(radio('Stovetop')).toHaveFocus()

    await userEvent.keyboard('{ArrowLeft}')
    expect(radio('Instant Pot')).toBeChecked()
    expect(radio('Instant Pot')).toHaveFocus()
    expect(shownSteps()).toEqual(IN_THE_POT)

    await userEvent.keyboard('{ArrowRight}')
    expect(radio('Stovetop')).toBeChecked()
    expect(radio('Stovetop')).toHaveFocus()
    expect(shownSteps()).toEqual(ON_THE_STOVE)
  })

  it('counts the steps shown for the chosen method on the phone’s tab', async () => {
    render(page())
    expect(stepsTab()).toHaveTextContent(/^Steps \(6\)$/)
    expect(
      screen.getByRole('tabpanel', { name: 'Steps (6)' }),
    ).toBeInTheDocument()

    await userEvent.click(radio('Stovetop'))

    expect(stepsTab()).toHaveTextContent(/^Steps \(7\)$/)
  })

  it.each([
    ['Stovetop Chili', 'Stovetop', 7],
    ['Instant Pot Chili', 'Instant Pot', 6],
    ['Chili on the Stove', 'Stovetop', 7],
  ])('opens “%s” on the method its title names', (title, method, count) => {
    render(page({ ...RECIPE, title }))

    expect(radio(method)).toBeChecked()
    expect(stepsTab()).toHaveTextContent(`Steps (${count})`)
  })

  it('remembers the method chosen for the recipe on this device', async () => {
    const { unmount } = render(page())

    await userEvent.click(radio('Stovetop'))

    expect(localStorage.getItem(KEY)).toBe('Stovetop')
    unmount()
    render(page())
    expect(radio('Stovetop')).toBeChecked()
    expect(shownSteps()).toEqual(ON_THE_STOVE)
    expect(stepsTab()).toHaveTextContent('Steps (7)')
  })

  it('remembers each recipe’s method apart', async () => {
    const { unmount } = render(page())
    await userEvent.click(radio('Stovetop'))
    unmount()

    render(page({ ...RECIPE, id: 13 }))

    expect(radio('Instant Pot')).toBeChecked()
    expect(localStorage.getItem('feast-planner:method:13')).toBeNull()
  })

  it('prefers the method remembered to the one the title names', () => {
    localStorage.setItem(KEY, 'Instant Pot')
    render(page({ ...RECIPE, title: 'Stovetop Chili' }))

    expect(radio('Instant Pot')).toBeChecked()
    expect(shownSteps()).toEqual(IN_THE_POT)
  })

  it('ignores a remembered method the recipe no longer has', () => {
    localStorage.setItem(KEY, 'Slow cooker')
    render(page({ ...RECIPE, title: 'Stovetop Chili' }))

    expect(radio('Stovetop')).toBeChecked()
    expect(shownSteps()).toEqual(ON_THE_STOVE)
    expect(stepsTab()).toHaveTextContent('Steps (7)')
  })

  it('shows the default when the browser won’t say what it remembers', () => {
    localStorage.setItem(KEY, 'Stovetop')
    storageRefuses('getItem')
    render(page())

    expect(radio('Instant Pot')).toBeChecked()
    expect(shownSteps()).toEqual(IN_THE_POT)
  })

  it('keeps the method chosen for the visit when storage is blocked', async () => {
    storageRefuses('getItem', 'setItem')
    // A recipe of its own, as what's kept for the visit stays
    const recipe = { ...RECIPE, id: 31 }
    const { unmount } = render(page(recipe))

    await userEvent.click(radio('Stovetop'))

    expect(radio('Stovetop')).toBeChecked()
    expect(stepsTab()).toHaveTextContent('Steps (7)')
    unmount()
    render(page(recipe))
    expect(radio('Stovetop')).toBeChecked()
  })

  it('keeps the method chosen for the visit over an older one storage won’t replace', async () => {
    localStorage.setItem('feast-planner:method:32', 'Instant Pot')
    storageRefuses('setItem')
    const recipe = { ...RECIPE, id: 32 }
    render(page(recipe))

    await userEvent.click(radio('Stovetop'))

    expect(radio('Stovetop')).toBeChecked()
    expect(shownSteps()).toEqual(ON_THE_STOVE)
  })

  it('remembers the method chosen once storage takes it again', async () => {
    jest.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })
    render(page({ ...RECIPE, id: 33 }))

    await userEvent.click(radio('Stovetop'))
    await userEvent.click(radio('Instant Pot'))

    expect(radio('Instant Pot')).toBeChecked()
    expect(shownSteps()).toEqual(IN_THE_POT)
    expect(stepsTab()).toHaveTextContent('Steps (6)')
    expect(localStorage.getItem('feast-planner:method:33')).toBe('Instant Pot')
  })

  it('has the default in the server’s page, and the method remembered once it’s in the browser', async () => {
    localStorage.setItem(KEY, 'Stovetop')
    // The server has no storage of the browser's to read
    storageRefuses('getItem')
    const html = renderToString(page())
    jest.restoreAllMocks()
    const container = document.createElement('div')
    container.append(
      ...new DOMParser().parseFromString(html, 'text/html').body.childNodes,
    )
    document.body.append(container)
    const server = within(container)
    expect(server.getByRole('radio', { name: 'Instant Pot' })).toBeChecked()
    expect(
      server.getByText('Pressure cook for 10 minutes.'),
    ).toBeInTheDocument()
    expect(server.getByRole('tab', { name: /^Steps/ })).toHaveTextContent(
      'Steps (6)',
    )

    const errors = jest.spyOn(console, 'error')
    render(page(), { container, hydrate: true })

    await waitFor(() => expect(radio('Stovetop')).toBeChecked())
    expect(shownSteps()).toEqual(ON_THE_STOVE)
    expect(stepsTab()).toHaveTextContent('Steps (7)')
    // Nothing differed from the server's page while it was taken over
    expect(errors).not.toHaveBeenCalled()
  })

  it('names the method again where its steps carry on after a part of its own', () => {
    render(
      page({
        ...RECIPE,
        steps: [
          { text: 'Sauté the onions.', section: 'Instant Pot Instructions' },
          { text: 'Whisk the cream and flour.', section: 'For the sauce' },
          {
            text: 'Pressure cook it all.',
            section: 'Instant Pot Instructions',
          },
          { text: 'Simmer it all.', section: 'Stovetop Instructions' },
        ],
      }),
    )

    expect(shownSteps()).toEqual([
      '1Sauté the onions.',
      '2Whisk the cream and flour.',
      '3Pressure cook it all.',
    ])
    expect(headings()).toEqual(['For the sauce', 'Instant Pot Instructions'])
  })

  it('wraps the methods onto more lines where they don’t fit, each a finger tall', () => {
    render(page())

    const options = screen.getByRole('group', { name: 'Method' })
      .lastElementChild as HTMLElement
    expect(options).toHaveClass('flex-wrap')
    for (const option of within(options).getAllByRole('radio')) {
      expect(option.nextElementSibling).toHaveClass('min-h-11')
    }
  })

  it.each<[string, RecipeDetail['steps']]>([
    [
      'parts of the dish',
      [
        { text: 'Whisk the dressing.', section: 'For the dressing' },
        { text: 'Toss the salad.', section: 'Salad' },
      ],
    ],
    [
      'a single way to cook it',
      [
        { text: 'Chop the onions.' },
        { text: 'Pressure cook for 10 minutes.', section: 'Instant Pot' },
      ],
    ],
  ])('shows a recipe whose sections are %s as before', (_, steps) => {
    render(page({ ...RECIPE, steps }))

    expect(screen.queryByRole('group', { name: 'Method' })).toBeNull()
    expect(screen.queryByRole('radio')).toBeNull()
    expect(shownSteps()).toEqual(
      steps.map((step, index) => `${index + 1}${step.text}`),
    )
    expect(headings()).toEqual(
      steps.map(({ section }) => section).filter(Boolean),
    )
    expect(stepsTab()).toHaveTextContent(`Steps (${steps.length})`)
    expect(localStorage).toHaveLength(0)
  })
})
