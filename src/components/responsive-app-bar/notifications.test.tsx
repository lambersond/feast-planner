import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { usePathname, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { ResponsiveAppBar } from './responsive-app-bar'
import Notifications from './sections/notifications'
import { HouseholdPage } from '@/components/household'
import { resetHouseholdState } from '@/components/household/household-state'
import { ModalProvider } from '@/hooks/use-modals'
import type {
  Household,
  HouseholdState,
  Invitation,
} from '@/schemas/household-schema'

jest.mock('next-auth/react', () => ({
  signIn: jest.fn(),
  useSession: jest.fn(),
}))
jest.mock('next/navigation', () => ({
  redirect: jest.fn(),
  usePathname: jest.fn(),
  useRouter: jest.fn(),
}))
// Made by the push part of this change, and tested there
jest.mock('@/components/push', () => ({ PushSettings: () => {} }))
jest.mock('@/utils/push-device', () => ({ forgetThisDevice: jest.fn() }))

const invitation = (id: number, from: string, name = ''): Invitation => ({
  id,
  from,
  household: name,
  expiresAt: '2026-11-07T10:00:00.000Z',
})

const PATS: Household = {
  id: 9,
  name: 'The Does',
  displayName: 'The Does',
  members: [],
  invites: [],
  youOwn: false,
  full: false,
}

type Reply = { status?: number; body?: unknown }

const reply = ({ status = 200, body = {} }: Reply) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

// What the API answers, by method and address
let replies: Record<string, Reply>
const shows = (state: HouseholdState) => {
  replies['GET /api/household'] = { body: state }
}

const push = jest.fn()

beforeEach(() => {
  resetHouseholdState()
  replies = {}
  shows({ invitations: [] })
  jest.mocked(useRouter).mockReturnValue({ push } as never)
  jest.mocked(usePathname).mockReturnValue('/')
  jest.mocked(useSession).mockReturnValue({ status: 'authenticated' } as never)
  globalThis.fetch = jest.fn((url: string, init?: RequestInit) =>
    reply(replies[`${init?.method ?? 'GET'} ${url}`] ?? { status: 500 }),
  ) as never
})

const loads = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(
      ([url, init]) => url === '/api/household' && !init?.method,
    )

const bell = (name: RegExp | string = /^Notifications/) =>
  screen.findByRole('button', { name })

async function openBell() {
  await userEvent.click(await bell())
  return within(await screen.findByRole('dialog', { name: 'Notifications' }))
}

describe('components/responsive-app-bar/notifications', () => {
  it('rings beside the account button for people signed in', async () => {
    render(
      <ModalProvider>
        <ResponsiveAppBar />
      </ModalProvider>,
    )

    const account = screen.getByRole('button', { name: 'Account' })
    expect(account.previousElementSibling).toBe(await bell('Notifications'))
  })

  it('isn’t there for people signed out, and asks for nothing', () => {
    jest
      .mocked(useSession)
      .mockReturnValue({ status: 'unauthenticated' } as never)

    render(
      <ModalProvider>
        <ResponsiveAppBar />
      </ModalProvider>,
    )

    expect(
      screen.queryByRole('button', { name: /^Notifications/ }),
    ).not.toBeInTheDocument()
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('counts the invitations to you on the bell', async () => {
    shows({
      invitations: [
        invitation(30, 'Pat Doe', 'The Does'),
        invitation(31, 'Kim'),
      ],
    })

    render(<Notifications />)

    const button = await bell('Notifications, 2 new')
    expect(button).toHaveTextContent('2')
    expect(loads()).toHaveLength(1)
  })

  it('says when there’s one new', async () => {
    shows({ invitations: [invitation(30, 'Pat Doe', 'The Does')] })

    render(<Notifications />)

    expect(await bell('Notifications, 1 new')).toHaveTextContent('1')
  })

  it('says there’s nothing new, with the way to the household page', async () => {
    render(<Notifications />)
    await waitFor(() => expect(loads()).toHaveLength(1))

    expect(await bell('Notifications')).toHaveTextContent('')
    const panel = await openBell()

    expect(panel.getByText('No notifications')).toBeInTheDocument()
    const link = panel.getByRole('link', { name: 'Household' })
    expect(link).toHaveAttribute('href', '/household')

    await userEvent.click(link)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('lists the invitations, and goes to the household on accepting', async () => {
    shows({
      invitations: [
        invitation(30, 'Pat Doe', 'The Does'),
        invitation(31, 'Kim'),
      ],
    })
    replies['POST /api/invitations/30/accept'] = { body: { household: PATS } }
    render(<Notifications />)
    await bell('Notifications, 2 new')

    const panel = await openBell()
    const rows = panel.getAllByRole('listitem')
    expect(rows.map(row => row.querySelector('p')?.textContent)).toEqual([
      'Pat Doe invited you to join The Does',
      'Kim invited you to join their household',
    ])

    await userEvent.click(
      within(rows[0]).getByRole('button', { name: 'Accept' }),
    )

    await waitFor(() => expect(push).toHaveBeenCalledWith('/household'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await bell('Notifications, 1 new')).toBeInTheDocument()
  })

  it('declines one, leaving nothing new', async () => {
    shows({ invitations: [invitation(30, 'Pat Doe', 'The Does')] })
    replies['POST /api/invitations/30/decline'] = { status: 204 }
    render(<Notifications />)
    await bell('Notifications, 1 new')
    const panel = await openBell()

    await userEvent.click(panel.getByRole('button', { name: 'Decline' }))

    expect(await panel.findByText('No notifications')).toBeInTheDocument()
    expect(await bell('Notifications')).toBeInTheDocument()
    expect(push).not.toHaveBeenCalled()
    // Still in the panel, rather than lost with the button
    expect(panel.getByRole('heading', { name: 'Notifications' })).toHaveFocus()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('moves focus to the next invitation once one’s declined', async () => {
    shows({
      invitations: [
        invitation(30, 'Pat Doe', 'The Does'),
        invitation(31, 'Kim'),
      ],
    })
    replies['POST /api/invitations/30/decline'] = { status: 204 }
    render(<Notifications />)
    await bell('Notifications, 2 new')
    const panel = await openBell()

    await userEvent.click(panel.getAllByRole('button', { name: 'Decline' })[0])

    await waitFor(() => expect(panel.getAllByRole('listitem')).toHaveLength(1))
    expect(panel.getByRole('button', { name: 'Accept' })).toHaveFocus()
  })

  it('says when it couldn’t find out, rather than that there’s nothing new', async () => {
    replies['GET /api/household'] = { status: 500 }
    render(<Notifications />)
    await waitFor(() => expect(loads()).toHaveLength(1))

    const panel = await openBell()

    expect(await panel.findByRole('alert')).toHaveTextContent(
      'Notifications couldn’t be loaded. Refresh the page to try again.',
    )
    expect(panel.queryByText('No notifications')).not.toBeInTheDocument()
    expect(panel.getByRole('link', { name: 'Household' })).toHaveAttribute(
      'href',
      '/household',
    )
  })

  it('says it’s still finding out while it loads', async () => {
    globalThis.fetch = jest.fn(() => new Promise(() => {})) as never
    render(<Notifications />)

    const panel = await openBell()

    expect(panel.getByLabelText('Loading…')).toBeInTheDocument()
    expect(panel.queryByText('No notifications')).not.toBeInTheDocument()
    expect(panel.getByRole('link', { name: 'Household' })).toBeInTheDocument()
  })

  it('says why accepting was refused, staying put', async () => {
    shows({ invitations: [invitation(30, 'Pat Doe', 'The Does')] })
    replies['POST /api/invitations/30/accept'] = {
      status: 409,
      body: {
        error: 'ALREADY_IN_HOUSEHOLD',
        message: 'Leave your household to join another.',
      },
    }
    render(<Notifications />)
    await bell('Notifications, 1 new')
    const panel = await openBell()

    await userEvent.click(panel.getByRole('button', { name: 'Accept' }))

    expect(await panel.findByRole('alert')).toHaveTextContent(
      'Leave your household to join another.',
    )
    expect(push).not.toHaveBeenCalled()
  })

  it('checks again when the tab comes back into view', async () => {
    render(<Notifications />)
    await waitFor(() => expect(loads()).toHaveLength(1))

    shows({ invitations: [invitation(30, 'Pat Doe', 'The Does')] })
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(await bell('Notifications, 1 new')).toBeInTheDocument()
    expect(loads()).toHaveLength(2)
  })

  it('shares what’s loaded with the household page', async () => {
    shows({ invitations: [invitation(30, 'Pat Doe', 'The Does')] })
    replies['POST /api/invitations/30/decline'] = { status: 204 }
    render(
      <ModalProvider>
        <Notifications />
        <HouseholdPage />
      </ModalProvider>,
    )
    await bell('Notifications, 1 new')
    // Asked once for both
    expect(loads()).toHaveLength(1)

    await userEvent.click(screen.getByRole('button', { name: 'Decline' }))

    expect(await bell('Notifications')).toBeInTheDocument()
  })
})
