import { render, screen, within } from '@testing-library/react'
import { HouseholdSection } from './household-section'
import { householdState } from '@/utils/household-fixtures'
import type { LoadedHousehold } from '@/hooks/types'
import type { Household, HouseholdMember, Invitation } from '@/schemas/types'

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

const ready = (
  household?: Household,
  invitations: Invitation[] = [],
): LoadedHousehold => ({
  status: 'ready',
  state: householdState({ household, invitations }),
})

describe('app/account/household-section', () => {
  it('names the household, with each member by first name, the owner and who’s them', () => {
    render(<HouseholdSection loaded={ready(HOUSEHOLD)} />)

    expect(screen.getByText('The Testers')).toBeInTheDocument()
    const items = within(screen.getByRole('list', { name: 'Members' }))
    const members = items.getAllByRole('listitem').map(item => within(item))
    expect(members).toHaveLength(3)
    expect(members[0].getByText('Alex')).toBeInTheDocument()
    expect(members[0].getByText('Owner')).toBeInTheDocument()
    expect(members[0].getByText('You')).toBeInTheDocument()
    expect(members[1].getByText('Sam')).toBeInTheDocument()
    expect(members[1].queryByText(/^(Owner|You)$/)).not.toBeInTheDocument()
    expect(members[2].getByText('A member')).toBeInTheDocument()
    expect(screen.queryByText('Sam Smith')).not.toBeInTheDocument()
    // A picture for whoever has one, and their initial for anyone else
    const [alex, sam] = items.getAllByRole('listitem')
    expect(sam.querySelector('img')).toHaveAttribute(
      'src',
      expect.stringContaining(encodeURIComponent('/a/sam')),
    )
    expect(alex.querySelector('img')).toBeNull()
    expect(alex).toHaveTextContent(/^AAlex/)
  })

  it('leads to the household page to manage it', () => {
    render(<HouseholdSection loaded={ready(HOUSEHOLD)} />)

    expect(
      screen.getByRole('link', { name: 'Manage household' }),
    ).toHaveAttribute('href', '/household')
    expect(
      screen.queryByText('You’re not in a household.'),
    ).not.toBeInTheDocument()
  })

  it('says when they’re in no household, with a way to make or join one', () => {
    render(<HouseholdSection loaded={ready()} />)

    expect(screen.getByText('You’re not in a household.')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Make or join a household' }),
    ).toHaveAttribute('href', '/household')
    expect(screen.queryByText(/invitation/)).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Manage household' }),
    ).not.toBeInTheDocument()
  })

  it.each([
    [1, 'You have 1 invitation'],
    [2, 'You have 2 invitations'],
  ])(
    'counts the invitations to someone in no household, %i, leading to them',
    (count, text) => {
      const invitations = Array.from({ length: count }, (_, index) =>
        invitation(index + 1),
      )

      render(<HouseholdSection loaded={ready(undefined, invitations)} />)

      expect(screen.getByRole('link', { name: text })).toHaveAttribute(
        'href',
        '/household',
      )
    },
  )

  it('says while the household loads, and when it couldn’t', () => {
    const { rerender } = render(
      <HouseholdSection loaded={{ status: 'loading' }} />,
    )

    expect(screen.getByLabelText('Loading your household')).toBeInTheDocument()

    rerender(
      <HouseholdSection
        loaded={{ status: 'error', message: 'Your household couldn’t load.' }}
      />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your household couldn’t load.',
    )
  })
})
