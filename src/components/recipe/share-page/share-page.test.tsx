import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRouter } from 'next/navigation'
import { signIn } from 'next-auth/react'
import { SharePage } from './share-page'
import { useDataApis } from '@/hooks/use-recipes'
import type { SharedRecipe, ShareViewer } from '@/schemas/types'

jest.mock('next-auth/react', () => ({ signIn: jest.fn() }))
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
  usePathname: () => `/share/${'a'.repeat(43)}`,
}))
jest.mock('@/hooks/use-recipes', () => ({ useDataApis: jest.fn() }))

const TOKEN = 'a'.repeat(43)
const push = jest.fn()
const refresh = jest.fn()
const refreshRecipes = jest.fn()

const SHARED: SharedRecipe = {
  title: 'Tomato Soup',
  description: 'Bright and quick.',
  sourceUrl: 'https://soup.example.com/tomato',
  sourceName: 'Soup Site',
  imageUrl: '',
  prepTime: 10,
  cookTime: 30,
  totalTime: 40,
  servings: 4,
  calories: 0,
  tags: ['soup'],
  ingredients: [{ quantity: '2 lbs', name: 'tomatoes' }],
  steps: [{ text: 'Roast, then blend.' }],
  sharedBy: 'Sam',
}

const renderShare = (viewer: ShareViewer) =>
  render(
    <SharePage
      view={{ status: 'open', recipe: SHARED, viewer }}
      token={TOKEN}
    />,
  )

function api(status: number, body: unknown) {
  globalThis.fetch = jest.fn(() =>
    Promise.resolve({
      ok: status < 400,
      status,
      json: () => Promise.resolve(body),
    }),
  ) as never
}

beforeEach(() => {
  jest.mocked(useRouter).mockReturnValue({ push, refresh } as never)
  jest.mocked(useDataApis).mockReturnValue({ refreshRecipes } as never)
})

afterEach(() => jest.restoreAllMocks())

describe('components/recipe/share-page', () => {
  it('shows the recipe read only, saying who shared it', () => {
    renderShare({ is: 'new' })

    const title = screen.getByRole('heading', { name: 'Tomato Soup', level: 1 })
    expect(title.nextElementSibling).toHaveTextContent(/^Shared by Sam$/)
    expect(screen.getByRole('link', { name: 'Soup Site' })).toHaveAttribute(
      'href',
      'https://soup.example.com/tomato',
    )
    expect(screen.getAllByText('tomatoes')[0]).toBeInTheDocument()
    expect(screen.getAllByText('Roast, then blend.')[0]).toBeInTheDocument()
    for (const action of ['Edit', 'Delete', 'Add to plan', 'Share']) {
      expect(
        screen.queryByRole('button', { name: action }),
      ).not.toBeInTheDocument()
    }
  })

  it('adds a copy to the person’s recipes, then opens it', async () => {
    api(201, { id: 55 })
    renderShare({ is: 'new' })

    await userEvent.click(
      screen.getByRole('button', { name: 'Add to my recipes' }),
    )

    expect(globalThis.fetch).toHaveBeenCalledWith(`/api/share/${TOKEN}`, {
      method: 'POST',
      credentials: 'include',
    })
    expect(push).toHaveBeenCalledWith('/recipes/55')
    expect(refreshRecipes).toHaveBeenCalled()
  })

  it('says why a copy couldn’t be added, as when the link was just turned off', async () => {
    api(404, { message: 'This link has expired or was turned off.' })
    renderShare({ is: 'new' })

    await userEvent.click(
      screen.getByRole('button', { name: 'Add to my recipes' }),
    )

    expect(
      await screen.findByText('This link has expired or was turned off.'),
    ).toBeInTheDocument()
    expect(push).not.toHaveBeenCalled()
    expect(
      screen.getByRole('button', { name: 'Add to my recipes' }),
    ).toBeEnabled()
  })

  it('asks someone signed out to sign in, coming back to the link', async () => {
    renderShare({ is: 'signed-out' })

    expect(
      screen.getByText('Sign in to add it to your recipes.'),
    ).toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: 'Sign in with Google' }),
    )

    expect(signIn).toHaveBeenCalledWith('google', {
      callbackUrl: `/share/${TOKEN}`,
    })
    expect(
      screen.queryByRole('button', { name: 'Add to my recipes' }),
    ).not.toBeInTheDocument()
  })

  it('can’t sign in offline, saying why', () => {
    jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    renderShare({ is: 'signed-out' })

    const signInButton = screen.getByRole('button', {
      name: 'Sign in with Google',
    })
    expect(signInButton).toBeDisabled()
    expect(signInButton).toHaveAccessibleDescription(
      'You’re offline. Try again once you’re connected.',
    )
  })

  it('points someone who added it already to their copy, adding no other', () => {
    renderShare({ is: 'added', copyId: 54 })

    expect(screen.getByText('You added this recipe.')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Open your copy' }),
    ).toHaveAttribute('href', '/recipes/54')
    expect(
      screen.queryByRole('button', { name: 'Add to my recipes' }),
    ).not.toBeInTheDocument()
  })

  it('tells whoever shared it so, with nothing to add, and lets them stop it there', async () => {
    api(200, { ok: true })
    renderShare({ is: 'sharer' })

    expect(screen.getByText('You shared this link.')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Add to my recipes' }),
    ).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Stop sharing' }))

    expect(globalThis.fetch).toHaveBeenCalledWith(`/api/share/${TOKEN}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    // Shown again, as turned off
    expect(refresh).toHaveBeenCalled()
  })

  it('says a link that’s gone has expired or was turned off, showing nothing of it', () => {
    render(<SharePage view={{ status: 'gone' }} token={TOKEN} />)

    expect(
      screen.getByRole('heading', {
        name: 'This link has expired or was turned off.',
      }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Tomato Soup')).not.toBeInTheDocument()
  })
})
