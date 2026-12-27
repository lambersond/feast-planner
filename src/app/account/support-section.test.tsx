import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SupportSection } from './support-section'
import type { AccountSupport } from './types'

const OPEN_FAILED = 'Stripe couldn’t be opened. Try again.'
const LOAD_FAILED =
  'Your support couldn’t be loaded. Refresh the page to try again.'
const HINT =
  'Change or cancel your tier, change your card, or see your invoices, at Stripe.'

function renderSection(changes: Partial<AccountSupport> = {}) {
  const props: AccountSupport = {
    support: { available: true, tier: 'delicious' },
    reload: jest.fn(),
    manage: jest.fn(),
    ...changes,
  }
  const { container } = render(<SupportSection {...props} />)
  return { ...props, container }
}

const manageButton = () =>
  screen.getByRole('button', { name: 'Manage your support' })

describe('app/account/support-section', () => {
  it('waits for the person’s support to load', () => {
    renderSection({ support: undefined })

    expect(screen.getByLabelText('Loading your support')).toBeInTheDocument()
  })

  it('says why the person’s support couldn’t be loaded', () => {
    renderSection({ support: undefined, loadError: LOAD_FAILED })

    expect(screen.getByRole('alert')).toHaveTextContent(LOAD_FAILED)
  })

  it('thanks a supporter at their tier, with the way to manage it at Stripe', async () => {
    const { manage, container } = renderSection()

    expect(container).toHaveTextContent(
      'You support Feast Planner at Delicious. Thank you!',
    )
    expect(manageButton()).toHaveAccessibleDescription(HINT)
    expect(
      screen.queryByRole('link', { name: 'See ways to support' }),
    ).not.toBeInTheDocument()

    await userEvent.click(manageButton())

    expect(manage).toHaveBeenCalledTimes(1)
  })

  it('waits on Manage your support while Stripe’s portal opens', () => {
    renderSection({ opening: 'portal' })

    expect(manageButton()).toHaveAttribute('aria-busy', 'true')
    expect(manageButton()).toBeDisabled()
  })

  it('says why Stripe couldn’t be opened, even once they no longer support it', () => {
    renderSection({
      support: { available: true },
      failure: { key: 'portal', message: OPEN_FAILED },
    })

    expect(screen.getByRole('alert')).toHaveTextContent(OPEN_FAILED)
  })

  it('leads someone who doesn’t support it to the support page', () => {
    renderSection({ support: { available: true } })

    expect(
      screen.getByText(
        'Everything in Feast Planner is free. If it helps you, you can support it.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'See ways to support' }),
    ).toHaveAttribute('href', '/support')
    expect(
      screen.queryByRole('button', { name: 'Manage your support' }),
    ).not.toBeInTheDocument()
  })
})
