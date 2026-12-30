import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { HouseholdPage } from './household-page'
import { ModalProvider } from '@/components/modals/modal-provider'
import {
  resetHouseholdState,
  useLoadedHouseholdState,
} from '@/hooks/household-state'
import { householdState } from '@/utils/household-fixtures'
import type {
  Household,
  HouseholdInvite,
  HouseholdMember,
  HouseholdState,
  Invitation,
} from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({ redirect: jest.fn() }))
// Made by the push part of this change, and tested there
jest.mock('@/components/push', () => ({
  PushSettings: () => <section>Push settings</section>,
}))

const member = (
  userId: number,
  name: string,
  joinedAt: string,
  extra: Partial<HouseholdMember> = {},
): HouseholdMember => ({
  userId,
  name,
  image: '',
  owner: false,
  you: false,
  joinedAt,
  ...extra,
})

const ALEX = member(1, 'Alex Smith', '2026-10-01T10:00:00.000Z', {
  owner: true,
  you: true,
})
const SAM = member(2, 'Sam Lee', '2026-10-02T10:00:00.000Z')
const JO = member(3, 'Jo Park', '2026-10-03T10:00:00.000Z')

const waiting = (
  id: number,
  email: string,
  extra: Partial<HouseholdInvite> = {},
): HouseholdInvite => ({
  id,
  email,
  invitedBy: 'Alex Smith',
  expiresAt: '2026-11-07T10:00:00.000Z',
  canCancel: true,
  ...extra,
})

const household = (extra: Partial<Household> = {}): Household => ({
  id: 7,
  name: '',
  displayName: 'Alex and Sam',
  members: [ALEX, SAM],
  invites: [],
  youOwn: true,
  full: false,
  ...extra,
})

const invitation = (id: number, from: string, name: string): Invitation => ({
  id,
  from,
  household: name,
  expiresAt: '2026-11-07T10:00:00.000Z',
})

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

beforeEach(() => {
  resetHouseholdState()
  replies = {}
  shows({ invitations: [] })
  jest.mocked(useSession).mockReturnValue({ status: 'authenticated' } as never)
  globalThis.fetch = jest.fn((url: string, init?: RequestInit) =>
    reply(
      replies[`${init?.method ?? 'GET'} ${url}`] ?? {
        status: 500,
        body: { message: `No reply for ${url}` },
      },
    ),
  ) as never
})

// The calls made with a method, to an address when it's given
const calls = (method: string, url?: string) =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(
      ([to, init]) =>
        ((init as RequestInit)?.method ?? 'GET') === method &&
        (!url || to === url),
    )

const sentBody = (method: string, url: string) =>
  JSON.parse(calls(method, url)[0][1]?.body as string)

function renderPage() {
  return render(
    <ModalProvider>
      <HouseholdPage />
    </ModalProvider>,
  )
}

const heading = () => screen.findByRole('heading', { level: 1 })
const members = () =>
  within(screen.getByRole('region', { name: 'Members' }))
    .getAllByRole('listitem')
    .map(row => row.textContent)

const invitations = () =>
  screen.getByRole('list', { name: 'Invitations to you' })

// What the Invitations section says it did
const invitesStatus = () =>
  within(screen.getByRole('region', { name: 'Invitations' })).getByRole(
    'status',
  )

// Opens the confirmation for a button, and says yes
async function confirm(button: string, title: string, yes: string) {
  await userEvent.click(await screen.findByRole('button', { name: button }))
  const dialog = await screen.findByRole('dialog', { name: title })
  const message = dialog.textContent
  await userEvent.click(within(dialog).getByRole('button', { name: yes }))
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  )
  return message
}

// What the notifications setting says it did
const planNoticesStatus = () =>
  within(screen.getByRole('region', { name: 'Notifications' })).getByRole(
    'status',
  )

describe('components/household', () => {
  it('sends people who are signed out home', () => {
    jest
      .mocked(useSession)
      .mockReturnValue({ status: 'unauthenticated' } as never)
    // The real redirect throws, so nothing after it loads
    globalThis.fetch = jest.fn(() => new Promise(() => {})) as never

    renderPage()

    expect(redirect).toHaveBeenCalledWith('/')
  })

  it('says when it can’t be loaded', async () => {
    replies['GET /api/household'] = { status: 500 }

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your household couldn’t be loaded. Refresh the page to try again.',
    )
  })

  describe('not in a household', () => {
    it('says what one is, and offers to make one', async () => {
      renderPage()

      expect(await heading()).toHaveTextContent('Household')
      expect(
        screen.getByText(
          'A household is the people you cook and shop with. Invite up to 4 others by email. Your pantry and the swaps you keep, if you have them, become the household’s.',
        ),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('textbox', { name: 'Name (optional)' }),
      ).toHaveAttribute('maxLength', '50')
    })

    it('makes one with the name given, trimmed', async () => {
      replies['POST /api/household'] = {
        status: 201,
        body: {
          household: household({
            name: 'The Smiths',
            displayName: 'The Smiths',
            members: [ALEX],
          }),
        },
      }
      renderPage()

      await userEvent.type(
        await screen.findByRole('textbox', { name: 'Name (optional)' }),
        '  The Smiths ',
      )
      await userEvent.click(
        screen.getByRole('button', { name: 'Make household' }),
      )

      expect(await heading()).toHaveTextContent('The Smiths')
      expect(await heading()).toHaveFocus()
      expect(sentBody('POST', '/api/household')).toEqual({
        name: 'The Smiths',
      })
      expect(members()).toEqual(['AAlex SmithOwnerYou'])
    })

    it('makes one without a name', async () => {
      replies['POST /api/household'] = {
        status: 201,
        body: {
          household: household({ displayName: 'Alex', members: [ALEX] }),
        },
      }
      renderPage()

      await userEvent.click(
        await screen.findByRole('button', { name: 'Make household' }),
      )

      expect(await heading()).toHaveTextContent('Alex')
      expect(sentBody('POST', '/api/household')).toEqual({ name: '' })
    })

    it('says why one couldn’t be made, in the server’s words', async () => {
      replies['POST /api/household'] = {
        status: 409,
        body: {
          error: 'ALREADY_IN_HOUSEHOLD',
          message: 'Leave your household to join another.',
        },
      }
      renderPage()

      await userEvent.click(
        await screen.findByRole('button', { name: 'Make household' }),
      )

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Leave your household to join another.',
      )
    })
  })

  describe('invitations to you', () => {
    it('shows them first, saying who sent each and from where', async () => {
      shows({
        invitations: [
          invitation(30, 'Pat Doe', 'The Does'),
          invitation(31, 'Kim', ''),
        ],
      })

      renderPage()

      const rows = within(await screen.findByRole('list')).getAllByRole(
        'listitem',
      )
      expect(rows.map(row => row.querySelector('p')?.textContent)).toEqual([
        'Pat Doe invited you to join The Does',
        'Kim invited you to join their household',
      ])
      // Before making one of your own
      const form = screen.getByRole('textbox', { name: 'Name (optional)' })
      expect(
        invitations().compareDocumentPosition(form) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
      expect(
        within(rows[0]).getByRole('button', { name: 'Accept' }),
      ).toHaveAccessibleDescription('Pat Doe invited you to join The Does')
    })

    it('joins the household on accepting', async () => {
      shows({ invitations: [invitation(30, 'Pat Doe', 'The Does')] })
      replies['POST /api/invitations/30/accept'] = {
        body: {
          household: household({
            id: 9,
            name: 'The Does',
            displayName: 'The Does',
            youOwn: false,
            members: [
              member(5, 'Pat Doe', '2026-09-01T10:00:00.000Z', {
                owner: true,
              }),
              { ...ALEX, owner: false },
            ],
          }),
        },
      }
      renderPage()

      await userEvent.click(
        await screen.findByRole('button', { name: 'Accept' }),
      )

      expect(await heading()).toHaveTextContent('The Does')
      expect(members()).toEqual(['PPat DoeOwner', 'AAlex SmithYou'])
      expect(
        screen.queryByRole('list', { name: 'Invitations to you' }),
      ).not.toBeInTheDocument()
    })

    it('declines one, taking it off the page', async () => {
      shows({ invitations: [invitation(30, 'Pat Doe', 'The Does')] })
      replies['POST /api/invitations/30/decline'] = { status: 204 }
      renderPage()

      await userEvent.click(
        await screen.findByRole('button', { name: 'Decline' }),
      )

      await waitFor(() =>
        expect(
          screen.queryByText(/invited you to join/),
        ).not.toBeInTheDocument(),
      )
      expect(calls('POST')).toHaveLength(1)
      // Not lost with the button, as none are left
      expect(await heading()).toHaveFocus()
    })

    it('moves focus to the next invitation once one’s declined', async () => {
      shows({
        invitations: [
          invitation(30, 'Pat Doe', 'The Does'),
          invitation(31, 'Kim', ''),
        ],
      })
      replies['POST /api/invitations/30/decline'] = { status: 204 }
      renderPage()
      const [first] = await screen.findAllByRole('button', { name: 'Decline' })
      first.focus()

      await userEvent.keyboard('{Enter}')

      await waitFor(() =>
        expect(screen.queryByText(/Pat Doe invited/)).not.toBeInTheDocument(),
      )
      expect(screen.getByRole('button', { name: 'Accept' })).toHaveFocus()
      expect(
        screen.getByRole('button', { name: 'Accept' }),
      ).toHaveAccessibleDescription('Kim invited you to join their household')
    })

    it('shows the server’s message when accepting while in a household', async () => {
      shows({
        household: household(),
        invitations: [invitation(30, 'Pat Doe', 'The Does')],
      })
      replies['POST /api/invitations/30/accept'] = {
        status: 409,
        body: {
          error: 'ALREADY_IN_HOUSEHOLD',
          message: 'Leave your household to join another.',
        },
      }
      renderPage()

      await userEvent.click(
        await screen.findByRole('button', { name: 'Accept' }),
      )

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Leave your household to join another.',
      )
      expect(await heading()).toHaveTextContent('Alex and Sam')
      expect(invitations()).toBeInTheDocument()
    })

    it('loads them again when one has gone, keeping the message', async () => {
      shows({ invitations: [invitation(30, 'Pat Doe', 'The Does')] })
      replies['POST /api/invitations/30/accept'] = {
        status: 404,
        body: {
          error: 'NOT_FOUND',
          message: 'That invitation isn’t there anymore.',
        },
      }
      renderPage()
      await screen.findByText(/invited you to join/)
      shows({ invitations: [] })

      await userEvent.click(screen.getByRole('button', { name: 'Accept' }))

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'That invitation isn’t there anymore.',
      )
      await waitFor(() =>
        expect(
          screen.queryByText(/invited you to join/),
        ).not.toBeInTheDocument(),
      )
      // As it went with the invitation once it was loaded again
      await waitFor(async () => expect(await heading()).toHaveFocus())
    })

    it('catches up when the tab comes back into view', async () => {
      renderPage()
      await heading()

      shows({ invitations: [invitation(30, 'Pat Doe', 'The Does')] })
      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'))
      })

      expect(
        await screen.findByText('Pat Doe invited you to join The Does'),
      ).toBeInTheDocument()
    })
  })

  describe('in a household', () => {
    it('shows its name as the heading, and who’s in it', async () => {
      shows({
        household: household({
          members: [
            { ...ALEX, image: 'https://lh3.googleusercontent.com/a/alex' },
            SAM,
            member(4, '', '2026-10-04T10:00:00.000Z'),
          ],
        }),
        invitations: [],
      })

      renderPage()

      expect(await heading()).toHaveTextContent('Alex and Sam')
      expect(members()).toEqual([
        'Alex SmithOwnerYou',
        'SSam LeeRemove',
        'A memberRemove',
      ])
      expect(
        screen
          .getByRole('region', { name: 'Members' })
          .querySelector('img')
          ?.getAttribute('src'),
      ).toContain('lh3.googleusercontent.com')
      expect(screen.queryByText(/A household is the people/)).toBeNull()
    })

    it('renames it', async () => {
      shows({
        household: household({ name: 'Home', displayName: 'Home' }),
        invitations: [],
      })
      replies['PATCH /api/household'] = {
        body: {
          household: household({
            name: 'The Smiths',
            displayName: 'The Smiths',
          }),
        },
      }
      renderPage()

      await userEvent.click(
        await screen.findByRole('button', { name: 'Rename' }),
      )
      const field = screen.getByRole('textbox', { name: 'Household name' })
      expect(field).toHaveValue('Home')
      expect(field).toHaveFocus()
      await userEvent.clear(field)
      await userEvent.type(field, 'The Smiths ')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))

      expect(await heading()).toHaveTextContent('The Smiths')
      expect(sentBody('PATCH', '/api/household')).toEqual({
        name: 'The Smiths',
      })
      expect(
        screen.queryByRole('textbox', { name: 'Household name' }),
      ).toBeNull()
      expect(screen.getByRole('button', { name: 'Rename' })).toHaveFocus()
    })

    it('goes back to its members’ names when the name is cleared', async () => {
      shows({
        household: household({ name: 'Home', displayName: 'Home' }),
        invitations: [],
      })
      replies['PATCH /api/household'] = { body: { household: household() } }
      renderPage()

      await userEvent.click(
        await screen.findByRole('button', { name: 'Rename' }),
      )
      const field = screen.getByRole('textbox', { name: 'Household name' })
      expect(field).toHaveAccessibleDescription(
        'Leave it empty to name it after the people in it.',
      )
      await userEvent.clear(field)
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))

      expect(await heading()).toHaveTextContent('Alex and Sam')
      expect(sentBody('PATCH', '/api/household')).toEqual({ name: '' })
    })

    it('keeps the form open, saying why, when renaming fails', async () => {
      shows({ household: household(), invitations: [] })
      replies['PATCH /api/household'] = {
        status: 400,
        body: { error: 'INVALID_NAME', message: 'Use up to 50 characters.' },
      }
      renderPage()

      await userEvent.click(
        await screen.findByRole('button', { name: 'Rename' }),
      )
      await userEvent.type(
        screen.getByRole('textbox', { name: 'Household name' }),
        'Home',
      )
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Use up to 50 characters.',
      )
      expect(
        screen.getByRole('textbox', { name: 'Household name' }),
      ).toHaveValue('Home')
    })

    it('stops renaming on Cancel or Escape', async () => {
      shows({ household: household(), invitations: [] })
      renderPage()

      await userEvent.click(
        await screen.findByRole('button', { name: 'Rename' }),
      )
      await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(
        screen.queryByRole('textbox', { name: 'Household name' }),
      ).toBeNull()

      await userEvent.click(screen.getByRole('button', { name: 'Rename' }))
      await userEvent.keyboard('{Escape}')
      expect(
        screen.queryByRole('textbox', { name: 'Household name' }),
      ).toBeNull()
      expect(screen.getByRole('button', { name: 'Rename' })).toHaveFocus()
      expect(calls('PATCH')).toHaveLength(0)
    })

    it('lets the owner remove someone else, once they’re sure', async () => {
      shows({ household: household(), invitations: [] })
      replies['DELETE /api/household/members/2'] = { status: 204 }
      renderPage()
      await heading()
      expect(
        screen.queryByRole('button', { name: 'Remove Alex Smith' }),
      ).not.toBeInTheDocument()
      shows({
        household: household({ displayName: 'Alex', members: [ALEX] }),
        invitations: [],
      })

      const message = await confirm(
        'Remove Sam Lee',
        'Remove Sam Lee?',
        'Remove',
      )

      expect(message).toContain(
        'Sam Lee won’t be in your household anymore. You can invite them again.',
      )
      expect(calls('DELETE')).toEqual([
        ['/api/household/members/2', expect.anything()],
      ])
      await waitFor(() => expect(members()).toEqual(['AAlex SmithOwnerYou']))
      // Its name is its members' names, which the API puts together
      expect(await heading()).toHaveTextContent('Alex')
      // Not lost with their Remove button, as there's no other
      expect(screen.getByRole('heading', { name: 'Members' })).toHaveFocus()
      expect(
        within(screen.getByRole('region', { name: 'Members' })).getByRole(
          'status',
        ),
      ).toHaveTextContent('Sam Lee was removed.')
    })

    it('moves focus to the next Remove button once someone’s removed', async () => {
      shows({
        household: household({ members: [ALEX, SAM, JO] }),
        invitations: [],
      })
      replies['DELETE /api/household/members/2'] = { status: 204 }
      renderPage()
      await heading()
      shows({
        household: household({ members: [ALEX, JO] }),
        invitations: [],
      })

      await confirm('Remove Sam Lee', 'Remove Sam Lee?', 'Remove')

      await waitFor(() =>
        expect(members()).toEqual(['AAlex SmithOwnerYou', 'JJo ParkRemove']),
      )
      expect(
        screen.getByRole('button', { name: 'Remove Jo Park' }),
      ).toHaveFocus()
    })

    it('doesn’t remove anyone until the owner’s sure', async () => {
      shows({ household: household(), invitations: [] })
      renderPage()

      await userEvent.click(
        await screen.findByRole('button', { name: 'Remove Sam Lee' }),
      )
      const dialog = await screen.findByRole('dialog', {
        name: 'Remove Sam Lee?',
      })
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Cancel' }),
      )

      expect(calls('DELETE')).toHaveLength(0)
      expect(members()).toHaveLength(2)
    })

    it('lets nobody but the owner remove anyone', async () => {
      shows({
        household: household({
          youOwn: false,
          members: [{ ...ALEX, you: false }, { ...SAM, you: true }, JO],
        }),
        invitations: [],
      })

      renderPage()

      await heading()
      expect(
        screen.queryByRole('button', { name: /^Remove/ }),
      ).not.toBeInTheDocument()
    })

    it('shows invitations waiting, cancelled where allowed', async () => {
      shows({
        household: household({
          full: false,
          invites: [
            waiting(40, 'kim@example.com'),
            waiting(41, 'lee@example.com', {
              invitedBy: 'Sam Lee',
              canCancel: false,
            }),
          ],
        }),
        invitations: [],
      })
      replies['DELETE /api/household/invites/40'] = { status: 204 }
      renderPage()

      const list = await screen.findByRole('list', {
        name: 'Waiting for an answer',
      })
      expect(
        within(list)
          .getAllByRole('listitem')
          .map(row => row.querySelector('p')?.textContent),
      ).toEqual([
        'kim@example.com, invited by Alex Smith, waiting for an answer',
        'lee@example.com, invited by Sam Lee, waiting for an answer',
      ])
      expect(
        screen.queryByRole('button', {
          name: 'Cancel the invitation to lee@example.com',
        }),
      ).not.toBeInTheDocument()

      await userEvent.click(
        screen.getByRole('button', {
          name: 'Cancel the invitation to kim@example.com',
        }),
      )

      await waitFor(() =>
        expect(screen.queryByText('kim@example.com')).not.toBeInTheDocument(),
      )
      expect(calls('DELETE')).toEqual([
        ['/api/household/invites/40', expect.anything()],
      ])
      // No other to cancel, so to inviting someone else
      expect(
        screen.getByRole('textbox', { name: 'Email address' }),
      ).toHaveFocus()
      expect(invitesStatus()).toHaveTextContent(
        'Invitation to kim@example.com cancelled.',
      )
    })

    it('makes room to invite again once one’s cancelled', async () => {
      shows({
        household: household({
          members: [ALEX, SAM, JO],
          invites: [waiting(40, 'kim@example.com'), waiting(41, 'lee@x.com')],
          full: true,
        }),
        invitations: [],
      })
      replies['DELETE /api/household/invites/40'] = { status: 204 }
      renderPage()
      await heading()
      expect(
        screen.queryByRole('textbox', { name: 'Email address' }),
      ).toBeNull()

      await userEvent.click(
        screen.getByRole('button', {
          name: 'Cancel the invitation to kim@example.com',
        }),
      )

      expect(
        await screen.findByRole('textbox', { name: 'Email address' }),
      ).toBeInTheDocument()
      // Not lost with the button, which went with its invitation
      expect(
        screen.getByRole('button', {
          name: 'Cancel the invitation to lee@x.com',
        }),
      ).toHaveFocus()
    })

    it('sends an invitation, saying it was sent', async () => {
      shows({ household: household(), invitations: [] })
      replies['POST /api/household/invites'] = {
        status: 201,
        body: {
          household: household({ invites: [waiting(42, 'kim@example.com')] }),
        },
      }
      renderPage()

      const field = await screen.findByRole('textbox', {
        name: 'Email address',
      })
      await userEvent.type(field, ' Kim@Example.com ')
      await userEvent.click(
        screen.getByRole('button', { name: 'Send invitation' }),
      )

      expect(
        await screen.findByText('Invitation sent to kim@example.com.'),
      ).toHaveAttribute('role', 'status')
      expect(sentBody('POST', '/api/household/invites')).toEqual({
        email: 'kim@example.com',
      })
      expect(field).toHaveValue('')
      expect(
        within(
          screen.getByRole('list', { name: 'Waiting for an answer' }),
        ).getByText('kim@example.com'),
      ).toBeInTheDocument()
      // Back to the address, for another, as the button was disabled
      expect(field).toHaveFocus()
    })

    it('says what the server refused, in its words', async () => {
      shows({ household: household(), invitations: [] })
      replies['POST /api/household/invites'] = {
        status: 400,
        body: { error: 'SELF_INVITE', message: 'That’s your own address.' },
      }
      renderPage()

      await userEvent.type(
        await screen.findByRole('textbox', { name: 'Email address' }),
        'alex@example.com',
      )
      await userEvent.click(
        screen.getByRole('button', { name: 'Send invitation' }),
      )

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'That’s your own address.',
      )
      expect(invitesStatus()).toHaveTextContent('')
    })

    it('can’t send an invitation offline, saying why', async () => {
      shows({ household: household(), invitations: [] })
      jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
      renderPage()

      const send = await screen.findByRole('button', {
        name: 'Send invitation',
      })

      expect(send).toBeDisabled()
      expect(send).toHaveAccessibleDescription(
        'You’re offline. Try again once you’re connected.',
      )
      jest.restoreAllMocks()
    })

    it('asks for an email address before sending anything', async () => {
      shows({ household: household(), invitations: [] })
      renderPage()

      await userEvent.type(
        await screen.findByRole('textbox', { name: 'Email address' }),
        'not an address',
      )
      await userEvent.click(
        screen.getByRole('button', { name: 'Send invitation' }),
      )

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Enter an email address.',
      )
      expect(calls('POST')).toHaveLength(0)
    })

    it('says when it’s full, in place of inviting', async () => {
      shows({
        household: household({
          members: [ALEX, SAM, JO],
          invites: [waiting(40, 'kim@example.com'), waiting(41, 'lee@x.com')],
          full: true,
        }),
        invitations: [],
      })

      renderPage()

      expect(
        await screen.findByText(
          'Your household is full. It can have up to 5 people, counting invitations waiting for an answer.',
        ),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('textbox', { name: 'Email address' }),
      ).not.toBeInTheDocument()
    })

    it('still says an invitation was sent when it fills the household', async () => {
      shows({
        household: household({
          members: [ALEX, SAM, JO],
          invites: [waiting(40, 'kim@example.com')],
        }),
        invitations: [],
      })
      replies['POST /api/household/invites'] = {
        status: 201,
        body: {
          household: household({
            members: [ALEX, SAM, JO],
            invites: [waiting(40, 'kim@example.com'), waiting(41, 'lee@x.com')],
            full: true,
          }),
        },
      }
      renderPage()

      await userEvent.type(
        await screen.findByRole('textbox', { name: 'Email address' }),
        'lee@x.com{Enter}',
      )

      expect(
        await screen.findByText('Invitation sent to lee@x.com.'),
      ).toBeInTheDocument()
      // On the line in place of the form, which had focus and has gone
      expect(screen.getByText(/^Your household is full/)).toHaveFocus()
    })

    it('lets a member leave, once they’re sure', async () => {
      shows({
        household: household({
          youOwn: false,
          members: [
            { ...ALEX, you: false },
            { ...SAM, you: true },
          ],
        }),
        invitations: [],
      })
      replies['DELETE /api/household/members/2'] = { status: 204 }
      renderPage()
      await heading()
      shows({ invitations: [] })

      const message = await confirm(
        'Leave household',
        'Leave your household?',
        'Leave household',
      )

      expect(message).toContain(
        'You won’t be in this household anymore. Someone in it can invite you again.',
      )
      expect(calls('DELETE')).toEqual([
        ['/api/household/members/2', expect.anything()],
      ])
      expect(await heading()).toHaveTextContent('Household')
      expect(await heading()).toHaveFocus()
      expect(
        screen.getByRole('button', { name: 'Make household' }),
      ).toBeInTheDocument()
    })

    it('tells the owner who’ll own it next when they leave', async () => {
      shows({
        household: household({ members: [ALEX, SAM, JO] }),
        invitations: [],
      })
      replies['DELETE /api/household/members/1'] = { status: 204 }
      renderPage()
      await heading()

      const message = await confirm(
        'Leave household',
        'Leave your household?',
        'Leave household',
      )

      // Sam joined before Jo
      expect(message).toContain(
        'You won’t be in this household anymore, and Sam Lee will become its owner.',
      )
      expect(calls('DELETE')).toEqual([
        ['/api/household/members/1', expect.anything()],
      ])
    })

    it('tells the last one in it that leaving deletes it', async () => {
      shows({
        household: household({
          displayName: 'Alex',
          members: [ALEX],
          invites: [waiting(40, 'kim@example.com')],
        }),
        invitations: [],
      })
      replies['DELETE /api/household/members/1'] = { status: 204 }
      renderPage()
      await heading()

      const message = await confirm(
        'Leave household',
        'Leave your household?',
        'Leave household',
      )

      expect(message).toContain(
        'You’re the last one in it, so the household and its invitations will be deleted.',
      )
    })

    it('stays in it, saying why, when leaving fails', async () => {
      shows({ household: household(), invitations: [] })
      replies['DELETE /api/household/members/1'] = {
        status: 500,
        body: { message: 'Something went wrong.' },
      }
      renderPage()
      await heading()

      await userEvent.click(
        screen.getByRole('button', { name: 'Leave household' }),
      )
      const dialog = await screen.findByRole('dialog')
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Leave household' }),
      )

      expect(
        await within(dialog).findByText('Something went wrong.'),
      ).toBeInTheDocument()
    })
  })

  describe('being told when someone plans meals', () => {
    const NOTICES = '/api/household/notices'
    const NAME = 'Tell me when someone plans meals for the household'

    // What the bell would show, from the household state the page shares
    function Bell() {
      const loaded = useLoadedHouseholdState()
      return loaded.status === 'ready' ? (
        <p>{`Bell knows ${loaded.state.planNotices ? 'on' : 'off'}`}</p>
      ) : undefined
    }

    function renderWithBell() {
      return render(
        <ModalProvider>
          <HouseholdPage />
          <Bell />
        </ModalProvider>,
      )
    }

    const toggle = () => screen.findByRole('switch', { name: NAME })
    it('is on at first, with the notifications on this device after it', async () => {
      shows({ household: household() })
      renderPage()

      const on = await toggle()
      expect(on).toBeChecked()
      expect(on).toHaveAccessibleDescription(
        'In the bell, and on devices with notifications on.',
      )
      expect(
        screen.getByRole('region', { name: 'Notifications' }),
      ).toContainElement(on)
      expect(
        on.compareDocumentPosition(screen.getByText('Push settings')) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
      // Big enough to tap
      expect(on.closest('label')).toHaveClass('min-h-11')
    })

    it('isn’t there out of a household', async () => {
      renderPage()

      await screen.findByRole('button', { name: 'Make household' })
      expect(screen.queryByRole('switch', { name: NAME })).toBeNull()
    })

    it('saves turning it off at once, saying so', async () => {
      shows({ household: household() })
      replies[`PATCH ${NOTICES}`] = { status: 204 }
      renderWithBell()

      await userEvent.click(await toggle())

      expect(await toggle()).not.toBeChecked()
      expect(screen.getByText('Bell knows off')).toBeInTheDocument()
      expect(sentBody('PATCH', NOTICES)).toEqual({ planNotices: false })
      expect(
        await within(planNoticesStatus()).findByText('Saved'),
      ).toBeInTheDocument()
      expect(await toggle()).toHaveFocus()
    })

    it('turns it back on', async () => {
      shows({ household: household(), planNotices: false })
      replies[`PATCH ${NOTICES}`] = { status: 204 }
      renderWithBell()
      expect(await toggle()).not.toBeChecked()

      await userEvent.click(await toggle())

      expect(await toggle()).toBeChecked()
      expect(sentBody('PATCH', NOTICES)).toEqual({ planNotices: true })
      expect(
        await within(planNoticesStatus()).findByText('Saved'),
      ).toBeInTheDocument()
      expect(screen.getByText('Bell knows on')).toBeInTheDocument()
    })

    it('goes back, saying why, when it can’t be saved', async () => {
      shows({ household: household() })
      replies[`PATCH ${NOTICES}`] = {
        status: 500,
        body: { message: 'That setting couldn’t be saved. Try again.' },
      }
      renderWithBell()

      await userEvent.click(await toggle())

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'That setting couldn’t be saved. Try again.',
      )
      expect(await toggle()).toBeChecked()
      expect(screen.getByText('Bell knows on')).toBeInTheDocument()
      expect(planNoticesStatus()).toHaveTextContent('')
    })

    it('saves one change at a time', async () => {
      shows({ household: household() })
      renderPage()
      const on = await toggle()
      let answer: VoidFunction | undefined
      jest.mocked(globalThis.fetch).mockImplementationOnce(
        () =>
          new Promise(resolve => {
            answer = () => resolve({ ok: true, status: 204 } as Response)
          }),
      )

      await userEvent.click(on)
      await userEvent.click(on)

      expect(calls('PATCH', NOTICES)).toHaveLength(1)
      expect(on).not.toBeChecked()
      await act(async () => answer?.())
      expect(
        await within(planNoticesStatus()).findByText('Saved'),
      ).toBeInTheDocument()
    })
  })

  it('ends with the notification settings for this device', async () => {
    shows({ household: household(), invitations: [] })

    renderPage()

    const settings = await screen.findByText('Push settings')
    expect(settings.nextSibling).toBeNull()
    expect(
      screen
        .getByRole('button', { name: 'Leave household' })
        .compareDocumentPosition(settings) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })
})
