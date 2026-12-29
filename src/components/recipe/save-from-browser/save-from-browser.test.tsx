import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { signIn, useSession } from 'next-auth/react'
import { SaveFromBrowser } from './save-from-browser'
import { forgetCapture } from './use-captured-page'
import { NO_STEPS_ON_PAGE } from '@/constants'
import { useModals } from '@/hooks/use-modals'
import { readCapturedPage } from '@/utils/captured-page'

jest.mock('next-auth/react', () => ({
  signIn: jest.fn(),
  useSession: jest.fn(),
}))
const push = jest.fn()
jest.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))
jest.mock('@/utils/captured-page', () => ({ readCapturedPage: jest.fn() }))

const STORAGE_KEY = 'feast-planner:page-to-save'

const PAGE = {
  url: 'https://www.allrecipes.com/recipe/223042/chicken-parmesan/',
  html: '<title>Chicken Parmesan</title>',
  text: 'Chicken Parmesan',
}

// What the server sends for a recipe it read, and how the review opens it
const IMPORTED = {
  recipe: { title: 'Chicken Parmesan' },
  warnings: [NO_STEPS_ON_PAGE],
  found: true,
}
const REVIEWED = {
  ...IMPORTED,
  warnings: [{ part: 'steps', text: NO_STEPS_ON_PAGE }],
}

const openModal = jest.fn()

const reply = (status: number, body: unknown) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

function signedIn(status: 'authenticated' | 'unauthenticated') {
  jest.mocked(useSession).mockReturnValue({ status } as never)
}

// Opens /save as the bookmarklet does, with the page after the #
function sendPage(data = 'zipped-page') {
  globalThis.history.replaceState({}, '', `/save#${data}`)
}

beforeEach(() => {
  forgetCapture()
  globalThis.history.replaceState({}, '', '/save')
  jest.mocked(useModals).mockReturnValue({ openModal, closeModal: jest.fn() })
  jest.mocked(readCapturedPage).mockResolvedValue(PAGE)
  globalThis.fetch = jest.fn(() => reply(200, IMPORTED)) as never
  signedIn('authenticated')
})

afterEach(() => jest.restoreAllMocks())

describe('components/recipe/save-from-browser', () => {
  it('shows how to add the bookmarklet when no page was sent', async () => {
    render(<SaveFromBrowser />)

    expect(
      await screen.findByRole('heading', {
        name: 'Save recipes from any site',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Save to Feast Planner' }),
    ).toHaveAttribute('href', expect.stringMatching(/^javascript:/))
    expect(readCapturedPage).not.toHaveBeenCalled()
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('says when the page sent couldn’t be read', async () => {
    jest.mocked(readCapturedPage).mockResolvedValue(undefined as never)
    sendPage('garbled')
    render(<SaveFromBrowser />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That recipe page couldn’t be read.',
    )
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('asks to sign in first, keeping the page through it', async () => {
    signedIn('unauthenticated')
    sendPage()
    render(<SaveFromBrowser />)

    await userEvent.click(
      await screen.findByRole('button', { name: 'Sign in with Google' }),
    )

    expect(
      screen.getByText(
        'Sign in to save the recipe from allrecipes.com to your recipes.',
      ),
    ).toBeInTheDocument()
    expect(signIn).toHaveBeenCalledWith('google', { callbackUrl: '/save' })
    expect(sessionStorage.getItem(STORAGE_KEY)).toBe('zipped-page')
    // Out of the address bar, where it could be copied with the link
    expect(globalThis.location.hash).toBe('')
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('can’t sign in offline, saying why', async () => {
    jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    signedIn('unauthenticated')
    sendPage()
    render(<SaveFromBrowser />)

    const signInButton = await screen.findByRole('button', {
      name: 'Sign in with Google',
    })
    expect(signInButton).toBeDisabled()
    expect(signInButton).toHaveAccessibleDescription(
      'You’re offline. Try again once you’re connected.',
    )
  })

  it('reads the recipe once and opens it to review', async () => {
    sendPage()
    render(<SaveFromBrowser />)

    await waitFor(() => expect(openModal).toHaveBeenCalled())
    expect(readCapturedPage).toHaveBeenCalledWith('zipped-page')
    expect(globalThis.fetch).toHaveBeenCalledTimes(1)
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/recipe/import/page',
      expect.objectContaining({ method: 'POST', body: JSON.stringify(PAGE) }),
    )
    expect(openModal).toHaveBeenCalledWith('RecipeModal', {
      imported: REVIEWED,
      onSaved: expect.any(Function),
    })
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('goes to the recipe once it’s saved', async () => {
    sendPage()
    render(<SaveFromBrowser />)
    await waitFor(() => expect(openModal).toHaveBeenCalled())

    const [, { onSaved }] = openModal.mock.calls[0]
    onSaved({ id: 5 })

    expect(push).toHaveBeenCalledWith('/recipes/5')
  })

  it('opens the recipe again when its review was closed', async () => {
    sendPage()
    render(<SaveFromBrowser />)

    await userEvent.click(
      await screen.findByRole('button', { name: 'Review and save' }),
    )

    expect(screen.getByText('Chicken Parmesan')).toBeInTheDocument()
    expect(screen.getByText('From allrecipes.com')).toBeInTheDocument()
    expect(openModal).toHaveBeenCalledTimes(2)
    expect(globalThis.fetch).toHaveBeenCalledTimes(1)
  })

  it('reads a page kept from before signing in', async () => {
    sessionStorage.setItem(STORAGE_KEY, 'kept-page')
    render(<SaveFromBrowser />)

    await waitFor(() => expect(openModal).toHaveBeenCalled())
    expect(readCapturedPage).toHaveBeenCalledWith('kept-page')
  })

  it('says why the recipe couldn’t be read, and tries again', async () => {
    jest.mocked(globalThis.fetch).mockReturnValueOnce(
      reply(422, {
        error: 'FETCH_FAILED',
        message: 'That pin’s page is gone.',
      }) as never,
    )
    sendPage()
    render(<SaveFromBrowser />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That pin’s page is gone.',
    )
    expect(sessionStorage.getItem(STORAGE_KEY)).toBe('zipped-page')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    await waitFor(() => expect(openModal).toHaveBeenCalled())
    expect(globalThis.fetch).toHaveBeenCalledTimes(2)
  })

  it('asks to sign in again when the session ran out', async () => {
    jest.mocked(globalThis.fetch).mockReturnValueOnce(
      reply(401, {
        error: 'UNAUTHORIZED',
        message: 'Sign in to continue.',
      }) as never,
    )
    sendPage()
    render(<SaveFromBrowser />)

    expect(
      await screen.findByRole('button', { name: 'Sign in with Google' }),
    ).toBeInTheDocument()
    expect(openModal).not.toHaveBeenCalled()
  })

  it('says when Feast Planner can’t be reached', async () => {
    jest
      .mocked(globalThis.fetch)
      .mockRejectedValueOnce(new Error('offline') as never)
    sendPage()
    render(<SaveFromBrowser />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Feast Planner couldn’t be reached. Check your connection.',
    )
  })
})
