import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { usePathname, useRouter } from 'next/navigation'
import { signOut, useSession } from 'next-auth/react'
import Navigation from './sections/navigation'
import UserSettings from './sections/user-settings'
import { TabBar } from './tab-bar'

jest.mock('next-auth/react', () => ({
  useSession: jest.fn(),
  signOut: jest.fn(),
}))
jest.mock('next/navigation', () => ({
  usePathname: jest.fn(),
  useRouter: jest.fn(),
}))

const push = jest.fn()

function at(pathname: string, status = 'authenticated') {
  jest.mocked(useSession).mockReturnValue({ status } as never)
  jest.mocked(usePathname).mockReturnValue(pathname)
}

const tabs = () =>
  within(screen.getByRole('navigation', { name: 'Main' })).getAllByRole('link')

const openMenu = () =>
  userEvent.click(screen.getByRole('button', { name: 'Account' }))

beforeEach(() => {
  at('/')
  jest.mocked(useRouter).mockReturnValue({ push } as never)
})

describe('components/responsive-app-bar/tab-bar', () => {
  it('leads to the four main pages', () => {
    render(<TabBar />)

    expect(
      tabs().map(tab => [tab.textContent, tab.getAttribute('href')]),
    ).toEqual([
      ['Plan', '/'],
      ['Week', '/week'],
      ['Recipes', '/my-recipes'],
      ['List', '/shopping-list'],
    ])
  })

  it.each([
    ['/', 'Plan'],
    ['/week', 'Week'],
    ['/my-recipes', 'Recipes'],
    ['/shopping-list', 'List'],
  ])('marks %s as the current page', (pathname, name) => {
    at(pathname)
    render(<TabBar />)

    expect(screen.getByRole('link', { name })).toHaveAttribute(
      'aria-current',
      'page',
    )
    const others = tabs().filter(tab => tab.textContent !== name)
    for (const tab of others) expect(tab).not.toHaveAttribute('aria-current')
  })

  it('keeps Recipes marked on a recipe, which is under it', () => {
    at('/recipes/7')
    render(<TabBar />)

    expect(screen.getByRole('link', { name: 'Recipes' })).toHaveAttribute(
      'aria-current',
      'true',
    )
  })

  it('marks no tab on pages outside them', () => {
    at('/cooked')
    render(<TabBar />)

    for (const tab of tabs()) expect(tab).not.toHaveAttribute('aria-current')
  })

  it('stays off the planner, which has its own bar along the bottom', () => {
    at('/plan')
    const { container } = render(<TabBar />)

    expect(container).toBeEmptyDOMElement()
  })

  it.each(['unauthenticated', 'loading'])('stays hidden while %s', status => {
    at('/', status)
    const { container } = render(<TabBar />)

    expect(container).toBeEmptyDOMElement()
  })
})

describe('components/responsive-app-bar/navigation', () => {
  it('marks the current page', () => {
    at('/week')
    render(<Navigation />)

    expect(screen.getByRole('link', { name: 'Week' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: 'Meal plan' })).not.toHaveAttribute(
      'aria-current',
    )
  })
})

describe('components/responsive-app-bar/user-settings', () => {
  beforeEach(() => {
    render(<UserSettings user={{ name: 'Test User' }} />)
  })

  it('leaves the main pages to the tab bar and navigation', async () => {
    await openMenu()

    expect(screen.getByText('Test User')).toBeInTheDocument()
    for (const name of ['Cooked meals', 'My account', 'Log out']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    }
    for (const name of ['Meal plan', 'Week', 'My recipes', 'Shopping list']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
  })

  it('goes to cooked meals and the account, and logs out', async () => {
    await openMenu()
    await userEvent.click(screen.getByRole('button', { name: 'Cooked meals' }))
    expect(push).toHaveBeenLastCalledWith('/cooked')

    await openMenu()
    await userEvent.click(screen.getByRole('button', { name: 'My account' }))
    expect(push).toHaveBeenLastCalledWith('/account')

    await openMenu()
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }))
    expect(signOut).toHaveBeenCalledWith({ callbackUrl: '/' })
  })
})
