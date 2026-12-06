import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { signIn, useSession } from 'next-auth/react'
import Home from './page'

jest.mock('next-auth/react', () => ({
  useSession: jest.fn(),
  signIn: jest.fn(),
}))
jest.mock('@/components/meal-plan/upcoming-meals', () => ({
  UpcomingMeals: () => <h1>Meal plan</h1>,
}))

const signedIn = (status: string) =>
  jest.mocked(useSession).mockReturnValue({ status } as never)

describe('app/page', () => {
  describe('signed out', () => {
    beforeEach(() => signedIn('unauthenticated'))
    afterEach(() => jest.restoreAllMocks())

    it('says what Feast Planner does: save, plan, shop', () => {
      render(<Home />)

      expect(
        screen.getByRole('heading', {
          name: 'Know what you’re cooking all week.',
          level: 1,
        }),
      ).toBeInTheDocument()
      const steps = within(screen.getByRole('region', { name: 'How it works' }))
      expect(
        steps
          .getAllByRole('heading', { level: 3 })
          .map(step => step.textContent),
      ).toEqual([
        'Save any recipe in one click',
        'Plan the week from your recipes',
        'Shop from one list',
      ])
      // The old page was about picking restaurants at random
      expect(screen.queryByText(/restaurants/)).not.toBeInTheDocument()
      expect(
        screen.getByText(
          `Copyright © Feast Planner ${new Date().getFullYear()}.`,
        ),
      ).toBeInTheDocument()
    })

    it('signs in with Google, from the top or the bottom', async () => {
      render(<Home />)

      const buttons = screen.getAllByRole('button', {
        name: 'Sign in with Google',
      })
      expect(buttons).toHaveLength(2)
      // With Google's own logo
      expect(buttons[0].querySelector('svg')).toBeInTheDocument()

      await userEvent.click(buttons[1])
      expect(signIn).toHaveBeenCalledWith('google', { callbackUrl: '/' })
    })

    it('can’t sign in offline, saying why', () => {
      // Signing in needs the internet, and starting it offline ends on
      // next-auth's error page
      jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
      render(<Home />)

      for (const button of screen.getAllByRole('button', {
        name: 'Sign in with Google',
      })) {
        expect(button).toBeDisabled()
        expect(button).toHaveAccessibleDescription(
          'You’re offline. Try again once you’re connected.',
        )
      }
    })

    it('leads to the privacy policy and the about page', () => {
      render(<Home />)

      expect(
        screen.getByRole('link', { name: 'privacy policy' }),
      ).toHaveAttribute('href', '/privacy')
      const footer = within(screen.getByRole('navigation', { name: 'Footer' }))
      expect(footer.getByRole('link', { name: 'About' })).toHaveAttribute(
        'href',
        '/about',
      )
      expect(
        footer.getByRole('link', { name: 'Privacy policy' }),
      ).toHaveAttribute('href', '/privacy')
    })
  })

  it('is the meal plan once signed in', () => {
    signedIn('authenticated')
    render(<Home />)

    expect(
      screen.getByRole('heading', { name: 'Meal plan' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Sign in with Google' }),
    ).not.toBeInTheDocument()
  })

  it('waits for the session first', () => {
    signedIn('loading')
    render(<Home />)

    expect(screen.getByRole('status')).toBeInTheDocument()
  })
})
