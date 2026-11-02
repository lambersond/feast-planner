import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { usePathname, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { ResponsiveAppBar } from './responsive-app-bar'
import Notifications from './sections/notifications'
import { HouseholdPage } from '@/components/household'
import { ModalProvider } from '@/components/modals/modal-provider'
import { resetHouseholdState } from '@/hooks/household-state'
import { householdState } from '@/utils/household-fixtures'
import type {
  Household,
  HouseholdState,
  Invitation,
  PlanNoticeView,
} from '@/schemas/types'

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

// Monday, October 26, 2026, at noon where the tests run
const NOW = new Date(2026, 9, 26, 12)

// A minute on the 26th, or another day, where the tests run
const minute = (hour: number, min: number, day = 26) =>
  new Date(2026, 9, day, hour, min).toISOString()

// When the server read the notices: by its clock, not the device's, which
// says it's a little later
const AT = minute(11, 58)

const notice = (
  id: number,
  extra: Partial<PlanNoticeView> = {},
): PlanNoticeView => ({
  id,
  from: 'Sam',
  meals: [{ date: '2026-10-26', slot: 'dinner', title: 'Chicken Tacos' }],
  url: '/week?start=2026-10-25&plan=household',
  updatedAt: minute(11, 55),
  seen: false,
  ...extra,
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
const shows = (state: Partial<HouseholdState>) => {
  replies['GET /api/household'] = { body: householdState(state) }
}

const push = jest.fn()

beforeEach(() => {
  localStorage.clear()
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

async function closeBell() {
  await userEvent.keyboard('{Escape}')
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  )
}

// The notices in the panel, each a link
const notices = (panel: ReturnType<typeof within>) =>
  within(panel.getByRole('list', { name: 'Meal plan' })).getAllByRole('link')

// Whether a notice says it's new, as a screen reader hears
const isShownNew = (link: HTMLElement) =>
  within(link).queryByText('New,') !== null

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

  it('stays off paper', () => {
    render(
      <ModalProvider>
        <ResponsiveAppBar />
      </ModalProvider>,
    )

    expect(screen.getByRole('banner')).toHaveClass('print:hidden')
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

  describe('notices about the household’s plan', () => {
    const SEEN = '/api/household/notices/seen'

    beforeEach(() => {
      // Only the clock is fake, so promises and user events run as usual
      jest.useFakeTimers({
        now: NOW,
        doNotFake: [
          'hrtime',
          'nextTick',
          'performance',
          'queueMicrotask',
          'requestAnimationFrame',
          'cancelAnimationFrame',
          'requestIdleCallback',
          'cancelIdleCallback',
          'setImmediate',
          'clearImmediate',
          'setInterval',
          'clearInterval',
          'setTimeout',
          'clearTimeout',
        ],
      })
      replies[`POST ${SEEN}`] = { status: 204 }
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    const seenCalls = () =>
      jest
        .mocked(globalThis.fetch)
        .mock.calls.filter(
          ([url, init]) => url === SEEN && init?.method === 'POST',
        )

    const seenBody = (call = 0) =>
      JSON.parse(seenCalls()[call][1]?.body as string)

    it('counts those not seen with the invitations on the bell', async () => {
      shows({
        invitations: [invitation(30, 'Pat Doe', 'The Does')],
        notices: [notice(1), notice(2, { seen: true }), notice(3)],
        noticesAt: AT,
      })

      render(<Notifications />)

      expect(await bell('Notifications, 3 new')).toHaveTextContent('3')
    })

    it('lists them under the invitations, saying what was planned and when', async () => {
      replies[`POST ${SEEN}`] = { status: 500 }
      shows({
        invitations: [invitation(30, 'Pat Doe', 'The Does')],
        notices: [
          notice(1),
          notice(2, {
            meals: [
              { date: '2026-10-27', slot: 'lunch', title: 'Soup' },
              { date: '2026-10-27', slot: 'lunch', title: 'Bread' },
            ],
            updatedAt: minute(9, 0),
            seen: true,
          }),
          notice(3, {
            from: 'Jo',
            meals: [
              { date: '2026-10-28', slot: 'dinner', title: 'Pizza' },
              { date: '2026-10-30', slot: 'dinner', title: 'Curry' },
            ],
            updatedAt: minute(18, 0, 25),
            seen: true,
          }),
          notice(4, {
            meals: [{ date: '2026-10-21', slot: 'dinner', title: 'Stew' }],
            url: '/week?start=2026-10-18&plan=household',
            updatedAt: minute(18, 0, 20),
            seen: true,
          }),
        ],
        noticesAt: AT,
      })
      render(<Notifications />)

      const panel = await openBell()

      const heading = panel.getByRole('heading', { name: 'Meal plan' })
      expect(heading.tagName).toBe('H3')
      const invitations = panel.getByRole('list', {
        name: 'Invitations to you',
      })
      expect(
        invitations.compareDocumentPosition(heading) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()

      const links = notices(panel)
      expect(links.map(link => link.getAttribute('href'))).toEqual([
        '/week?start=2026-10-25&plan=household',
        '/week?start=2026-10-25&plan=household',
        '/week?start=2026-10-25&plan=household',
        '/week?start=2026-10-18&plan=household',
      ])
      expect(links[0]).toHaveTextContent(
        'New, Sam added Chicken Tacos to dinner tonight',
      )
      expect(within(links[0]).getByText('5 min ago')).toBeInTheDocument()
      expect(links[1]).toHaveTextContent(
        /^Sam planned 2 dishes for lunch tomorrow/,
      )
      expect(within(links[1]).getByText('3 hr ago')).toBeInTheDocument()
      expect(links[2]).toHaveTextContent(
        /^Jo planned 2 meals for Oct 28 – Oct 30/,
      )
      expect(within(links[2]).getByText('Yesterday')).toBeInTheDocument()
      expect(within(links[3]).getByText('Oct 20')).toBeInTheDocument()
      expect(panel.queryByText('No notifications')).not.toBeInTheDocument()

      // On a phone, a long dish name wraps, and a long list scrolls in the
      // panel, under its heading, rather than past the screen
      expect(within(links[0]).getByText(/^Sam added/)).toHaveClass(
        'wrap-anywhere',
      )
      const scrolls = invitations.closest('.overflow-y-auto')
      expect(scrolls).toHaveClass('max-h-[60vh]')
      expect(scrolls).toContainElement(links[3])
      expect(scrolls).not.toContainElement(
        panel.getByRole('heading', { name: 'Notifications' }),
      )
    })

    it('marks a new one with a dot, and says it’s new without showing it', async () => {
      replies[`POST ${SEEN}`] = { status: 500 }
      shows({
        notices: [notice(1), notice(2, { seen: true })],
        noticesAt: AT,
      })
      render(<Notifications />)

      const [fresh, seen] = notices(await openBell())

      expect(within(fresh).getByText('New,')).toHaveClass('sr-only')
      expect(fresh.querySelector('[aria-hidden]')).not.toBeNull()
      expect(isShownNew(seen)).toBe(false)
      expect(seen.querySelector('[aria-hidden]')).toBeNull()
    })

    it('opens the week one is about, closing the panel', async () => {
      shows({ notices: [notice(1)], noticesAt: AT })
      render(<Notifications />)
      const panel = await openBell()

      await userEvent.click(notices(panel)[0])

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('shows the household’s plan on this device as one is opened, before the week loads', async () => {
      // This device shows the person's own
      localStorage.setItem('feast-planner:plan-scope', 'me')
      shows({ notices: [notice(1)], noticesAt: AT })
      render(<Notifications />)
      const panel = await openBell()

      await userEvent.click(notices(panel)[0])

      expect(localStorage.getItem('feast-planner:plan-scope')).toBe('household')
    })

    it('marks those it shows seen once it’s opened, and the count drops', async () => {
      shows({
        invitations: [invitation(30, 'Pat Doe', 'The Does')],
        notices: [notice(1), notice(2, { seen: true }), notice(3)],
        noticesAt: AT,
      })
      render(<Notifications />)
      await bell('Notifications, 3 new')

      const panel = await openBell()

      expect(await bell('Notifications, 1 new')).toBeInTheDocument()
      expect(seenCalls()).toHaveLength(1)
      expect(seenBody()).toEqual({ ids: [1, 3], at: AT })
      // Still new while it's open
      expect(notices(panel).map(link => isShownNew(link))).toEqual([
        true,
        false,
        true,
      ])

      await closeBell()
      const again = await openBell()

      expect(notices(again).map(link => isShownNew(link))).toEqual([
        false,
        false,
        false,
      ])
      expect(seenCalls()).toHaveLength(1)
    })

    it('keeps one added to since they were read, or as they were, new, as the API does', async () => {
      shows({
        notices: [
          notice(1),
          // After the server read them, though before the device's now
          notice(2, { updatedAt: minute(11, 59) }),
          notice(3, { updatedAt: AT }),
        ],
        noticesAt: AT,
      })
      render(<Notifications />)
      await bell('Notifications, 3 new')

      await openBell()

      expect(await bell('Notifications, 2 new')).toBeInTheDocument()
      expect(seenBody()).toEqual({ ids: [1, 2, 3], at: AT })
    })

    it('leaves them new when that fails, and tries again next time', async () => {
      replies[`POST ${SEEN}`] = { status: 500 }
      shows({ notices: [notice(1)], noticesAt: AT })
      render(<Notifications />)
      await bell('Notifications, 1 new')

      const panel = await openBell()
      await waitFor(() => expect(seenCalls()).toHaveLength(1))

      expect(await bell('Notifications, 1 new')).toBeInTheDocument()
      expect(isShownNew(notices(panel)[0])).toBe(true)
      expect(panel.queryByRole('alert')).not.toBeInTheDocument()

      replies[`POST ${SEEN}`] = { status: 204 }
      await closeBell()
      await openBell()

      expect(await bell('Notifications')).toBeInTheDocument()
      expect(seenCalls()).toHaveLength(2)
    })

    it('asks once while it’s open, though they load again', async () => {
      replies[`POST ${SEEN}`] = { status: 500 }
      shows({ notices: [notice(1)], noticesAt: AT })
      render(<Notifications />)
      await bell('Notifications, 1 new')
      await openBell()
      await waitFor(() => expect(seenCalls()).toHaveLength(1))

      // Loaded again as the tab comes back, still new
      shows({ notices: [notice(1)], noticesAt: minute(12, 5) })
      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'))
      })
      await waitFor(() => expect(loads()).toHaveLength(2))

      expect(screen.getByRole('dialog')).toBeInTheDocument()
      expect(seenCalls()).toHaveLength(1)
    })

    it('asks nothing when none are new', async () => {
      shows({ notices: [notice(1, { seen: true })], noticesAt: AT })
      render(<Notifications />)
      await waitFor(() => expect(loads()).toHaveLength(1))

      const panel = await openBell()

      expect(notices(panel)).toHaveLength(1)
      expect(seenCalls()).toHaveLength(0)
    })

    it('says there’s nothing new only with neither invitations nor notices', async () => {
      shows({ notices: [notice(1, { seen: true })], noticesAt: AT })
      render(<Notifications />)
      await waitFor(() => expect(loads()).toHaveLength(1))

      const panel = await openBell()

      expect(panel.queryByText('No notifications')).not.toBeInTheDocument()
      expect(panel.getByRole('link', { name: 'Household' })).toHaveAttribute(
        'href',
        '/household',
      )
    })
  })
})
