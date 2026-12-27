import { createRef } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Account from '../page'
import {
  type PushState,
  usePushSettings,
  vapidPublicKey,
} from '@/components/push'
import { resetHouseholdState } from '@/hooks/household-state'
import { supportConfigured } from '@/server/support'
import { householdState } from '@/utils/household-fixtures'
import { loadPage } from '@/utils/page-load'
import type { SupportState } from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({ redirect: jest.fn() }))
// Whether Stripe's keys are set, which the page reads on the server
jest.mock('@/server/support', () => ({ supportConfigured: jest.fn() }))
// The browser's notifications, which jsdom hasn't
jest.mock('@/components/push', () => ({
  ...jest.requireActual('@/components/push'),
  usePushSettings: jest.fn(),
  vapidPublicKey: jest.fn(),
}))
// Its own tests cover it; here it only needs a place in its drawer
jest.mock('@/components/recipe/bookmarklet', () => ({
  BookmarkletSetup: () => <p>Bookmark setup</p>,
}))
jest.mock('@/utils/page-load', () => ({ loadPage: jest.fn() }))

const ME = {
  name: 'Alex Tester',
  image: '',
  createdRecipes: 4,
  savedRecipes: 6,
}

const HOUSEHOLD = {
  id: 3,
  name: 'The Testers',
  displayName: 'The Testers',
  members: [1, 2].map(userId => ({
    userId,
    name: `Member ${userId}`,
    image: '',
    owner: userId === 1,
    you: userId === 1,
    joinedAt: '2026-10-01T12:00:00.000Z',
  })),
  invites: [],
  youOwn: true,
  full: false,
}

const PORTAL = 'https://billing.stripe.com/p/session/test_fake'
const REMINDER_ROW = /^Daily meal reminder/

const reply = (status: number, body?: unknown) =>
  ({ ok: status < 400, status, json: async () => body }) as Response

// What the APIs have
let reminder: unknown
let support: SupportState

function pushIs(state: PushState) {
  jest.mocked(vapidPublicKey).mockReturnValue('BPublicVapidKey')
  jest.mocked(usePushSettings).mockReturnValue({
    state,
    busy: false,
    button: createRef(),
    text: createRef(),
    turnOn: jest.fn(),
    turnOff: jest.fn(),
  })
}

// What each row says, once all it says has loaded
const rows = () => screen.getAllByRole('listitem').map(row => row.textContent)

async function renderAccount() {
  render(<Account />)
  await screen.findByText('4 recipes created · 6 saved')
}

beforeEach(() => {
  globalThis.history.replaceState(undefined, '', '/account')
  jest.mocked(useSession).mockReturnValue({ status: 'authenticated' } as never)
  jest.mocked(supportConfigured).mockReturnValue(true)
  pushIs('off')
  reminder = { on: false }
  support = { available: true, tier: 'delicious' }
  globalThis.fetch = jest.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === 'PUT') return reply(204)
    const replies: Record<string, unknown> = {
      '/api/user/me': ME,
      '/api/household': householdState({ household: HOUSEHOLD }),
      '/api/account/reminder': reminder,
      '/api/account/support': support,
      '/api/account/support/portal': { url: PORTAL },
    }
    return url in replies ? reply(200, replies[url]) : reply(404)
  }) as never
})

afterEach(() => {
  resetHouseholdState()
})

describe('app/account', () => {
  it('sends visitors who aren’t signed in home', () => {
    jest
      .mocked(useSession)
      .mockReturnValue({ status: 'unauthenticated' } as never)

    render(<Account />)

    expect(redirect).toHaveBeenCalledWith('/')
  })

  it('lists the settings in their groups, each saying what it’s set to', async () => {
    await renderAccount()

    expect(
      screen.getByRole('heading', { name: 'Your account', level: 1 }),
    ).toBeInTheDocument()
    expect(screen.getByText('Alex Tester')).toBeInTheDocument()
    expect(
      screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent),
    ).toEqual(['Household', 'Notifications', 'This device', 'More'])
    await waitFor(() =>
      expect(rows()).toEqual([
        'HouseholdThe Testers2 people',
        'Daily meal reminderOff',
        'Notifications on this deviceOff',
        'Install the app',
        'Save recipes from any site',
        'Support Feast PlannerDelicious',
        'Your data and privacy',
      ]),
    )
    expect(screen.getByRole('button', { name: REMINDER_ROW })).toHaveAttribute(
      'aria-haspopup',
      'dialog',
    )
    expect(
      screen.getByRole('link', { name: 'Your data and privacy' }),
    ).toHaveAttribute('href', '/privacy')
  })

  it('leaves out support until Stripe’s keys are set, not asking for it', async () => {
    jest.mocked(supportConfigured).mockReturnValue(false)

    await renderAccount()

    expect(
      screen.queryByRole('button', { name: /^Support Feast Planner/ }),
    ).not.toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalledWith(
      '/api/account/support',
      expect.anything(),
    )
  })

  it('leaves out support once the server says it can’t be paid', async () => {
    support = { available: false }

    await renderAccount()

    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: /^Support Feast Planner/ }),
      ).not.toBeInTheDocument(),
    )
    expect(
      screen.getByRole('link', { name: 'Your data and privacy' }),
    ).toBeInTheDocument()
  })

  it('leaves out this device’s notifications when the app has no key to send them, even from the privacy policy’s link', async () => {
    jest.mocked(vapidPublicKey).mockReturnValue(undefined as never)
    globalThis.history.replaceState(undefined, '', '/account?open=device')

    await renderAccount()

    expect(
      screen.queryByRole('button', { name: /^Notifications on this device/ }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(globalThis.location.search).toBe('')
  })

  it('opens a setting in its drawer, showing a change on its row once it’s closed', async () => {
    await renderAccount()
    const row = await screen.findByRole('button', { name: REMINDER_ROW })

    await userEvent.click(row)

    const drawer = screen.getByRole('dialog', { name: 'Daily meal reminder' })
    expect(globalThis.location.search).toBe('?open=reminder')
    await userEvent.click(
      await within(drawer).findByRole('switch', {
        name: 'Remind me of today’s meals',
      }),
    )
    await userEvent.keyboard('{Escape}')

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(globalThis.location.search).toBe('')
    expect(row).toHaveTextContent('Daily meal reminderOn · 7 AM')
    expect(row).toHaveFocus()
  })

  it('turns to this device’s notifications from the reminder, and back to their row on close', async () => {
    reminder = { on: true, hour: 7, timeZone: 'America/Chicago' }
    await renderAccount()
    await userEvent.click(
      await screen.findByRole('button', { name: REMINDER_ROW }),
    )

    await userEvent.click(
      await screen.findByRole('button', { name: 'Turn them on' }),
    )

    const drawer = screen.getByRole('dialog', {
      name: 'Notifications on this device',
    })
    expect(drawer).toHaveFocus()
    expect(
      within(drawer).getByRole('button', { name: 'Turn on notifications' }),
    ).toBeInTheDocument()
    expect(globalThis.location.search).toBe('?open=device')

    await userEvent.click(within(drawer).getByRole('button', { name: 'Close' }))

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(
      screen.getByRole('button', { name: /^Notifications on this device/ }),
    ).toHaveFocus()
  })

  // Where Stripe's portal sends a supporter back to
  it('opens the support drawer from the page’s address, and asks Stripe’s portal to come back to it', async () => {
    globalThis.history.replaceState(undefined, '', '/account?open=support')

    await renderAccount()

    const drawer = screen.getByRole('dialog', { name: 'Support Feast Planner' })
    await userEvent.click(
      await within(drawer).findByRole('button', {
        name: 'Manage your support',
      }),
    )

    expect(fetch).toHaveBeenCalledWith(
      '/api/account/support/portal',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ returnTo: 'account' }),
      }),
    )
    expect(loadPage).toHaveBeenCalledWith(PORTAL)
  })
})
