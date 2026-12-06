import { render, screen } from '@testing-library/react'
import { useSession } from 'next-auth/react'
import { ResponsiveAppBar } from './responsive-app-bar'

jest.mock('next-auth/react', () => ({
  signIn: jest.fn(),
  useSession: jest.fn(),
}))

afterEach(() => jest.restoreAllMocks())

describe('components/responsive-app-bar', () => {
  it('can’t sign in offline, saying why', () => {
    jest.mocked(useSession).mockReturnValue({
      status: 'unauthenticated',
    } as never)
    jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)

    render(<ResponsiveAppBar />)

    const signInButton = screen.getByRole('button', { name: 'Sign in' })
    expect(signInButton).toBeDisabled()
    expect(signInButton).toHaveAccessibleDescription(
      'You’re offline. Try again once you’re connected.',
    )
  })
})
