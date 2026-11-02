import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RecipeDetails } from './recipe-details'
import { RecipeTabs } from './recipe-tabs'
import { PRIVACY_CONTACT } from '@/constants'
import type { RecipeDetail } from '@/schemas/types'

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

// Wide screens, from the md breakpoint, have no tabs
function screenIsWide(wide: boolean) {
  jest.mocked(globalThis.matchMedia).mockImplementation(
    (query: string) =>
      ({
        matches: wide,
        media: query,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      }) as never,
  )
}

const tab = (name: RegExp) => screen.getByRole('tab', { name })

function renderTabs() {
  render(
    <RecipeTabs
      ingredients={<p>The ingredients</p>}
      steps={<p>The steps</p>}
      ingredientCount={8}
      stepCount={5}
    />,
  )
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
