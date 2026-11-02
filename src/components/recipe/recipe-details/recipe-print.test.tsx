import { render, screen, within } from '@testing-library/react'
import { PrintingMethodContext } from './printing-method'
import { RecipePrint } from './recipe-print'
import { methodChoiceOf } from './utils'
import type { RecipeDetail } from '@/schemas/types'
import type { ReactNode } from 'react'

const RECIPE: RecipeDetail = {
  id: 12,
  authorId: 1,
  title: 'Skillet Cornbread',
  description: 'Crisp at the edges.',
  sourceUrl: 'https://www.example.com/cornbread',
  sourceName: '',
  imageUrl: 'https://example.com/cornbread.jpg',
  prepTime: 10,
  cookTime: 20,
  totalTime: 30,
  servings: 8,
  calories: 210,
  tags: ['side dish'],
  ingredients: [
    { quantity: '1 cup', name: 'cornmeal' },
    { quantity: '2', name: 'eggs', section: 'Wet' },
  ],
  steps: [{ text: 'Heat the oven.' }, { text: 'Bake for 20 minutes.' }],
  public: true,
  addedBy: 'Sam',
}

// Shared steps, two ways to cook it, then a shared step to finish
const CHILI: RecipeDetail = {
  ...RECIPE,
  title: 'Weeknight Chili',
  steps: [
    { text: 'Brown the beef.' },
    { text: 'Pressure cook for 10 minutes.', section: 'Instant Pot' },
    { text: 'Release the pressure.', section: 'Instant Pot' },
    { text: 'Simmer for 40 minutes.', section: 'Stovetop' },
    { text: 'Top with cheese.', section: 'To serve' },
  ],
}
const choice = methodChoiceOf(CHILI)
const METHODS = choice && { recipeId: CHILI.id, ...choice }

const printed = (recipe = RECIPE, wrap = (page: ReactNode) => page) =>
  render(
    wrap(
      <RecipePrint
        recipe={recipe}
        methods={recipe === CHILI ? METHODS : undefined}
      />,
    ),
  )

const region = (name: string) =>
  within(screen.getByRole('heading', { name, level: 2 }).parentElement as never)
const steps = () =>
  region('Steps')
    .getAllByRole('listitem')
    .map(item => item.textContent)

beforeEach(() => localStorage.clear())

describe('components/recipe/recipe-details/recipe-print', () => {
  it('prints the title, where it’s from, its description and facts, then the ingredients beside the numbered steps, and its address', () => {
    const { container } = printed()

    const header = within(container.querySelector('header') as HTMLElement)
    expect(
      header.getByRole('heading', { name: 'Skillet Cornbread', level: 1 }),
    ).toBeInTheDocument()
    expect(header.getByText(/^From/)).toHaveTextContent('From example.com')
    expect(header.getByText('Crisp at the edges.')).toBeInTheDocument()
    expect(
      [...container.querySelectorAll('dt')].map(term => term.textContent),
    ).toEqual(['Prep', 'Cook', 'Total', 'Servings', 'Calories'])

    // The ingredients on the left, the narrower column, and the steps
    const ingredients = screen.getByRole('heading', { name: 'Ingredients' })
    const stepsHeading = screen.getByRole('heading', { name: 'Steps' })
    const columns = stepsHeading.closest('.grid') as HTMLElement
    // Without the screen's padding inside each, however wide the paper
    expect(columns).toHaveClass(
      'grid-cols-[minmax(0,2fr)_minmax(0,3fr)]',
      'print:*:p-0',
    )
    expect([...columns.children]).toEqual([
      ingredients.parentElement,
      stepsHeading.parentElement,
    ])
    // Paper has no tabs to name them
    for (const heading of [ingredients, stepsHeading]) {
      expect(heading).toHaveClass('print:not-sr-only')
    }
    expect(region('Ingredients').getByText('cornmeal')).toBeInTheDocument()
    expect(
      region('Ingredients').getByRole('heading', { name: 'Wet', level: 3 }),
    ).toBeInTheDocument()
    expect(steps()).toEqual(['1Heat the oven.', '2Bake for 20 minutes.'])
    expect(container.querySelector('footer')).toHaveTextContent(
      /^www\.feastplanner\.app\/recipes\/12$/,
    )
  })

  it('leaves out the photo, the tags, whose it is, and anything to press or follow', () => {
    printed({ ...RECIPE, sharedBy: 'Alex' })

    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.queryByRole('presentation')).not.toBeInTheDocument()
    expect(screen.queryByText('side dish')).not.toBeInTheDocument()
    expect(screen.queryByText(/Sam|Alex/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('shows only on paper, keeping each line and step on one page and headings with what’s under them', () => {
    printed()

    expect(screen.getByRole('article')).toHaveClass(
      'hidden',
      'print:flex',
      '[&_li]:break-inside-avoid',
      '[&_h2]:break-after-avoid',
      '[&_h3]:break-after-avoid',
    )
  })

  it('says when there are no steps', () => {
    printed({ ...RECIPE, steps: [] })

    expect(region('Steps').getByText('No steps yet.')).toBeInTheDocument()
  })

  describe('with more than one way to cook it', () => {
    it('prints the way chosen on the page, between the shared steps, numbered through', () => {
      localStorage.setItem('feast-planner:method:12', 'Stovetop')
      printed(CHILI)

      expect(steps()).toEqual([
        '1Brown the beef.',
        '2Simmer for 40 minutes.',
        '3Top with cheese.',
      ])
      // Named as the recipe names it, with nothing on paper to choose it by
      expect(
        region('Steps')
          .getAllByRole('heading', { level: 3 })
          .map(heading => heading.textContent),
      ).toEqual(['Stovetop', 'To serve'])
      expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    })

    it('prints the way picked to print over the one chosen on the page', () => {
      localStorage.setItem('feast-planner:method:12', 'Stovetop')
      printed(CHILI, page => (
        <PrintingMethodContext.Provider value='Instant Pot'>
          {page}
        </PrintingMethodContext.Provider>
      ))

      expect(steps()).toEqual([
        '1Brown the beef.',
        '2Pressure cook for 10 minutes.',
        '3Release the pressure.',
        '4Top with cheese.',
      ])
    })
  })
})
