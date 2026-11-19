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
import { useRouter } from 'next/navigation'
import { RecipePhoto } from './recipe-photo'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { useDataApis, useRecipes } from '@/hooks/use-recipes'
import { PhotoError, RECIPE_PHOTO, shrinkPhoto } from '@/utils/shrink-photo'
import type { RecipeDetail } from '@/schemas/types'
import type { ShrunkPhoto } from '@/utils/types'

jest.mock('next/navigation', () => ({ useRouter: jest.fn() }))
// Browsers shrink photos with a canvas, which jsdom doesn't have
jest.mock('@/utils/shrink-photo', () => ({
  ...jest.requireActual('@/utils/shrink-photo'),
  shrinkPhoto: jest.fn(),
}))

const PHOTO_URL =
  'https://store.public.blob.vercel-storage.com/recipe-photos/photo-a1b2.jpg'
const PREVIEW = 'data:image/jpeg;base64,/9j/4A=='
const SHRUNK: ShrunkPhoto = {
  type: 'image/jpeg',
  data: '/9j/4A==',
  preview: PREVIEW,
}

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
  ingredients: [],
  steps: [],
  public: false,
}
const WITH_PHOTO = { ...RECIPE, imageUrl: PHOTO_URL }

const refresh = jest.fn()

type Reply = [status: number, body: unknown]

const reply = ([status, body]: Reply) => ({
  ok: status < 400,
  status,
  json: () => Promise.resolve(body),
})

// One reply for each request in turn: the photo's, then putting it on
function mockFetches(...replies: Reply[]) {
  const fetchMock = jest.fn()
  for (const answer of replies) fetchMock.mockResolvedValueOnce(reply(answer))
  globalThis.fetch = fetchMock
  return fetchMock
}

// Each request waits to be answered, to see what's shown meanwhile
function holdRequests() {
  const waiting: ((answer: Reply) => void)[] = []
  const fetchMock = jest.fn(
    () =>
      new Promise(resolve => {
        waiting.push(answer => resolve(reply(answer)))
      }),
  )
  globalThis.fetch = fetchMock as never
  const answer = (...next: Reply) =>
    act(async () => {
      waiting.shift()?.(next)
    })
  return { fetchMock, answer }
}

const sent = (fetchMock: jest.Mock) =>
  fetchMock.mock.calls.map(([url, init]) => `${init.method} ${url}`)

function renderPhoto(imageUrl = '', canEdit = true) {
  const result = render(
    <RecipePhoto recipeId={9} imageUrl={imageUrl} canEdit={canEdit} />,
  )
  // As the page does once the server has the photo
  const pageShows = (url: string) =>
    result.rerender(
      <RecipePhoto recipeId={9} imageUrl={url} canEdit={canEdit} />,
    )
  return { ...result, pageShows }
}

// As a browser does once a photo's taken or chosen: the hidden input changes,
// and focus stays where it was. userEvent.upload focuses the input instead.
function changePhoto(label = 'Choose a photo for the recipe') {
  const input = screen.getByLabelText(label)
  Object.defineProperty(input, 'files', {
    configurable: true,
    value: [new File(['photo'], 'soup.jpg', { type: 'image/jpeg' })],
  })
  fireEvent.change(input)
}

// Picks a photo with Choose a photo, which keeps focus as browsers do
function choosePhoto() {
  button('Choose a photo').focus()
  changePhoto()
}

const button = (name: string) => screen.getByRole('button', { name })
const frame = () => screen.getByRole('group', { name: 'Photo' })
const picked = () => screen.queryByRole('img', { name: 'The photo you picked' })
// The page's own photo, which the title beside it names
const pagePhotos = () => screen.queryAllByRole('presentation')
const status = () => document.querySelector('[aria-live="polite"]')
const optimized = (url: string) =>
  expect.stringContaining(encodeURIComponent(url))

// The recipe list, with the recipe in it as it was before its photo
function Seed(): ReactNode {
  const { setRecipes } = useDataApis()
  useEffect(() => {
    setRecipes([RECIPE])
  }, [setRecipes])
  return
}

function List() {
  const recipes = useRecipes()
  return <p>{recipes.map(({ imageUrl }) => imageUrl || 'No photo')}</p>
}

beforeEach(() => {
  jest.mocked(useRouter).mockReturnValue({ refresh } as never)
  jest.mocked(shrinkPhoto).mockResolvedValue(SHRUNK)
})

describe('components/recipe/recipe-details/recipe-photo', () => {
  it('shows the recipe’s photo to anyone, with nothing to add', () => {
    renderPhoto(PHOTO_URL, false)

    expect(pagePhotos()).toHaveLength(1)
    expect(pagePhotos()[0]).toHaveAttribute('src', optimized(PHOTO_URL))
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(
      screen.queryByLabelText('Choose a photo for the recipe'),
    ).not.toBeInTheDocument()
  })

  it('shows nothing to anyone who can’t edit the recipe when there’s no photo', () => {
    const { container } = renderPhoto('', false)

    expect(container).toBeEmptyDOMElement()
  })

  it('offers the author Take a photo on phones, or Choose a photo, where the photo would be', () => {
    renderPhoto()

    expect(
      within(frame()).getByText('Add a photo of your dish'),
    ).toBeInTheDocument()
    expect(button('Take a photo')).toHaveClass('not-pointer-coarse:hidden')
    expect(
      screen.getByLabelText('Take a photo for the recipe'),
    ).toHaveAttribute('capture', 'environment')
    expect(button('Choose a photo')).toBeInTheDocument()
  })

  it('offers the author nothing to add once there’s a photo, as Edit changes it', () => {
    renderPhoto(PHOTO_URL)

    expect(pagePhotos()[0]).toHaveAttribute('src', optimized(PHOTO_URL))
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('group', { name: 'Photo' }),
    ).not.toBeInTheDocument()
  })

  it('says it’s getting a big photo ready first', async () => {
    let finish: ((photo: ShrunkPhoto) => void) | undefined
    jest.mocked(shrinkPhoto).mockImplementation(
      () =>
        new Promise(resolve => {
          finish = resolve
        }),
    )
    const { fetchMock } = holdRequests()
    renderPhoto()

    choosePhoto()

    expect(status()).toHaveTextContent('Getting the photo ready…')
    expect(button('Choose a photo')).toBeDisabled()
    expect(button('Take a photo')).toBeDisabled()
    expect(fetchMock).not.toHaveBeenCalled()
    await act(async () => finish?.(SHRUNK))
    expect(status()).toHaveTextContent('Saving photo…')
  })

  it('shows the photo straight away as it’s saved, then puts it on the recipe', async () => {
    const { fetchMock, answer } = holdRequests()
    const { pageShows } = renderPhoto()

    choosePhoto()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    expect(shrinkPhoto).toHaveBeenCalledWith(expect.any(File), RECIPE_PHOTO)
    expect(picked()).toHaveAttribute('src', PREVIEW)
    expect(
      screen.getByText('Saving photo…', { selector: 'span' }),
    ).toBeVisible()
    expect(status()).toHaveTextContent('Saving photo…')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    const [url, upload] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ]
    expect(url).toBe('/api/recipe/photo')
    expect(upload).toMatchObject({
      method: 'POST',
      headers: { 'content-type': 'image/jpeg' },
    })

    await answer(201, { url: PHOTO_URL })

    // Only the photo goes, not the rest of the recipe
    expect(sent(fetchMock)).toEqual([
      'POST /api/recipe/photo',
      'PUT /api/recipe/9/photo',
    ])
    const [, attach] = fetchMock.mock.calls[1] as unknown as [
      string,
      RequestInit,
    ]
    expect(JSON.parse(String(attach.body))).toEqual({ url: PHOTO_URL })
    expect(refresh).not.toHaveBeenCalled()

    await answer(200, WITH_PHOTO)

    expect(status()).toHaveTextContent('Photo saved.')
    expect(refresh).toHaveBeenCalled()
    pageShows(PHOTO_URL)
    // The kept copy, over the photo picked while it loads
    expect(pagePhotos().map(photo => photo.getAttribute('src'))).toEqual([
      PREVIEW,
      optimized(PHOTO_URL),
    ])
    expect(screen.queryByText('Saving photo…', { selector: 'span' })).toBeNull()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('keeps focus on the photo while it’s saved, and once it is', async () => {
    const { fetchMock, answer } = holdRequests()
    const { pageShows } = renderPhoto()
    const photoFrame = frame()

    choosePhoto()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    // Choose a photo has gone, so focus is on the photo
    expect(photoFrame).toHaveFocus()
    await answer(201, { url: PHOTO_URL })
    await answer(200, WITH_PHOTO)
    pageShows(PHOTO_URL)
    expect(photoFrame).toHaveFocus()
  })

  it('shows the recipe as saved in the recipe list too', async () => {
    mockFetches([201, { url: PHOTO_URL }], [200, WITH_PHOTO])
    render(
      <RecipesProvider>
        <Seed />
        <List />
        <RecipePhoto recipeId={9} imageUrl='' canEdit />
      </RecipesProvider>,
    )
    expect(screen.getByText('No photo')).toBeInTheDocument()

    choosePhoto()

    expect(await screen.findByText(PHOTO_URL)).toBeInTheDocument()
  })

  it('says why a photo wasn’t added, with the recipe as it was, and tries again', async () => {
    const fetchMock = mockFetches(
      [
        429,
        { message: 'You can add up to 20 photos a day. Try again tomorrow.' },
      ],
      [201, { url: PHOTO_URL }],
      [200, WITH_PHOTO],
    )
    renderPhoto()

    choosePhoto()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(
      'You can add up to 20 photos a day. Try again tomorrow.',
    )
    // Positioned, so it shows over the photo picked rather than under it.
    // jsdom lays nothing out, so it's the class that's checked
    expect(
      [...frame().children].find(child => child.contains(alert)),
    ).toHaveClass('relative')
    expect(sent(fetchMock)).toEqual(['POST /api/recipe/photo'])
    expect(refresh).not.toHaveBeenCalled()
    expect(picked()).toHaveAttribute('src', PREVIEW)
    expect(button('Try again')).toHaveFocus()
    expect(button('Choose another')).toBeInTheDocument()

    await userEvent.click(button('Try again'))

    await waitFor(() => expect(status()).toHaveTextContent('Photo saved.'))
    expect(sent(fetchMock)).toEqual([
      'POST /api/recipe/photo',
      'POST /api/recipe/photo',
      'PUT /api/recipe/9/photo',
    ])
    expect(refresh).toHaveBeenCalled()
  })

  it('tries putting the photo on again without sending it again', async () => {
    const fetchMock = mockFetches(
      [201, { url: PHOTO_URL }],
      [500, {}],
      [200, WITH_PHOTO],
    )
    renderPhoto()

    choosePhoto()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The photo couldn’t be added. Try again.',
    )
    await userEvent.click(button('Try again'))

    await waitFor(() => expect(status()).toHaveTextContent('Photo saved.'))
    expect(sent(fetchMock)).toEqual([
      'POST /api/recipe/photo',
      'PUT /api/recipe/9/photo',
      'PUT /api/recipe/9/photo',
    ])
  })

  it('sends the photo afresh when the recipe can’t take the one sent', async () => {
    const taken =
      'https://store.public.blob.vercel-storage.com/recipe-photos/photo-z9.jpg'
    const fetchMock = mockFetches(
      [201, { url: taken }],
      [
        422,
        {
          message:
            'That photo can’t be added to this recipe. Try adding it again.',
        },
      ],
      [201, { url: PHOTO_URL }],
      [200, WITH_PHOTO],
    )
    renderPhoto()

    choosePhoto()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That photo can’t be added to this recipe. Try adding it again.',
    )
    await userEvent.click(button('Try again'))

    await waitFor(() => expect(status()).toHaveTextContent('Photo saved.'))
    expect(sent(fetchMock)).toEqual([
      'POST /api/recipe/photo',
      'PUT /api/recipe/9/photo',
      'POST /api/recipe/photo',
      'PUT /api/recipe/9/photo',
    ])
    expect(JSON.parse(fetchMock.mock.calls[3][1].body)).toEqual({
      url: PHOTO_URL,
    })
  })

  it('offers to choose another photo instead', async () => {
    const fetchMock = mockFetches(
      [503, { message: 'Photos can’t be added right now.' }],
      [201, { url: PHOTO_URL }],
      [200, WITH_PHOTO],
    )
    renderPhoto()
    choosePhoto()
    await screen.findByRole('alert')
    const opened = jest.spyOn(HTMLInputElement.prototype, 'click')

    await userEvent.click(button('Choose another'))
    expect(opened.mock.contexts).toEqual([
      screen.getByLabelText('Choose a photo for the recipe'),
    ])
    opened.mockRestore()
    const another = { ...SHRUNK, preview: 'data:image/jpeg;base64,/9j/4B==' }
    jest.mocked(shrinkPhoto).mockResolvedValue(another)
    changePhoto()

    await waitFor(() => expect(status()).toHaveTextContent('Photo saved.'))
    expect(picked()).toHaveAttribute('src', another.preview)
    expect(sent(fetchMock)).toHaveLength(3)
  })

  it('says when a photo can’t be opened, sending nothing', async () => {
    const fetchMock = mockFetches()
    jest
      .mocked(shrinkPhoto)
      .mockRejectedValue(
        new PhotoError(
          'That photo couldn’t be opened. Try a JPEG or PNG photo.',
        ),
      )
    renderPhoto()

    choosePhoto()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That photo couldn’t be opened. Try a JPEG or PNG photo.',
    )
    expect(fetchMock).not.toHaveBeenCalled()
    expect(picked()).not.toBeInTheDocument()
    expect(button('Take a photo')).toBeEnabled()
    expect(button('Choose a photo')).toHaveFocus()
  })

  it('says it’s offline when the photo can’t be sent for want of a connection', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new TypeError('Offline'))
    renderPhoto()

    choosePhoto()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You’re offline. Try again once you’re connected.',
    )
    expect(button('Try again')).toBeInTheDocument()
  })

  it('leaves focus where the person moved it while the photo was sent', async () => {
    const { fetchMock, answer } = holdRequests()
    render(
      <>
        <button type='button'>Edit</button>
        <RecipePhoto recipeId={9} imageUrl='' canEdit />
      </>,
    )
    choosePhoto()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    button('Edit').focus()
    await answer(503, { message: 'Photos can’t be added right now.' })

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(button('Edit')).toHaveFocus()
  })

  it('offers to add a photo again once it’s removed in the edit form', async () => {
    mockFetches([201, { url: PHOTO_URL }], [200, WITH_PHOTO])
    const { pageShows } = renderPhoto()
    choosePhoto()
    await waitFor(() => expect(status()).toHaveTextContent('Photo saved.'))
    pageShows(PHOTO_URL)

    pageShows('')

    expect(screen.getByText('Add a photo of your dish')).toBeInTheDocument()
    expect(picked()).not.toBeInTheDocument()
    expect(pagePhotos()).toHaveLength(0)
  })
})
