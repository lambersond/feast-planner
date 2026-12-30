import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PrintableRecipeDetails } from '../printable-recipe-details'
import { ModalProvider } from '@/components/modals/modal-provider'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import type { RecipeDetail, YourSwapsView } from '@/schemas/types'

jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
jest.mock('next-auth/react', () => ({
  useSession: () => ({ data: { user: { id: 1 } } }),
}))

const SOUP: RecipeDetail = {
  id: 9,
  authorId: 1,
  title: 'Tomato Soup',
  description: '',
  sourceUrl: '',
  sourceName: '',
  imageUrl: '',
  prepTime: 10,
  cookTime: 30,
  totalTime: 40,
  servings: 4,
  calories: 0,
  tags: [],
  ingredients: [{ quantity: '1', name: 'tomato' }],
  steps: [{ text: 'Cook.' }],
  public: false,
  editAs: 'maker',
}

// Shared steps, two ways to cook it, then a shared step to finish
const CHILI: RecipeDetail = {
  ...SOUP,
  id: 12,
  title: 'Weeknight Chili',
  steps: [
    { text: 'Brown the beef.' },
    { text: 'Pressure cook for 10 minutes.', section: 'Instant Pot' },
    { text: 'Simmer for 40 minutes.', section: 'Stovetop' },
    { text: 'Top with cheese.', section: 'To serve' },
  ],
}

const IN_THE_POT = [
  '1Brown the beef.',
  '2Pressure cook for 10 minutes.',
  '3Top with cheese.',
]
const ON_THE_STOVE = [
  '1Brown the beef.',
  '2Simmer for 40 minutes.',
  '3Top with cheese.',
]

function renderPage(recipe: RecipeDetail, yourSwaps?: YourSwapsView) {
  render(
    <ModalProvider>
      <RecipesProvider>
        <PrintableRecipeDetails
          recipe={recipe}
          isAuthor
          signedIn
          yourSwaps={yourSwaps}
        />
      </RecipesProvider>
    </ModalProvider>,
  )
}

const stepsIn = (part: HTMLElement) =>
  within(part)
    .getAllByRole('listitem')
    .map(item => item.textContent)
// The steps the page shows, and those its printout has
const pageSteps = () => stepsIn(screen.getByRole('region', { name: 'Steps' }))
const printout = () =>
  document.querySelector('article[class~="print:flex"]') as HTMLElement
const printedSteps = () =>
  stepsIn(
    within(printout()).getByRole('heading', { name: 'Steps' })
      .parentElement as HTMLElement,
  )

// Print, which asks which way to print first
async function askToPrint() {
  await userEvent.click(screen.getByRole('button', { name: 'Print' }))
  return within(
    await screen.findByRole('dialog', {
      name: 'Which method do you want to print?',
    }),
  )
}

// What was on the page as the browser printed it
let printed: { dialog: boolean; steps: string[] }[] = []

beforeEach(() => {
  localStorage.clear()
  printed = []
  jest.spyOn(globalThis, 'print').mockImplementation(() => {
    printed.push({
      dialog: screen.queryByRole('dialog') !== null,
      steps: printedSteps(),
    })
  })
})

afterEach(() => {
  jest.restoreAllMocks()
  delete (navigator as { wakeLock?: unknown }).wakeLock
})

describe('printing a recipe', () => {
  it('prints a recipe with one way to cook it straight away, its printout in place of the page', async () => {
    // A browser that can keep the screen on, so the page has Cooking mode
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request: jest.fn() },
    })
    renderPage(SOUP)

    // Only the printout is on paper, and only the page, with what floats
    // over it, on screen
    const page = screen
      .getByRole('region', { name: 'Steps' })
      .closest('[class~="print:hidden"]')
    expect(page).toHaveClass('contents')
    expect(page).toContainElement(
      screen.getByRole('button', { name: 'Cooking mode' }),
    )
    expect(page).not.toContainElement(printout())
    expect(printout()).toHaveClass('hidden', 'print:flex')

    await userEvent.click(screen.getByRole('button', { name: 'Print' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(printed).toEqual([{ dialog: false, steps: ['1Cook.'] }])
  })

  it('prints the swaps the kitchen keeps under their lines, without the panel to change them', () => {
    renderPage(SOUP, {
      household: false,
      needs: [{ match: 'tomato', name: 'Tomato', use: 'Canned tomatoes' }],
      byLine: [[{ use: 'Canned tomatoes' }]],
      gone: [],
    })

    const printedLines = within(printout()).getAllByRole('listitem')
    expect(printedLines[0]).toHaveTextContent(
      '1tomato Your swap: Canned tomatoes',
    )
    expect(
      within(printout()).queryByRole('heading', { name: 'Your swaps' }),
    ).not.toBeInTheDocument()
    // The page has it, at the foot of its ingredients
    expect(
      within(
        screen.getAllByRole('region', { name: 'Ingredients' })[0],
      ).getByRole('heading', { name: 'Your swaps' }),
    ).toBeInTheDocument()
  })

  it('gives the page and its printout ids of their own', () => {
    renderPage(SOUP)

    const ids = [...document.querySelectorAll('[id]')].map(({ id }) => id)
    expect(ids).toEqual([...new Set(ids)])
  })

  it('closes the phone’s More menu before printing from it', async () => {
    renderPage(SOUP)

    await userEvent.click(
      screen.getByRole('button', { name: 'More for this recipe' }),
    )
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Print',
      }),
    )

    expect(printed).toEqual([{ dialog: false, steps: ['1Cook.'] }])
  })

  describe('with more than one way to cook it', () => {
    it('asks which to print, starting on the page’s, and prints the one picked without changing the page’s', async () => {
      renderPage(CHILI)
      await userEvent.click(screen.getByRole('radio', { name: 'Stovetop' }))

      const dialog = await askToPrint()
      expect(dialog.getByRole('radio', { name: 'Stovetop' })).toBeChecked()
      expect(printed).toEqual([])

      await userEvent.click(dialog.getByRole('radio', { name: 'Instant Pot' }))
      await userEvent.click(dialog.getByRole('button', { name: 'Print' }))

      // Asked no more, as the browser printed the way picked
      expect(printed).toEqual([{ dialog: false, steps: IN_THE_POT }])
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.getByRole('radio', { name: 'Stovetop' })).toBeChecked()
      expect(pageSteps()).toEqual(ON_THE_STOVE)

      // Printed, the browser's own Print has the page's way again
      act(() => {
        globalThis.dispatchEvent(new Event('afterprint'))
      })
      expect(printedSteps()).toEqual(ON_THE_STOVE)
    })

    it('prints the page’s way when it’s kept', async () => {
      renderPage(CHILI)

      const dialog = await askToPrint()
      expect(dialog.getByRole('radio', { name: 'Instant Pot' })).toBeChecked()
      await userEvent.click(dialog.getByRole('button', { name: 'Print' }))

      expect(printed).toEqual([{ dialog: false, steps: IN_THE_POT }])
    })

    it('prints nothing when cancelled', async () => {
      renderPage(CHILI)

      const dialog = await askToPrint()
      await userEvent.click(dialog.getByRole('radio', { name: 'Stovetop' }))
      await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }))

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(printed).toEqual([])
      expect(printedSteps()).toEqual(IN_THE_POT)
    })

    it('asks from the phone’s More menu with focus in the question, and gives it back to the menu’s button', async () => {
      renderPage(CHILI)
      const more = screen.getByRole('button', { name: 'More for this recipe' })

      await userEvent.click(more)
      await userEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', {
          name: 'Print',
        }),
      )

      const dialog = await screen.findByRole('dialog', {
        name: 'Which method do you want to print?',
      })
      expect(dialog).toContainElement(document.activeElement as HTMLElement)
      expect(screen.getAllByRole('dialog')).toEqual([dialog])

      await userEvent.keyboard('{Escape}')

      expect(dialog).not.toBeInTheDocument()
      expect(more).toHaveFocus()
    })

    it('keeps the question off paper, printed while it’s open', async () => {
      renderPage(CHILI)

      const dialog = await askToPrint()

      expect(
        dialog
          .getByRole('button', { name: 'Cancel' })
          .closest('[class~="print:hidden"]'),
      ).toBeInTheDocument()
    })
  })
})
