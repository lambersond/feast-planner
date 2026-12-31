import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RecipeDetails } from './recipe-details'
import { ModalProvider } from '@/components/modals/modal-provider'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { shrinkPhoto } from '@/utils/shrink-photo'
import type { RecipeDetail, YourSwapsView } from '@/schemas/types'

jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
jest.mock('next-auth/react', () => ({
  useSession: () => ({ data: { user: { id: 1 } } }),
}))
// Browsers shrink photos with a canvas, which jsdom doesn't have
jest.mock('@/utils/shrink-photo', () => ({
  ...jest.requireActual('@/utils/shrink-photo'),
  shrinkPhoto: jest.fn(),
}))

const PHOTO_URL =
  'https://store.public.blob.vercel-storage.com/recipe-photos/photo-a1b2.jpg'

const RECIPE: RecipeDetail = {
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
  tags: ['soup'],
  ingredients: [{ quantity: '1', name: 'tomato' }],
  steps: [{ text: 'Cook.' }],
  public: false,
  editAs: 'maker',
}
const WITH_PHOTO = { ...RECIPE, imageUrl: PHOTO_URL }

type Reply = [status: number, body: unknown]

// Each request waits to be answered, to see what's offered meanwhile
function holdRequests() {
  const waiting: ((answer: Reply) => void)[] = []
  globalThis.fetch = jest.fn(
    () =>
      new Promise(resolve => {
        waiting.push(([status, body]) =>
          resolve({
            ok: status < 400,
            status,
            json: () => Promise.resolve(body),
          }),
        )
      }),
  ) as never
  return (...next: Reply) =>
    act(async () => {
      waiting.shift()?.(next)
    })
}

// The Swap ideas panel under the recipe's ingredients
const ideas = () => within(screen.getByRole('region', { name: 'Swap ideas' }))

function renderPage(recipe = RECIPE) {
  const page = (shown: RecipeDetail) => (
    <ModalProvider>
      <RecipesProvider>
        <RecipeDetails recipe={shown} isAuthor signedIn />
      </RecipesProvider>
    </ModalProvider>
  )
  const result = render(page(recipe))
  // As router.refresh() does once the server has the photo
  const pageShows = (shown: RecipeDetail) => result.rerender(page(shown))
  return { ...result, pageShows }
}

function choosePhoto() {
  const input = screen.getByLabelText('Choose a photo for the recipe')
  Object.defineProperty(input, 'files', {
    configurable: true,
    value: [new File(['photo'], 'soup.jpg', { type: 'image/jpeg' })],
  })
  fireEvent.change(input)
}

const button = (name: string) => screen.getByRole('button', { name })

// The Edit in the More menu on phones, with the menu open
async function menuEdit() {
  await userEvent.click(button('More for this recipe'))
  return within(screen.getByRole('dialog')).getByRole('button', {
    name: 'Edit',
  })
}

// A browser that can keep the screen on, with the lock it gives
function canKeepScreenOn() {
  const lock = Object.assign(new EventTarget(), {
    released: false,
    release: jest.fn(async () => {}),
  })
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true,
    value: { request: jest.fn(async () => lock) },
  })
  return lock
}

beforeEach(() => {
  jest.mocked(shrinkPhoto).mockResolvedValue({
    type: 'image/jpeg',
    data: '/9j/4A==',
    preview: 'data:image/jpeg;base64,/9j/4A==',
  })
})

afterEach(() => {
  delete (navigator as { wakeLock?: unknown }).wakeLock
})

// As someone else in the household sees Sam's recipe
function renderMembers(recipe: RecipeDetail) {
  render(
    <ModalProvider>
      <RecipesProvider>
        <RecipeDetails recipe={recipe} isAuthor={false} signedIn />
      </RecipesProvider>
    </ModalProvider>,
  )
}

describe('components/recipe/recipe-details', () => {
  it('lets a member edit, and add a photo to, the recipe someone in their household made, saying whose it is', () => {
    renderMembers({ ...RECIPE, authorId: 2, addedBy: 'Sam', editAs: 'member' })

    const title = screen.getByRole('heading', { name: 'Tomato Soup', level: 1 })
    expect(title.nextElementSibling).toHaveTextContent(/^Sam’s recipe$/)
    expect(button('Edit')).toBeEnabled()
    expect(
      screen.getByLabelText('Choose a photo for the recipe'),
    ).toBeInTheDocument()
    // Deleting it, and making it public or private, are for Sam
    expect(
      screen.queryByRole('button', { name: 'Delete' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('Private')).not.toBeInTheDocument()
  })

  it('leaves a recipe a member only saved to its maker outside the household', async () => {
    renderMembers({ ...RECIPE, authorId: 3, addedBy: 'Sam', editAs: undefined })

    for (const action of ['Edit', 'Delete']) {
      expect(
        screen.queryByRole('button', { name: action }),
      ).not.toBeInTheDocument()
    }
    expect(
      screen.queryByLabelText('Choose a photo for the recipe'),
    ).not.toBeInTheDocument()
    // Printing it is all the More menu has for them
    await userEvent.click(button('More for this recipe'))
    expect(
      within(screen.getByRole('dialog'))
        .getAllByRole('button')
        .map(item => item.textContent),
    ).toEqual(['Print'])
  })

  it('says who shared a copy someone added from their link', () => {
    renderPage({ ...RECIPE, sharedBy: 'Sam' })

    const title = screen.getByRole('heading', { name: 'Tomato Soup', level: 1 })
    expect(title.nextElementSibling).toHaveTextContent(/^Shared by Sam$/)
  })

  it('says nothing of whose the person’s own recipe is', () => {
    renderPage({ ...RECIPE, addedBy: '' })

    expect(screen.queryByText(/’s recipe$/)).not.toBeInTheDocument()
    expect(button('Edit')).toBeInTheDocument()
  })

  describe('swap ideas', () => {
    // What the soup needs, with no swap kept for it
    const NEEDS: YourSwapsView = {
      household: false,
      needs: [{ match: 'tomato', name: 'Tomato' }],
      byLine: [[]],
      gone: [],
    }
    function renderSwaps(yourSwaps?: YourSwapsView) {
      render(
        <ModalProvider>
          <RecipesProvider>
            <RecipeDetails
              recipe={RECIPE}
              isAuthor
              signedIn
              yourSwaps={yourSwaps}
            />
          </RecipesProvider>
        </ModalProvider>,
      )
    }

    it('are offered after Your swaps, on a recipe that needs something', () => {
      renderSwaps(NEEDS)

      const yours = screen.getByRole('region', { name: 'Your swaps' })
      const ideas = screen.getByRole('region', { name: 'Swap ideas' })
      expect(yours.compareDocumentPosition(ideas)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      )
    })

    it('start again once an edit changes the recipe’s lines', async () => {
      globalThis.fetch = jest.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({
              ideas: [{ line: 0, use: 'Passata', insteadOf: 'tomato' }],
              cut: false,
            }),
        }),
      ) as never
      const page = (recipe: RecipeDetail) => (
        <ModalProvider>
          <RecipesProvider>
            <RecipeDetails
              recipe={recipe}
              isAuthor
              signedIn
              yourSwaps={NEEDS}
            />
          </RecipesProvider>
        </ModalProvider>
      )
      const { rerender } = render(page(RECIPE))
      await userEvent.click(ideas().getByRole('button', { name: 'Healthier' }))
      expect(await ideas().findByText('Passata for tomato')).toBeVisible()

      // As router.refresh() shows the recipe once an edit's saved
      rerender(
        page({
          ...RECIPE,
          ingredients: [
            { quantity: '1', name: 'onion' },
            { quantity: '1', name: 'tomato' },
          ],
        }),
      )
      expect(ideas().queryByRole('list')).not.toBeInTheDocument()
      await userEvent.click(ideas().getByRole('button', { name: 'Healthier' }))
      expect(fetch).toHaveBeenCalledTimes(2)
    })

    it.each<[string, YourSwapsView | undefined]>([
      [
        'on a recipe that needs nothing, though swaps are kept for it',
        { ...NEEDS, needs: [], gone: [{ name: 'Tomato', use: 'Passata' }] },
      ],
      ['without the kitchen’s swaps, as for someone signed out', undefined],
    ])('aren’t offered %s', (_case, yourSwaps) => {
      renderSwaps(yourSwaps)

      expect(
        screen.queryByRole('region', { name: 'Swap ideas' }),
      ).not.toBeInTheDocument()
    })
  })

  // The form would open without the photo, and saving it would take it off
  it('offers Edit only once the page shows the photo being added', async () => {
    const answer = holdRequests()
    const { pageShows } = renderPage()

    choosePhoto()
    await screen.findByText('Saving photo…', { selector: 'span' })

    expect(button('Edit')).toBeDisabled()
    expect(await menuEdit()).toBeDisabled()
    await userEvent.keyboard('{Escape}')

    await answer(201, { url: PHOTO_URL })
    expect(button('Edit')).toBeDisabled()
    await answer(200, WITH_PHOTO)
    // Saved, but the page hasn't the photo yet, nor would the form
    expect(button('Edit')).toBeDisabled()

    pageShows(WITH_PHOTO)

    expect(await menuEdit()).toBeEnabled()
    await userEvent.keyboard('{Escape}')
    await userEvent.click(button('Edit'))
    expect(
      await screen.findByRole('button', { name: 'Remove photo' }),
    ).toBeInTheDocument()
  })

  it('offers Edit again when a photo isn’t added', async () => {
    const answer = holdRequests()
    renderPage()

    choosePhoto()
    await screen.findByText('Saving photo…', { selector: 'span' })
    await answer(503, { message: 'Photos can’t be added right now.' })

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Photos can’t be added right now.',
    )
    expect(button('Edit')).toBeEnabled()
  })

  it('keeps the screen on in Cooking mode, until another recipe shows', async () => {
    const lock = canKeepScreenOn()
    const { pageShows } = renderPage()

    await userEvent.click(button('Cooking mode'))
    expect(
      await screen.findByRole('button', {
        name: 'Cooking mode on',
        pressed: true,
      }),
    ).toBeInTheDocument()

    pageShows({ ...RECIPE, id: 10, title: 'Leek Soup' })

    expect(lock.release).toHaveBeenCalled()
    expect(button('Cooking mode')).toHaveAttribute('aria-pressed', 'false')
  })
})
