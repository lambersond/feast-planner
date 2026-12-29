import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { signIn, useSession } from 'next-auth/react'
import { RecipeFromAssistant } from './recipe-from-assistant'
import { forgetLink } from './use-recipe-from-assistant'
import { canReadLinks, readAssistantLink } from './utils'
import { useModals } from '@/hooks/use-modals'
import type { AssistantRecipe } from '@/schemas/assistant-recipe-schema'

jest.mock('next-auth/react', () => ({
  signIn: jest.fn(),
  useSession: jest.fn(),
}))
const push = jest.fn()
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  usePathname: () => '/from-assistant',
}))
jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))
jest.mock('./utils', () => ({
  ...jest.requireActual('./utils'),
  canReadLinks: jest.fn(),
  readAssistantLink: jest.fn(),
}))

const STORAGE_KEY = 'feast-planner:recipe-from-assistant'

const CHILI: AssistantRecipe = {
  title: 'Weeknight Chili',
  servings: 6,
  ingredients: [
    { amount: '1 lb', name: 'ground beef' },
    { amount: '1 can', name: 'kidney beans' },
  ],
  steps: [{ text: 'Brown the beef.' }, { text: 'Simmer with the beans.' }],
}
const SOUP: AssistantRecipe = {
  title: 'Tomato Soup',
  servings: 4,
  ingredients: [{ amount: '2 lbs', name: 'tomatoes' }],
  steps: [{ text: 'Roast, then blend.' }],
}

// What each link's data reads as: "garbled" reads as nothing
const LINKS: Record<string, AssistantRecipe> = {
  chili: CHILI,
  soup: SOUP,
  'no-steps': { ...CHILI, steps: [] },
  untitled: { ...SOUP, title: undefined },
}

const openModal = jest.fn()

function signedIn(status: 'authenticated' | 'unauthenticated') {
  jest.mocked(useSession).mockReturnValue({ status } as never)
}

// Opens the page as a link from an assistant does, with the recipe after #r=
function openLink(data: string) {
  globalThis.history.replaceState({}, '', `/from-assistant#r=${data}`)
}

const reviewed = () =>
  openModal.mock.calls.map(([, { imported }]) => imported.recipe.title)

beforeEach(() => {
  forgetLink()
  globalThis.history.replaceState({}, '', '/from-assistant')
  jest.mocked(useModals).mockReturnValue({ openModal, closeModal: jest.fn() })
  jest.mocked(canReadLinks).mockReturnValue(true)
  jest
    .mocked(readAssistantLink)
    .mockImplementation(data => Promise.resolve(LINKS[data]))
  signedIn('authenticated')
})

afterEach(() => jest.restoreAllMocks())

describe('components/recipe/recipe-from-assistant', () => {
  it('says what the page is for when no link was opened', async () => {
    render(<RecipeFromAssistant />)

    expect(
      await screen.findByRole('heading', { name: 'No recipe here' }),
    ).toBeInTheDocument()
    expect(readAssistantLink).not.toHaveBeenCalled()
  })

  it.each([
    ['didn’t come through whole', 'garbled'],
    ['holds a recipe without steps', 'no-steps'],
  ])('says a link that %s is damaged', async (_, data) => {
    openLink(data)
    render(<RecipeFromAssistant />)

    expect(
      await screen.findByRole('heading', {
        name: 'This link didn’t come through whole',
      }),
    ).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ask your assistant to send the recipe to Feast Planner again',
    )
    expect(openModal).not.toHaveBeenCalled()
  })

  it('says when the browser can’t unzip the link', async () => {
    jest.mocked(canReadLinks).mockReturnValue(false)
    openLink('chili')
    render(<RecipeFromAssistant />)

    expect(
      await screen.findByRole('heading', {
        name: 'This browser can’t open it',
      }),
    ).toBeInTheDocument()
    expect(readAssistantLink).not.toHaveBeenCalled()
  })

  it('shows the recipe to someone signed out, keeping it through signing in', async () => {
    signedIn('unauthenticated')
    openLink('chili')
    render(<RecipeFromAssistant />)

    expect(
      await screen.findByRole('heading', { name: 'Weeknight Chili' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Serves 6 · 2 ingredients · 2 steps'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Nothing’s saved until you check it and tap Save.'),
    ).toBeInTheDocument()
    expect(
      screen.queryByText('After you sign in, tap the link in your chat again.'),
    ).not.toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: 'Sign in with Google' }),
    )

    // Back to the page without the recipe, which the sign-in cookie can't hold
    expect(signIn).toHaveBeenCalledWith('google', {
      callbackUrl: '/from-assistant',
    })
    expect(sessionStorage.getItem(STORAGE_KEY)).toBe('chili')
    // Still in the address bar, to open in another browser if signing in fails
    expect(globalThis.location.hash).toBe('#r=chili')
    expect(openModal).not.toHaveBeenCalled()
  })

  it('waits to know whether someone’s signed in', async () => {
    jest.mocked(useSession).mockReturnValue({ status: 'loading' } as never)
    openLink('chili')
    render(<RecipeFromAssistant />)

    // Once the link is read
    await act(() => Promise.resolve())

    expect(readAssistantLink).toHaveBeenCalledWith('chili')
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })

  it('calls a recipe without a title an untitled one', async () => {
    signedIn('unauthenticated')
    openLink('untitled')
    render(<RecipeFromAssistant />)

    expect(
      await screen.findByRole('heading', { name: 'Untitled recipe' }),
    ).toBeInTheDocument()
  })

  it('asks to tap the link again after signing in when the tab can’t keep it', async () => {
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    signedIn('unauthenticated')
    openLink('chili')
    render(<RecipeFromAssistant />)

    expect(
      await screen.findByText(
        'After you sign in, tap the link in your chat again.',
      ),
    ).toBeInTheDocument()
  })

  it('opens the review once for someone signed in, out of the address bar', async () => {
    openLink('chili')
    const { rerender } = render(<RecipeFromAssistant />)

    await waitFor(() => expect(openModal).toHaveBeenCalled())
    rerender(<RecipeFromAssistant />)

    expect(openModal).toHaveBeenCalledTimes(1)
    expect(openModal).toHaveBeenCalledWith('RecipeModal', {
      imported: expect.objectContaining({ readFrom: 'assistant' }),
      onSaved: expect.any(Function),
    })
    expect(globalThis.location.hash).toBe('')
    expect(globalThis.location.pathname).toBe('/from-assistant')
  })

  it('opens the review again when it was closed', async () => {
    openLink('chili')
    render(<RecipeFromAssistant />)

    await userEvent.click(
      await screen.findByRole('button', { name: 'Review and save' }),
    )

    expect(reviewed()).toEqual(['Weeknight Chili', 'Weeknight Chili'])
    expect(
      screen.queryByRole('button', { name: 'Sign in with Google' }),
    ).not.toBeInTheDocument()
  })

  it('reads another link opened in the tab, opening its review once', async () => {
    openLink('chili')
    render(<RecipeFromAssistant />)
    await waitFor(() => expect(openModal).toHaveBeenCalled())

    openLink('soup')
    act(() => {
      globalThis.dispatchEvent(new HashChangeEvent('hashchange'))
    })

    expect(
      await screen.findByRole('heading', { name: 'Tomato Soup' }),
    ).toBeInTheDocument()
    expect(reviewed()).toEqual(['Weeknight Chili', 'Tomato Soup'])
    expect(sessionStorage.getItem(STORAGE_KEY)).toBe('soup')
    expect(globalThis.location.hash).toBe('')
  })

  it('goes to the recipe once it’s saved, forgetting the link', async () => {
    openLink('chili')
    render(<RecipeFromAssistant />)
    await waitFor(() => expect(openModal).toHaveBeenCalled())

    const [, { onSaved }] = openModal.mock.calls[0]
    onSaved({ id: 7 })

    expect(push).toHaveBeenCalledWith('/recipes/7')
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('opens the recipe kept from before signing in', async () => {
    sessionStorage.setItem(STORAGE_KEY, 'chili')
    render(<RecipeFromAssistant />)

    await waitFor(() => expect(openModal).toHaveBeenCalled())
    expect(readAssistantLink).toHaveBeenCalledWith('chili')
    expect(reviewed()).toEqual(['Weeknight Chili'])
  })
})
