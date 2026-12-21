import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { signIn } from 'next-auth/react'
import { SignInToAdd } from './sign-in-to-add'

const TOKEN = 'a'.repeat(43)

jest.mock('next-auth/react', () => ({ signIn: jest.fn() }))
jest.mock('next/navigation', () => ({
  usePathname: () => `/share/${'a'.repeat(43)}`,
}))

afterEach(() => jest.restoreAllMocks())

describe('components/recipe/sign-in-to-add', () => {
  it('signs in with Google, coming back to the page', async () => {
    render(<SignInToAdd />)

    expect(
      screen.getByText('Sign in to add it to your recipes.'),
    ).toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: 'Sign in with Google' }),
    )

    expect(signIn).toHaveBeenCalledWith('google', {
      callbackUrl: `/share/${TOKEN}`,
    })
  })

  it('can’t sign in offline, saying why', () => {
    jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    render(<SignInToAdd />)

    const signInButton = screen.getByRole('button', {
      name: 'Sign in with Google',
    })
    expect(signInButton).toBeDisabled()
    expect(signInButton).toHaveAccessibleDescription(
      'You’re offline. Try again once you’re connected.',
    )
  })
})
