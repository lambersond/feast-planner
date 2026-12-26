import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { usePathname, useRouter } from 'next/navigation'
import { signOut, useSession } from 'next-auth/react'
import Navigation from './sections/navigation'
import UserSettings from './sections/user-settings'
import { TabBar } from './tab-bar'
import { listenForInstall } from '@/components/install-app/install-state'
import { forgetThisDevice } from '@/utils/push-device'

jest.mock('next-auth/react', () => ({
  useSession: jest.fn(),
  signOut: jest.fn(),
}))
jest.mock('next/navigation', () => ({
  usePathname: jest.fn(),
  useRouter: jest.fn(),
}))
// Made by the push part of this change, and tested there
jest.mock('@/utils/push-device', () => ({ forgetThisDevice: jest.fn() }))
jest.mock('@/utils/device-data', () => ({ clearDeviceData: jest.fn() }))
jest.mock('@/utils/page-load', () => ({ loadPage: jest.fn() }))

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
  jest.mocked(forgetThisDevice).mockResolvedValue()
  jest.mocked(signOut).mockResolvedValue({ url: '/' } as never)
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

  it.each([
    ['Recipes', 'a recipe', '/recipes/7'],
    ['List', 'the pantry', '/pantry'],
  ])('keeps %s marked on %s, which is under it', (name, _, pathname) => {
    at(pathname)
    render(<TabBar />)

    expect(screen.getByRole('link', { name })).toHaveAttribute(
      'aria-current',
      'true',
    )
  })

  it.each([
    ['?from=plan&dish=12', 'Plan'],
    ['?from=week', 'Week'],
    ['', 'Week'],
  ])(
    'marks the tab a meal’s page was opened from, with %s, as it’s under it',
    (search, name) => {
      at('/meals/2026-11-25/dinner')
      globalThis.history.replaceState(
        {},
        '',
        `/meals/2026-11-25/dinner${search}`,
      )
      render(<TabBar />)

      expect(screen.getByRole('link', { name })).toHaveAttribute(
        'aria-current',
        'true',
      )
      const others = tabs().filter(tab => tab.textContent !== name)
      for (const tab of others) expect(tab).not.toHaveAttribute('aria-current')
    },
  )

  it('marks no tab on pages outside them', () => {
    at('/cooked')
    render(<TabBar />)

    for (const tab of tabs()) expect(tab).not.toHaveAttribute('aria-current')
  })

  it('stays off paper, with the room it keeps at the end of the page', () => {
    const { container } = render(<TabBar />)

    expect(container.children).toHaveLength(2)
    for (const part of container.children) {
      expect(part).toHaveClass('print:hidden')
    }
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

  it('marks the page a meal’s page was opened from', () => {
    at('/meals/2026-11-25/dinner')
    globalThis.history.replaceState(
      {},
      '',
      '/meals/2026-11-25/dinner?from=plan',
    )
    render(<Navigation />)

    expect(screen.getByRole('link', { name: 'Meal plan' })).toHaveAttribute(
      'aria-current',
      'true',
    )
    expect(screen.getByRole('link', { name: 'Week' })).not.toHaveAttribute(
      'aria-current',
    )
  })
})

// What Chrome sends a page it would install, with its dialog
function offerInstall() {
  const event = Object.assign(
    new Event('beforeinstallprompt', { cancelable: true }),
    {
      prompt: jest.fn(async () => {}),
      userChoice: new Promise(() => {}),
    },
  )
  act(() => {
    globalThis.dispatchEvent(event)
  })
  return event
}

const menuItems = () =>
  within(screen.getByRole('dialog'))
    .getAllByRole('button')
    .map(button => button.textContent)

describe('components/responsive-app-bar/user-settings', () => {
  let stopListening: VoidFunction

  beforeEach(() => {
    stopListening = listenForInstall()
    render(<UserSettings user={{ name: 'Test User' }} />)
  })

  afterEach(() => {
    act(() => stopListening())
  })

  it('offers to install the app, before logging out, only when the browser can show its dialog', async () => {
    await openMenu()
    expect(
      screen.queryByRole('button', { name: 'Install app' }),
    ).not.toBeInTheDocument()

    offerInstall()

    expect(menuItems()).toEqual([
      'Household',
      'Cooked meals',
      'My account',
      'Install app',
      'Log out',
    ])
  })

  it('shows the browser’s install dialog straight from the tap, closing the menu', async () => {
    const event = offerInstall()
    await openMenu()

    await userEvent.click(screen.getByRole('button', { name: 'Install app' }))

    expect(event.prompt).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(push).not.toHaveBeenCalled()
  })

  it('stops offering to install it once it’s installed', async () => {
    offerInstall()
    act(() => {
      globalThis.dispatchEvent(new Event('appinstalled'))
    })

    await openMenu()

    expect(menuItems()).not.toContain('Install app')
  })

  it('leaves the main pages to the tab bar and navigation', async () => {
    await openMenu()

    expect(screen.getByText('Test User')).toBeInTheDocument()
    expect(
      within(screen.getByRole('dialog'))
        .getAllByRole('button')
        .map(button => button.textContent),
    ).toEqual(['Household', 'Cooked meals', 'My account', 'Log out'])
    for (const name of ['Meal plan', 'Week', 'My recipes', 'Shopping list']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
  })

  it('goes to the household, cooked meals and the account, and logs out', async () => {
    await openMenu()
    await userEvent.click(screen.getByRole('button', { name: 'Household' }))
    expect(push).toHaveBeenLastCalledWith('/household')

    await openMenu()
    await userEvent.click(screen.getByRole('button', { name: 'Cooked meals' }))
    expect(push).toHaveBeenLastCalledWith('/cooked')

    await openMenu()
    await userEvent.click(screen.getByRole('button', { name: 'My account' }))
    expect(push).toHaveBeenLastCalledWith('/account')

    await openMenu()
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }))
    await waitFor(() =>
      expect(signOut).toHaveBeenCalledWith({
        redirect: false,
        callbackUrl: '/',
      }),
    )
  })

  it('forgets this device for notifications before logging out', async () => {
    let forgotten: VoidFunction | undefined
    jest.mocked(forgetThisDevice).mockReturnValue(
      new Promise<void>(resolve => {
        forgotten = resolve
      }),
    )
    await openMenu()

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }))

    expect(forgetThisDevice).toHaveBeenCalledTimes(1)
    expect(signOut).not.toHaveBeenCalled()
    await act(async () => forgotten?.())
    expect(signOut).toHaveBeenCalledWith({ redirect: false, callbackUrl: '/' })
  })

  it('logs out after a second when forgetting the device is slow', async () => {
    jest.mocked(forgetThisDevice).mockReturnValue(new Promise<void>(() => {}))
    await openMenu()
    jest.useFakeTimers()

    try {
      fireEvent.click(screen.getByRole('button', { name: 'Log out' }))
      await act(async () => jest.advanceTimersByTime(999))
      expect(signOut).not.toHaveBeenCalled()

      await act(async () => jest.advanceTimersByTime(1))
      expect(signOut).toHaveBeenCalledWith({
        redirect: false,
        callbackUrl: '/',
      })
    } finally {
      jest.useRealTimers()
    }
  })

  it('logs out even when forgetting the device fails', async () => {
    jest.mocked(forgetThisDevice).mockRejectedValue(new Error('Offline'))
    await openMenu()

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }))

    await waitFor(() =>
      expect(signOut).toHaveBeenCalledWith({
        redirect: false,
        callbackUrl: '/',
      }),
    )
  })
})
