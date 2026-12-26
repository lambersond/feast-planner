import { render, screen, within } from '@testing-library/react'
import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Account from './page'
import { CARD } from './styles'
import { useHouseholdState } from '@/hooks/household-state'
import { supportConfigured } from '@/server/support'
import { householdState } from '@/utils/household-fixtures'
import type { LoadedHousehold } from '@/hooks/types'
import type { Household, HouseholdMember, Invitation } from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({ redirect: jest.fn() }))
jest.mock('@/hooks/household-state', () => ({
  useHouseholdState: jest.fn(),
}))
// Whether Stripe's keys are set, which the page reads on the server
jest.mock('@/server/support', () => ({ supportConfigured: jest.fn() }))
// Its own tests cover it; here it only needs a place on the page
jest.mock('@/components/recipe/bookmarklet', () => ({
  BookmarkletSetup: () => <p>Bookmark setup</p>,
}))

const ME = {
  name: 'Alex Tester',
  image: '',
  createdRecipes: 4,
  savedRecipes: 6,
}

function member(
  userId: number,
  name: string,
  changes: Partial<HouseholdMember> = {},
): HouseholdMember {
  return {
    userId,
    name,
    image: '',
    owner: false,
    you: false,
    joinedAt: '2026-10-01T12:00:00.000Z',
    ...changes,
  }
}

const HOUSEHOLD: Household = {
  id: 3,
  name: 'The Testers',
  displayName: 'The Testers',
  members: [
    member(1, 'Alex Tester', { owner: true, you: true }),
    member(2, 'Sam Smith', {
      image: 'https://lh3.googleusercontent.com/a/sam',
    }),
    member(5, ''),
  ],
  invites: [],
  youOwn: true,
  full: false,
}

function invitation(id: number): Invitation {
  return {
    id,
    from: 'Jo',
    household: '',
    expiresAt: '2026-11-01T12:00:00.000Z',
  }
}

const householdIs = (loaded: LoadedHousehold) =>
  jest.mocked(useHouseholdState).mockReturnValue(loaded)

const ready = (household?: Household, invitations: Invitation[] = []) =>
  householdIs({
    status: 'ready',
    state: householdState({ household, invitations }),
  })

async function renderAccount() {
  render(<Account />)
  await screen.findByText('Alex Tester')
  return within(screen.getByRole('region', { name: 'Household' }))
}

beforeEach(() => {
  jest.mocked(useSession).mockReturnValue({ status: 'authenticated' } as never)
  jest.mocked(supportConfigured).mockReturnValue(true)
  const replies: Record<string, unknown> = {
    '/api/user/me': ME,
    '/api/account/reminder': { on: false },
    '/api/account/support': { available: true },
  }
  globalThis.fetch = jest.fn((url: string) =>
    url in replies
      ? Promise.resolve({ ok: true, json: () => Promise.resolve(replies[url]) })
      : Promise.reject(new Error(`Unexpected fetch: ${url}`)),
  ) as never
  ready(HOUSEHOLD)
})

describe('app/account', () => {
  it('sends visitors who aren’t signed in home', () => {
    jest
      .mocked(useSession)
      .mockReturnValue({ status: 'unauthenticated' } as never)
    // The mock carries on where redirect wouldn't, so nothing comes back
    globalThis.fetch = jest.fn(() => new Promise(() => {})) as never

    render(<Account />)

    expect(redirect).toHaveBeenCalledWith('/')
  })

  it('shows the person’s profile and how many recipes they have', async () => {
    await renderAccount()

    expect(
      screen.getByRole('heading', { name: 'Your account', level: 1 }),
    ).toBeInTheDocument()
    expect(screen.getByText('Recipes created').nextSibling).toHaveTextContent(
      '4',
    )
    expect(screen.getByText('Recipes saved').nextSibling).toHaveTextContent('6')
  })

  it('shows the household they’re in after their profile, before saving from other sites', async () => {
    await renderAccount()

    const household = screen.getByRole('region', { name: 'Household' })
    const following = Node.DOCUMENT_POSITION_FOLLOWING
    expect(
      screen.getByText('Alex Tester').compareDocumentPosition(household) &
        following,
    ).toBeTruthy()
    expect(
      household.compareDocumentPosition(
        screen.getByRole('region', { name: 'Save recipes from any site' }),
      ) & following,
    ).toBeTruthy()
  })

  it('says how to install the app after the household, before saving from other sites', async () => {
    await renderAccount()

    const app = screen.getByRole('region', { name: 'Feast Planner app' })
    const following = Node.DOCUMENT_POSITION_FOLLOWING
    expect(
      screen
        .getByRole('region', { name: 'Household' })
        .compareDocumentPosition(app) & following,
    ).toBeTruthy()
    expect(
      app.compareDocumentPosition(
        screen.getByRole('region', { name: 'Save recipes from any site' }),
      ) & following,
    ).toBeTruthy()
    expect(app).toHaveClass(CARD)
  })

  it('has the notifications after installing the app, before saving from other sites', async () => {
    await renderAccount()

    const notifications = screen.getByRole('region', { name: 'Notifications' })
    const following = Node.DOCUMENT_POSITION_FOLLOWING
    expect(
      screen
        .getByRole('region', { name: 'Feast Planner app' })
        .compareDocumentPosition(notifications) & following,
    ).toBeTruthy()
    expect(
      notifications.compareDocumentPosition(
        screen.getByRole('region', { name: 'Save recipes from any site' }),
      ) & following,
    ).toBeTruthy()
    expect(notifications).toHaveClass(CARD)
    expect(
      await within(notifications).findByRole('switch', {
        name: 'Remind me of today’s meals',
      }),
    ).toBeInTheDocument()
  })

  it('asks for support after saving from other sites', async () => {
    await renderAccount()

    const support = screen.getByRole('region', {
      name: 'Support Feast Planner',
    })
    const following = Node.DOCUMENT_POSITION_FOLLOWING
    expect(
      screen
        .getByRole('region', { name: 'Save recipes from any site' })
        .compareDocumentPosition(support) & following,
    ).toBeTruthy()
    expect(support).toHaveClass(CARD)
    expect(
      await within(support).findByRole('button', { name: 'Choose Tasty' }),
    ).toBeInTheDocument()
  })

  it('doesn’t ask for support until Stripe’s keys are set', async () => {
    jest.mocked(supportConfigured).mockReturnValue(false)

    await renderAccount()

    expect(
      screen.queryByRole('region', { name: 'Support Feast Planner' }),
    ).not.toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalledWith(
      '/api/account/support',
      expect.anything(),
    )
  })

  it('names the household, with each member by first name, the owner and who’s them', async () => {
    const household = await renderAccount()

    expect(household.getByText('The Testers')).toBeInTheDocument()
    const members = household.getAllByRole('listitem').map(item => within(item))
    expect(members).toHaveLength(3)
    expect(members[0].getByText('Alex')).toBeInTheDocument()
    expect(members[0].getByText('Owner')).toBeInTheDocument()
    expect(members[0].getByText('You')).toBeInTheDocument()
    expect(members[1].getByText('Sam')).toBeInTheDocument()
    expect(members[1].queryByText(/^(Owner|You)$/)).not.toBeInTheDocument()
    expect(members[2].getByText('A member')).toBeInTheDocument()
    expect(household.queryByText('Sam Smith')).not.toBeInTheDocument()
    // A picture for whoever has one, and their initial for anyone else
    const [alex, sam] = household.getAllByRole('listitem')
    expect(sam.querySelector('img')).toHaveAttribute(
      'src',
      expect.stringContaining(encodeURIComponent('/a/sam')),
    )
    expect(alex.querySelector('img')).toBeNull()
    expect(alex).toHaveTextContent(/^AAlex/)
  })

  it('leads to the household page to manage it', async () => {
    const household = await renderAccount()

    expect(
      household.getByRole('link', { name: 'Manage household' }),
    ).toHaveAttribute('href', '/household')
    expect(
      household.queryByText('You’re not in a household.'),
    ).not.toBeInTheDocument()
  })

  it('says when they’re in no household, with a way to make or join one', async () => {
    ready()

    const household = await renderAccount()

    expect(
      household.getByText('You’re not in a household.'),
    ).toBeInTheDocument()
    expect(
      household.getByRole('link', { name: 'Make or join a household' }),
    ).toHaveAttribute('href', '/household')
    expect(household.queryByText(/invitation/)).not.toBeInTheDocument()
    expect(
      household.queryByRole('link', { name: 'Manage household' }),
    ).not.toBeInTheDocument()
  })

  it.each([
    [1, 'You have 1 invitation'],
    [2, 'You have 2 invitations'],
  ])(
    'counts the invitations to someone in no household, %i, leading to them',
    async (count, text) => {
      ready(
        undefined,
        Array.from({ length: count }, (_, index) => invitation(index + 1)),
      )

      const household = await renderAccount()

      expect(household.getByRole('link', { name: text })).toHaveAttribute(
        'href',
        '/household',
      )
    },
  )

  it('says while the household loads, and when it couldn’t', async () => {
    householdIs({ status: 'loading' })
    const { unmount } = render(<Account />)
    await screen.findByText('Alex Tester')

    expect(
      within(screen.getByRole('region', { name: 'Household' })).getByLabelText(
        'Loading your household',
      ),
    ).toBeInTheDocument()
    unmount()

    householdIs({ status: 'error', message: 'Your household couldn’t load.' })
    const household = await renderAccount()
    expect(household.getByRole('alert')).toHaveTextContent(
      'Your household couldn’t load.',
    )
  })
})
