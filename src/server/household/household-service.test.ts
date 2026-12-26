/** @jest-environment node */
import { after } from 'next/server'
import * as mealPlanRepository from '../meal-plan/meal-plan-repository'
import * as planNoticeRepository from '../plan-notice/plan-notice-repository'
import { libraryRecipeIds, visibleRecipeIds } from '../recipe/recipe-access'
import * as repository from './household-repository'
import {
  acceptInvitation,
  cancelInvite,
  createHousehold,
  declineInvitation,
  getState,
  invite,
  removeMember,
  renameHousehold,
} from './household-service'
import { HOUSEHOLD_LIMITS as LIMITS } from '@/constants'
import { planNoticeService } from '@/server/plan-notice'
import { pushService } from '@/server/push'

jest.mock('server-only', () => ({}))
jest.mock('next/server', () => ({ after: jest.fn() }))
jest.mock('@/server/push', () => ({
  pushService: { notify: jest.fn(), pushConfigured: jest.fn() },
}))
jest.mock('@/server/plan-notice', () => ({
  planNoticeService: { noticesFor: jest.fn() },
}))
jest.mock('../plan-notice/plan-notice-repository', () => ({
  deleteNoticesOf: jest.fn(),
}))
jest.mock('../meal-plan/meal-plan-repository', () => ({
  findUpcomingRecipeIds: jest.fn(),
  deleteUpcomingMeals: jest.fn(),
}))
jest.mock('../recipe/recipe-access', () => ({
  libraryRecipeIds: jest.fn(),
  visibleRecipeIds: jest.fn(),
}))
jest.mock('./household-repository', () => ({
  changeHousehold: jest.fn(),
  findMembership: jest.fn(),
  findAccount: jest.fn(),
  findHouseholdOf: jest.fn(),
  findMembers: jest.fn(),
  createHousehold: jest.fn(),
  renameHouseholdOf: jest.fn(),
  addMember: jest.fn(),
  movePantryIn: jest.fn(),
  removeMember: jest.fn(),
  deleteHousehold: jest.fn(),
  deleteExpired: jest.fn(),
  deleteExpiredOf: jest.fn(),
  countInvites: jest.fn(),
  countSent: jest.fn(),
  countSentBy: jest.fn(),
  renewInvite: jest.fn(),
  addInvite: jest.fn(),
  findInvite: jest.fn(),
  deleteInvite: jest.fn(),
  findInvitationsTo: jest.fn(),
  findInvitationTo: jest.fn(),
  declineInvitationTo: jest.fn(),
  findUserIdsByEmail: jest.fn(),
}))

const repo = jest.mocked(repository)
const push = jest.mocked(pushService)
const mealPlans = jest.mocked(mealPlanRepository)
const notices = jest.mocked(planNoticeService)
const noticeRepo = jest.mocked(planNoticeRepository)
const inLibrary = jest.mocked(libraryRecipeIds)
const visible = jest.mocked(visibleRecipeIds)

// The transaction changes to the household are made in, one at a time
const TX = { transaction: 'household' } as never
const HOUSEHOLD = 40
const NOW = new Date('2026-10-24T12:00:00.000Z')
const DAY_MS = 86_400_000
const IN_A_WEEK = new Date(NOW.getTime() + 7 * DAY_MS)

type Person = { id: number; name: string | null; email: string }

const ALEX: Person = { id: 1, name: 'Alex Smith', email: 'alex@example.com' }
// Google can give an address with capitals in it
const SAM: Person = { id: 2, name: 'Sam  Jones', email: 'Sam@Example.com' }
const JO: Person = { id: 3, name: 'Jo', email: 'jo@example.com' }
const KIM: Person = { id: 4, name: 'Kim Lee', email: 'kim@example.com' }
const NONAME: Person = { id: 5, name: '', email: 'noname@example.com' }
// Someone outside the household
const PAT: Person = { id: 9, name: 'Pat Doe', email: 'Pat@Example.com' }
const PEOPLE = [ALEX, SAM, JO, KIM, NONAME, PAT]

type StoredInvite = {
  id: number
  email: string
  invitedBy?: Person
  expiresAt?: Date
}

// A member as stored, in the order they joined
const storedMember = (person: Person, index: number) => ({
  userId: person.id,
  joinedAt: new Date(Date.UTC(2026, 9, 1 + index)),
  user: { name: person.name, image: `https://img.example.com/${person.id}` },
})

const storedInvite = ({ id, email, invitedBy, expiresAt }: StoredInvite) => ({
  id,
  email,
  // eslint-disable-next-line unicorn/no-null -- how Prisma gives a sender who's gone
  invitedById: invitedBy?.id ?? null,
  expiresAt: expiresAt ?? IN_A_WEEK,
  // eslint-disable-next-line unicorn/no-null -- as above
  invitedBy: invitedBy ? { name: invitedBy.name } : null,
})

/** A household with these members, in the order they joined, the first its owner. */
function household(
  members: Person[],
  {
    id = HOUSEHOLD,
    name = '',
    invites = [],
  }: { id?: number; name?: string; invites?: StoredInvite[] } = {},
) {
  const isMember = (userId: number) =>
    members.some(member => member.id === userId)
  repo.findMembership.mockImplementation(async userId =>
    isMember(userId) ? { householdId: id } : undefined,
  )
  repo.findHouseholdOf.mockImplementation(async userId =>
    isMember(userId)
      ? {
          id,
          name,
          members: members.map((member, index) => storedMember(member, index)),
          invites: invites.map(invite => storedInvite(invite)),
        }
      : undefined,
  )
  repo.findMembers.mockResolvedValue({
    name,
    members: members.map(member => ({
      userId: member.id,
      user: { name: member.name, email: member.email },
    })),
  })
  repo.countInvites.mockResolvedValue(invites.length)
}

// Which of the household's invitations someone can cancel
async function cancellable(userId: number) {
  const { household: seen } = await getState(userId, NOW)
  return seen?.invites.map(({ canCancel }) => canCancel)
}

// Runs what was left for after the response, as Next does once it's sent
const afterResponse = () =>
  Promise.all(
    jest
      .mocked(after)
      .mock.calls.map(([task]) => (typeof task === 'function' ? task() : task)),
  )

// Meals from yesterday on, in UTC, may still be to come somewhere
const FROM = new Date('2026-10-23T00:00:00.000Z')

// The recipes of each plan's meals still to come, and what's in each
// person's library once the change is made: the recipes they or anyone
// still in their household saved. Anyone can see the public ones too. In
// these tests, Alex made recipe 10, Sam 20 and Jo 30, and 40 is someone
// else's public recipe
function plans({
  own,
  household: ours = [],
  library,
  publicIds = [],
}: {
  own: Record<number, number[]>
  household?: number[]
  library: Record<number, number[]>
  publicIds?: number[]
}) {
  mealPlans.findUpcomingRecipeIds.mockImplementation(async scope =>
    scope.name === 'household' ? ours : (own[scope.userId] ?? []),
  )
  const has = (userId: number) => (id: number) =>
    library[userId]?.includes(id) ?? false
  inLibrary.mockImplementation(
    async (userId, recipeIds) => new Set(recipeIds.filter(has(userId))),
  )
  visible.mockImplementation(
    async (userId, recipeIds) =>
      new Set(
        recipeIds.filter(id => has(userId)(id) || publicIds.includes(id)),
      ),
  )
}

// What came off which plan
const deleted = () =>
  mealPlans.deleteUpcomingMeals.mock.calls.map(([scope, from, ids, db]) => {
    expect(from).toEqual(FROM)
    expect(db).toBe(TX)
    return [
      scope.name === 'household'
        ? `household ${scope.householdId}`
        : scope.userId,
      ids,
    ]
  })

// Who was notified, and what of
const notified = () =>
  push.notify.mock.calls.filter(([userIds]) => userIds.length > 0)

beforeEach(() => {
  repo.changeHousehold.mockImplementation(async (_id, change) => change(TX))
  repo.findAccount.mockImplementation(async userId => {
    const person = PEOPLE.find(({ id }) => id === userId)
    return person && { name: person.name, email: person.email }
  })
  repo.findMembership.mockResolvedValue(undefined as never)
  repo.findInvitationsTo.mockResolvedValue([])
  repo.createHousehold.mockResolvedValue({ id: HOUSEHOLD })
  repo.renameHouseholdOf.mockResolvedValue(true)
  repo.addMember.mockResolvedValue(true)
  repo.deleteInvite.mockResolvedValue(true)
  repo.renewInvite.mockResolvedValue(false)
  repo.countSent.mockResolvedValue(0)
  repo.countSentBy.mockResolvedValue(0)
  repo.findUserIdsByEmail.mockResolvedValue([])
  push.pushConfigured.mockReturnValue(true)
  push.notify.mockResolvedValue(undefined as never)
  mealPlans.findUpcomingRecipeIds.mockResolvedValue([])
  notices.noticesFor.mockResolvedValue({
    notices: [],
    noticesAt: NOW.toISOString(),
    planNotices: true,
  })
  inLibrary.mockResolvedValue(new Set())
  visible.mockResolvedValue(new Set())
})

describe('server/household/household-service', () => {
  describe('getState', () => {
    it('gives the household as a member sees it, the owner first, then by joining', async () => {
      household([ALEX, SAM, JO], {
        invites: [{ id: 70, email: 'kim@example.com', invitedBy: SAM }],
      })

      const { household: seen } = await getState(SAM.id, NOW)

      expect(seen).toEqual({
        id: HOUSEHOLD,
        name: '',
        displayName: 'Alex, Sam and Jo',
        members: [
          {
            userId: ALEX.id,
            name: 'Alex Smith',
            image: 'https://img.example.com/1',
            owner: true,
            you: false,
            joinedAt: '2026-10-01T00:00:00.000Z',
          },
          {
            userId: SAM.id,
            name: 'Sam  Jones',
            image: 'https://img.example.com/2',
            owner: false,
            you: true,
            joinedAt: '2026-10-02T00:00:00.000Z',
          },
          expect.objectContaining({ userId: JO.id, owner: false, you: false }),
        ],
        invites: [
          {
            id: 70,
            email: 'kim@example.com',
            invitedBy: 'Sam  Jones',
            expiresAt: IN_A_WEEK.toISOString(),
            canCancel: true,
          },
        ],
        youOwn: false,
        full: false,
      })
    })

    it.each([
      [[ALEX], 'Alex'],
      [[ALEX, SAM], 'Alex and Sam'],
      [[ALEX, SAM, JO], 'Alex, Sam and Jo'],
      [[ALEX, NONAME, JO, KIM], 'Alex, A member, Jo and Kim'],
    ])(
      'names a household without a name after its members’ first names (%#)',
      async (members, displayName) => {
        household(members)

        const state = await getState(ALEX.id, NOW)

        expect(state.household?.displayName).toBe(displayName)
      },
    )

    it('calls a household by its name when it has one', async () => {
      household([ALEX, SAM], { name: 'The Smiths' })

      const state = await getState(ALEX.id, NOW)

      expect(state.household).toMatchObject({
        name: 'The Smiths',
        displayName: 'The Smiths',
      })
    })

    it('says the household is full once members and waiting invitations reach the limit', async () => {
      household([ALEX, SAM, JO], {
        invites: [
          { id: 70, email: 'a@example.com', invitedBy: ALEX },
          { id: 71, email: 'b@example.com', invitedBy: ALEX },
        ],
      })

      const { household: seen } = await getState(ALEX.id, NOW)

      expect(seen?.full).toBe(true)
    })

    it('lets the owner cancel any invitation, and others only their own', async () => {
      household([ALEX, SAM, JO], {
        invites: [
          { id: 70, email: 'a@example.com', invitedBy: SAM },
          { id: 71, email: 'b@example.com', invitedBy: JO },
          { id: 72, email: 'c@example.com' },
        ],
      })
      await expect(cancellable(ALEX.id)).resolves.toEqual([true, true, true])
      await expect(cancellable(SAM.id)).resolves.toEqual([true, false, false])
    })

    it('says who sent an invitation whose sender has gone, or has no name', async () => {
      household([ALEX, NONAME], {
        invites: [
          { id: 70, email: 'a@example.com' },
          { id: 71, email: 'b@example.com', invitedBy: NONAME },
        ],
      })

      const state = await getState(ALEX.id, NOW)

      expect(state.household?.invites.map(i => i.invitedBy)).toEqual([
        'A member',
        'A member',
      ])
    })

    it('deletes the household’s expired invitations, and shows only those waiting', async () => {
      household([ALEX])

      await getState(ALEX.id, NOW)

      expect(repo.deleteExpiredOf).toHaveBeenCalledWith(ALEX.id, NOW)
      expect(repo.findHouseholdOf).toHaveBeenCalledWith(ALEX.id, NOW)
      expect(repo.deleteExpiredOf.mock.invocationCallOrder[0]).toBeLessThan(
        repo.findHouseholdOf.mock.invocationCallOrder[0],
      )
    })

    it('gives no household to someone who isn’t in one', async () => {
      household([ALEX])

      await expect(getState(PAT.id, NOW)).resolves.toEqual({
        invitations: [],
        notices: [],
        noticesAt: NOW.toISOString(),
        planNotices: true,
      })
    })

    it('gives the person’s notices about the plan, whether they’re told, and when they were read', async () => {
      household([ALEX, SAM])
      const notice = {
        id: 80,
        from: 'Sam',
        meals: [
          { date: '2026-10-26', slot: 'dinner' as const, title: 'Tacos' },
        ],
        url: '/week?start=2026-10-25&plan=household',
        updatedAt: '2026-10-24T11:00:00.000Z',
        seen: false,
      }
      // Read once changes to the household under way were done
      const readAt = new Date(NOW.getTime() + 250).toISOString()
      notices.noticesFor.mockResolvedValue({
        notices: [notice],
        noticesAt: readAt,
        planNotices: false,
      })

      const state = await getState(ALEX.id, NOW)

      // They're read at the time they're read, not when they were asked for
      expect(notices.noticesFor).toHaveBeenCalledWith(ALEX.id)
      expect(state).toMatchObject({
        notices: [notice],
        noticesAt: readAt,
        planNotices: false,
      })
    })

    it('gives the invitations to the address on the person’s account, in lower case', async () => {
      repo.findInvitationsTo.mockResolvedValue([
        {
          id: 70,
          expiresAt: IN_A_WEEK,
          invitedBy: { name: 'Alex Smith' },
          household: { name: 'The Smiths' },
        },
        {
          id: 71,
          expiresAt: IN_A_WEEK,
          // eslint-disable-next-line unicorn/no-null -- a sender who's gone
          invitedBy: null,
          household: { name: '' },
        },
      ])

      const state = await getState(PAT.id, NOW)

      expect(repo.findInvitationsTo).toHaveBeenCalledWith(
        'pat@example.com',
        NOW,
      )
      // Nothing about the households' members, as they're outside them
      expect(state).toEqual({
        invitations: [
          {
            id: 70,
            from: 'Alex Smith',
            household: 'The Smiths',
            expiresAt: IN_A_WEEK.toISOString(),
          },
          {
            id: 71,
            from: 'A member',
            household: '',
            expiresAt: IN_A_WEEK.toISOString(),
          },
        ],
        notices: [],
        noticesAt: NOW.toISOString(),
        planNotices: true,
      })
    })

    it('gives a member their invitations from other households too', async () => {
      household([ALEX])
      repo.findInvitationsTo.mockResolvedValue([
        {
          id: 70,
          expiresAt: IN_A_WEEK,
          invitedBy: { name: 'Pat Doe' },
          household: { name: '' },
        },
      ])

      const state = await getState(ALEX.id, NOW)

      expect(state.household).toBeDefined()
      expect(state.invitations).toHaveLength(1)
    })
  })

  describe('createHousehold', () => {
    it('makes a household that its maker owns', async () => {
      repo.createHousehold.mockImplementation(async () => {
        household([ALEX], { name: 'The Smiths' })
        return { id: HOUSEHOLD }
      })

      const result = await createHousehold(ALEX.id, 'The Smiths')

      expect(repo.createHousehold).toHaveBeenCalledWith(ALEX.id, 'The Smiths')
      expect(result).toEqual({
        household: expect.objectContaining({
          name: 'The Smiths',
          youOwn: true,
          members: [expect.objectContaining({ userId: ALEX.id, owner: true })],
        }),
      })
    })

    it('makes one without a name', async () => {
      household([ALEX])

      await createHousehold(ALEX.id)

      expect(repo.createHousehold).toHaveBeenCalledWith(ALEX.id, '')
    })

    it('turns away someone in a household already', async () => {
      repo.createHousehold.mockResolvedValue(undefined as never)

      await expect(createHousehold(ALEX.id, '')).resolves.toEqual({
        error: 'ALREADY_IN_HOUSEHOLD',
        message: 'You’re in a household already. Leave it to make another.',
      })
    })
  })

  describe('renameHousehold', () => {
    it('lets any member rename the household', async () => {
      household([ALEX, SAM], { name: 'Home' })

      const result = await renameHousehold(SAM.id, 'Home')

      expect(repo.renameHouseholdOf).toHaveBeenCalledWith(SAM.id, 'Home')
      expect(result).toMatchObject({ household: { displayName: 'Home' } })
    })

    it('goes back to the members’ names once the name is cleared', async () => {
      household([ALEX, SAM])

      const result = await renameHousehold(SAM.id, '')

      expect(repo.renameHouseholdOf).toHaveBeenCalledWith(SAM.id, '')
      expect(result).toMatchObject({
        household: { name: '', displayName: 'Alex and Sam' },
      })
    })

    it('says when the person isn’t in a household', async () => {
      repo.renameHouseholdOf.mockResolvedValue(false)

      await expect(renameHousehold(PAT.id, 'Home')).resolves.toEqual({
        error: 'NO_HOUSEHOLD',
        message: 'You’re not in a household.',
      })
    })
  })

  describe('removeMember', () => {
    it('lets a member leave, keeping the household for the rest', async () => {
      household([ALEX, SAM, JO])

      await expect(removeMember(SAM.id, SAM.id)).resolves.toBeUndefined()

      expect(repo.changeHousehold).toHaveBeenCalledWith(
        HOUSEHOLD,
        expect.any(Function),
      )
      expect(repo.findMembers).toHaveBeenCalledWith(HOUSEHOLD, TX)
      expect(repo.removeMember).toHaveBeenCalledWith(HOUSEHOLD, SAM.id, TX)
      expect(repo.deleteHousehold).not.toHaveBeenCalled()
    })

    it('hands the household to the member who joined earliest when its owner leaves', async () => {
      household([ALEX, SAM, JO])

      await removeMember(ALEX.id, ALEX.id)

      expect(repo.removeMember).toHaveBeenCalledWith(HOUSEHOLD, ALEX.id, TX)
      expect(repo.deleteHousehold).not.toHaveBeenCalled()
      // As it's read once they've gone
      household([SAM, JO])
      const { household: seen } = await getState(SAM.id, NOW)
      expect(seen).toMatchObject({
        youOwn: true,
        members: [
          { userId: SAM.id, owner: true },
          { userId: JO.id, owner: false },
        ],
      })
      household([SAM, JO])
      await expect(removeMember(SAM.id, JO.id)).resolves.toBeUndefined()
    })

    it('deletes the household, with its invitations, when its last member leaves', async () => {
      household([ALEX], {
        invites: [{ id: 70, email: 'a@example.com', invitedBy: ALEX }],
      })

      await removeMember(ALEX.id, ALEX.id)

      expect(repo.removeMember).toHaveBeenCalledWith(HOUSEHOLD, ALEX.id, TX)
      expect(repo.deleteHousehold).toHaveBeenCalledWith(HOUSEHOLD, TX)
    })

    it('lets the owner remove another member', async () => {
      household([ALEX, SAM, JO])

      await expect(removeMember(ALEX.id, JO.id)).resolves.toBeUndefined()

      expect(repo.removeMember).toHaveBeenCalledWith(HOUSEHOLD, JO.id, TX)
      expect(repo.deleteHousehold).not.toHaveBeenCalled()
    })

    it('lets nobody but the owner remove anyone', async () => {
      household([ALEX, SAM, JO])

      await expect(removeMember(SAM.id, JO.id)).resolves.toEqual({
        error: 'NOT_OWNER',
        message: 'Only the household’s owner can remove people from it.',
      })
      await expect(removeMember(SAM.id, ALEX.id)).resolves.toMatchObject({
        error: 'NOT_OWNER',
      })
      expect(repo.removeMember).not.toHaveBeenCalled()
    })

    it('says when someone isn’t in the household', async () => {
      household([ALEX, SAM])

      await expect(removeMember(ALEX.id, PAT.id)).resolves.toEqual({
        error: 'NOT_FOUND',
        message: 'That person isn’t in your household.',
      })
      expect(repo.removeMember).not.toHaveBeenCalled()
    })

    it('says when the person isn’t in a household', async () => {
      household([ALEX, SAM])

      await expect(removeMember(PAT.id, PAT.id)).resolves.toEqual({
        error: 'NOT_FOUND',
        message: 'You’re not in a household.',
      })
      await expect(removeMember(PAT.id, ALEX.id)).resolves.toMatchObject({
        error: 'NOT_FOUND',
      })
      expect(repo.changeHousehold).not.toHaveBeenCalled()
    })

    it('deletes the leaver’s notices about the household’s plan, in the same change', async () => {
      household([ALEX, SAM, JO])

      await removeMember(SAM.id, SAM.id)

      // Only theirs: those they made for others stay
      expect(noticeRepo.deleteNoticesOf.mock.calls).toEqual([
        [SAM.id, HOUSEHOLD, TX],
      ])
    })

    it('deletes the notices of a member the owner removes', async () => {
      household([ALEX, SAM, JO])

      await removeMember(ALEX.id, JO.id)

      expect(noticeRepo.deleteNoticesOf.mock.calls).toEqual([
        [JO.id, HOUSEHOLD, TX],
      ])
    })

    it('deletes no notices when nobody leaves', async () => {
      household([ALEX, SAM, JO])

      await removeMember(SAM.id, JO.id)

      expect(noticeRepo.deleteNoticesOf).not.toHaveBeenCalled()
    })

    it('decides on the members as they are in turn, after any change meanwhile', async () => {
      household([ALEX, SAM])
      // Sam was removed while this waited its turn
      repo.findMembers.mockResolvedValue({
        name: '',
        members: [
          { userId: ALEX.id, user: { name: ALEX.name, email: ALEX.email } },
        ],
      })

      await expect(removeMember(SAM.id, SAM.id)).resolves.toMatchObject({
        error: 'NOT_FOUND',
      })
      expect(repo.removeMember).not.toHaveBeenCalled()
    })
  })

  describe('removeMember, as they take their recipes with them', () => {
    it('takes meals still to come off each plan whose people no longer have their recipes', async () => {
      household([ALEX, SAM, JO])
      plans({
        own: { [SAM.id]: [10, 20], [ALEX.id]: [20, 30, 40], [JO.id]: [30] },
        household: [10, 20, 30, 40],
        // Each of them saved 40
        library: {
          [SAM.id]: [20, 40],
          [ALEX.id]: [10, 30, 40],
          [JO.id]: [10, 30, 40],
        },
      })

      await expect(removeMember(SAM.id, SAM.id, NOW)).resolves.toBeUndefined()

      expect(deleted()).toEqual([
        // Theirs, of the household's recipes they no longer have
        [SAM.id, [10]],
        // Each remaining member's own, and the household's, of theirs
        [ALEX.id, [20]],
        [`household ${HOUSEHOLD}`, [20]],
      ])
      // Every plan was looked at, in the same change, from yesterday on
      expect(mealPlans.findUpcomingRecipeIds.mock.calls).toEqual([
        [{ name: 'me', userId: SAM.id }, FROM, TX],
        [{ name: 'me', userId: ALEX.id }, FROM, TX],
        [{ name: 'me', userId: JO.id }, FROM, TX],
        [
          { name: 'household', userId: ALEX.id, householdId: HOUSEHOLD },
          FROM,
          TX,
        ],
      ])
    })

    it('decides what people have once they’ve left, in the same change', async () => {
      household([ALEX, SAM])
      plans({ own: { [ALEX.id]: [20] }, library: {} })

      await removeMember(SAM.id, SAM.id, NOW)

      expect(inLibrary).toHaveBeenCalledWith(ALEX.id, [20], TX)
      const [left] = repo.removeMember.mock.invocationCallOrder
      for (const seen of inLibrary.mock.invocationCallOrder) {
        expect(seen).toBeGreaterThan(left)
      }
    })

    it('keeps on the household’s plan what any remaining member has', async () => {
      household([ALEX, SAM, JO])
      plans({
        own: {},
        household: [20, 50],
        // Only Jo has 50, as a public recipe Jo saved
        library: { [ALEX.id]: [], [JO.id]: [50] },
      })

      await removeMember(SAM.id, SAM.id, NOW)

      expect(deleted()).toEqual([[`household ${HOUSEHOLD}`, [20]]])
      // Jo is only asked about what Alex doesn't have
      expect(inLibrary).toHaveBeenCalledWith(ALEX.id, [20, 50], TX)
      expect(inLibrary).toHaveBeenCalledWith(JO.id, [20, 50], TX)
    })

    it('takes the public recipes they took with them off the plans too, as nobody left has them', async () => {
      household([ALEX, SAM])
      // Alex's Chili (10) and Sam's 20 are public, and only their makers
      // saved them, so they go when Alex leaves, though anyone can see them
      plans({
        own: { [ALEX.id]: [20], [SAM.id]: [10] },
        household: [10, 20],
        library: { [ALEX.id]: [10], [SAM.id]: [20] },
        publicIds: [10, 20],
      })

      await removeMember(ALEX.id, ALEX.id, NOW)

      expect(deleted()).toEqual([
        [ALEX.id, [20]],
        [SAM.id, [10]],
        [`household ${HOUSEHOLD}`, [10]],
      ])
      expect(visible).not.toHaveBeenCalled()
    })

    it('asks nobody else once a remaining member has every recipe', async () => {
      household([ALEX, SAM, JO])
      plans({ own: {}, household: [10, 30], library: { [ALEX.id]: [10, 30] } })

      await removeMember(SAM.id, SAM.id, NOW)

      expect(inLibrary).toHaveBeenCalledTimes(1)
      expect(mealPlans.deleteUpcomingMeals).not.toHaveBeenCalled()
    })

    it('does the same for a member the owner removes', async () => {
      household([ALEX, SAM, JO])
      plans({
        own: { [JO.id]: [10, 30], [SAM.id]: [30] },
        household: [30],
        library: { [JO.id]: [30], [ALEX.id]: [10], [SAM.id]: [10] },
      })

      await removeMember(ALEX.id, JO.id, NOW)

      expect(deleted()).toEqual([
        [JO.id, [10]],
        [SAM.id, [30]],
        [`household ${HOUSEHOLD}`, [30]],
      ])
    })

    it('leaves the household’s plan to go with it when its last member leaves', async () => {
      household([ALEX])
      plans({ own: { [ALEX.id]: [10] }, library: { [ALEX.id]: [10] } })

      await removeMember(ALEX.id, ALEX.id, NOW)

      expect(repo.deleteHousehold).toHaveBeenCalledWith(HOUSEHOLD, TX)
      expect(mealPlans.findUpcomingRecipeIds).toHaveBeenCalledTimes(1)
      expect(mealPlans.findUpcomingRecipeIds).toHaveBeenCalledWith(
        { name: 'me', userId: ALEX.id },
        FROM,
        TX,
      )
      expect(mealPlans.deleteUpcomingMeals).not.toHaveBeenCalled()
    })

    it('counts from yesterday in UTC, whatever the time of day', async () => {
      household([ALEX, SAM])
      plans({ own: { [SAM.id]: [10] }, library: {} })

      await removeMember(SAM.id, SAM.id, new Date('2026-10-24T00:05:00.000Z'))

      expect(deleted()).toEqual([[SAM.id, [10]]])
    })

    it('takes nothing off any plan when nobody leaves', async () => {
      household([ALEX, SAM, JO])

      await removeMember(SAM.id, JO.id, NOW)
      await removeMember(PAT.id, PAT.id, NOW)

      expect(mealPlans.findUpcomingRecipeIds).not.toHaveBeenCalled()
      expect(mealPlans.deleteUpcomingMeals).not.toHaveBeenCalled()
    })
  })

  describe('invite', () => {
    it('invites the address for 14 days, as the member who sent it', async () => {
      household([ALEX, SAM], { name: 'The Smiths' })

      const result = await invite(SAM.id, 'pat@example.com', NOW)

      expect(repo.addInvite).toHaveBeenCalledWith(
        {
          householdId: HOUSEHOLD,
          email: 'pat@example.com',
          invitedById: SAM.id,
          expiresAt: new Date(NOW.getTime() + LIMITS.inviteDays * DAY_MS),
        },
        TX,
      )
      expect(result).toEqual({ household: expect.any(Object) })
    })

    it('answers the same whether or not anyone has the address', async () => {
      household([ALEX, SAM])
      repo.findUserIdsByEmail.mockResolvedValue([])
      const withoutAccount = await invite(SAM.id, 'nobody@example.com', NOW)

      household([ALEX, SAM])
      repo.findUserIdsByEmail.mockResolvedValue([PAT.id])
      const withAccount = await invite(SAM.id, 'pat@example.com', NOW)

      expect(withAccount).toEqual(withoutAccount)
      // Nothing about the address is looked up until the response is sent
      expect(repo.findUserIdsByEmail).not.toHaveBeenCalled()
      expect(push.notify).not.toHaveBeenCalled()
    })

    it('notifies whoever has the address, after the response', async () => {
      household([ALEX, SAM], { name: 'The Smiths' })
      repo.findUserIdsByEmail.mockResolvedValue([PAT.id])

      await invite(SAM.id, 'pat@example.com', NOW)
      expect(push.notify).not.toHaveBeenCalled()
      await afterResponse()

      expect(repo.findUserIdsByEmail).toHaveBeenCalledWith('pat@example.com')
      expect(push.notify).toHaveBeenCalledWith([PAT.id], {
        title: 'Household invitation',
        body: 'Sam invited you to join The Smiths',
        url: '/household',
      })
    })

    it('says “their household” of a household without a name', async () => {
      household([ALEX, SAM])
      repo.findUserIdsByEmail.mockResolvedValue([PAT.id])

      await invite(ALEX.id, 'pat@example.com', NOW)
      await afterResponse()

      expect(push.notify).toHaveBeenCalledWith([PAT.id], {
        title: 'Household invitation',
        body: 'Alex invited you to join their household',
        url: '/household',
      })
    })

    it('notifies nobody when nobody has the address', async () => {
      household([ALEX, SAM])

      await invite(SAM.id, 'nobody@example.com', NOW)
      await afterResponse()

      expect(notified()).toEqual([])
    })

    it('looks nothing up when notifications are off', async () => {
      household([ALEX, SAM])
      push.pushConfigured.mockReturnValue(false)

      await invite(SAM.id, 'pat@example.com', NOW)
      await afterResponse()

      expect(repo.findUserIdsByEmail).not.toHaveBeenCalled()
    })

    it('only logs a lookup that fails after the response', async () => {
      household([ALEX, SAM])
      repo.findUserIdsByEmail.mockRejectedValue(new Error('database gone'))
      const logged = jest.spyOn(console, 'error').mockImplementation(() => {})

      await invite(SAM.id, 'pat@example.com', NOW)
      await expect(afterResponse()).resolves.toBeDefined()

      expect(logged).toHaveBeenCalledWith(
        'Notifying an invitation failed:',
        'database gone',
      )
    })

    it('renews an invitation already waiting for the address, answering the same', async () => {
      household([ALEX, SAM])
      const first = await invite(SAM.id, 'pat@example.com', NOW)
      jest.mocked(after).mockClear()
      repo.addInvite.mockClear()
      repo.renewInvite.mockResolvedValue(true)

      const again = await invite(SAM.id, 'pat@example.com', NOW)

      expect(repo.renewInvite).toHaveBeenCalledWith(
        HOUSEHOLD,
        'pat@example.com',
        NOW,
        new Date(NOW.getTime() + LIMITS.inviteDays * DAY_MS),
        TX,
      )
      expect(repo.addInvite).not.toHaveBeenCalled()
      expect(again).toEqual(first)
      // They were notified when it was made
      expect(after).not.toHaveBeenCalled()
    })

    it('renews an invitation once, whatever the limits, as it counts already', async () => {
      household([ALEX, SAM, JO, KIM], {
        invites: [{ id: 70, email: 'pat@example.com', invitedBy: SAM }],
      })
      repo.countSent.mockResolvedValue(LIMITS.invitesPerDay)
      repo.renewInvite.mockResolvedValue(true)

      await expect(
        invite(SAM.id, 'pat@example.com', NOW),
      ).resolves.toHaveProperty('household')
    })

    it('deletes expired invitations and old counts before deciding', async () => {
      household([ALEX, SAM])

      await invite(SAM.id, 'pat@example.com', NOW)

      expect(repo.deleteExpired).toHaveBeenCalledWith(
        HOUSEHOLD,
        NOW,
        new Date(NOW.getTime() - DAY_MS),
        TX,
      )
      expect(repo.deleteExpired.mock.invocationCallOrder[0]).toBeLessThan(
        repo.renewInvite.mock.invocationCallOrder[0],
      )
      expect(repo.countInvites).toHaveBeenCalledWith(HOUSEHOLD, NOW, TX)
    })

    it('turns away the person’s own address, whatever its case on their account', async () => {
      household([ALEX, SAM])

      await expect(invite(SAM.id, 'sam@example.com', NOW)).resolves.toEqual({
        error: 'SELF_INVITE',
        message: 'That’s your own address.',
      })
      expect(repo.addInvite).not.toHaveBeenCalled()
    })

    it('turns away the address of someone in the household', async () => {
      household([ALEX, SAM])

      await expect(invite(ALEX.id, 'sam@example.com', NOW)).resolves.toEqual({
        error: 'ALREADY_MEMBER',
        message: 'They’re already in your household.',
      })
      expect(repo.addInvite).not.toHaveBeenCalled()
    })

    it('turns away an invitation once members and waiting invitations reach the limit', async () => {
      household([ALEX, SAM, JO], {
        invites: [
          { id: 70, email: 'a@example.com', invitedBy: ALEX },
          { id: 71, email: 'b@example.com', invitedBy: ALEX },
        ],
      })

      await expect(invite(ALEX.id, 'pat@example.com', NOW)).resolves.toEqual({
        error: 'HOUSEHOLD_FULL',
        message:
          'A household can have up to 5 people, counting invitations waiting for an answer.',
      })
      expect(repo.addInvite).not.toHaveBeenCalled()
    })

    it('turns away more invitations than a household can send in a day', async () => {
      household([ALEX, SAM])
      repo.countSent.mockResolvedValue(LIMITS.invitesPerDay)

      await expect(invite(ALEX.id, 'pat@example.com', NOW)).resolves.toEqual({
        error: 'INVITE_LIMIT',
        message:
          'Your household can send up to 20 invitations a day. Try again tomorrow.',
      })
      expect(repo.countSent).toHaveBeenCalledWith(
        HOUSEHOLD,
        new Date(NOW.getTime() - DAY_MS),
        TX,
      )
      expect(repo.addInvite).not.toHaveBeenCalled()
    })

    it('turns away more invitations than one person can send in a day, from any household', async () => {
      household([ALEX, SAM])
      repo.countSentBy.mockResolvedValue(LIMITS.invitesPerDay)

      await expect(invite(SAM.id, 'pat@example.com', NOW)).resolves.toEqual({
        error: 'INVITE_LIMIT',
        message: 'You can send up to 20 invitations a day. Try again tomorrow.',
      })
      expect(repo.countSentBy).toHaveBeenCalledWith(
        SAM.id,
        new Date(NOW.getTime() - DAY_MS),
        TX,
      )
      expect(repo.addInvite).not.toHaveBeenCalled()
    })

    it('keeps counting someone’s invitations once they leave and make another household', async () => {
      // Each invitation made, as the database keeps them: once a household
      // is deleted, its own are kept without it, still counted for whoever
      // sent them
      const sent: { householdId?: number; invitedById: number }[] = []
      repo.addInvite.mockImplementation(
        async ({ householdId, invitedById }) => {
          sent.push({ householdId, invitedById })
        },
      )
      repo.countSent.mockImplementation(
        (async (householdId: number) =>
          sent.filter(made => made.householdId === householdId)
            .length) as never,
      )
      repo.countSentBy.mockImplementation(
        (async (userId: number) =>
          sent.filter(made => made.invitedById === userId).length) as never,
      )
      repo.deleteHousehold.mockImplementation(async householdId => {
        for (const made of sent) {
          if (made.householdId === householdId) made.householdId = undefined
        }
      })
      household([ALEX], { name: 'Anything at all' })
      // Cancelled after each, so each is new, and sent to their address
      for (let made = 0; made < LIMITS.invitesPerDay; made++) {
        await expect(
          invite(ALEX.id, 'pat@example.com', NOW),
        ).resolves.toHaveProperty('household')
      }

      await removeMember(ALEX.id, ALEX.id)
      expect(repo.deleteHousehold).toHaveBeenCalledWith(HOUSEHOLD, TX)
      household([ALEX], { id: HOUSEHOLD + 1, name: 'Another' })
      await createHousehold(ALEX.id, 'Another')
      jest.mocked(after).mockClear()

      await expect(invite(ALEX.id, 'pat@example.com', NOW)).resolves.toEqual({
        error: 'INVITE_LIMIT',
        message: 'You can send up to 20 invitations a day. Try again tomorrow.',
      })
      expect(repo.addInvite).toHaveBeenCalledTimes(LIMITS.invitesPerDay)
      expect(after).not.toHaveBeenCalled()
    })

    it('says when the person isn’t in a household', async () => {
      household([ALEX])

      await expect(invite(PAT.id, 'sam@example.com', NOW)).resolves.toEqual({
        error: 'NO_HOUSEHOLD',
        message: 'You’re not in a household.',
      })
      expect(repo.changeHousehold).not.toHaveBeenCalled()
    })

    it('lets in only the places left when invitations are sent at once', async () => {
      household([ALEX, SAM])
      const waiting: string[] = []
      repo.countInvites.mockImplementation(
        (async () => waiting.length) as never,
      )
      repo.addInvite.mockImplementation(async ({ email }) => {
        waiting.push(email)
      })
      // One at a time, as the database's lock lets them through
      let turn = Promise.resolve()
      repo.changeHousehold.mockImplementation((_id, change) => {
        const changing = turn.then(() => change(TX))
        turn = changing.then(() => {})
        return changing as never
      })

      const results = await Promise.all(
        ['a', 'b', 'c', 'd', 'e'].map(name =>
          invite(ALEX.id, `${name}@example.com`, NOW),
        ),
      )

      expect(waiting).toHaveLength(LIMITS.members - 2)
      expect(results.filter(result => 'error' in result)).toEqual([
        expect.objectContaining({ error: 'HOUSEHOLD_FULL' }),
        expect.objectContaining({ error: 'HOUSEHOLD_FULL' }),
      ])
    })
  })

  describe('cancelInvite', () => {
    const invites = [{ id: 70, email: 'pat@example.com', invitedBy: SAM }]

    it('lets the member who sent an invitation cancel it', async () => {
      household([ALEX, SAM, JO], { invites })
      repo.findInvite.mockResolvedValue({ invitedById: SAM.id })

      await expect(cancelInvite(SAM.id, 70, NOW)).resolves.toBeUndefined()

      expect(repo.findInvite).toHaveBeenCalledWith(HOUSEHOLD, 70, NOW, TX)
      expect(repo.deleteInvite).toHaveBeenCalledWith(70, TX)
    })

    it('lets the owner cancel anyone’s invitation', async () => {
      household([ALEX, SAM, JO], { invites })
      repo.findInvite.mockResolvedValue({ invitedById: SAM.id })

      await expect(cancelInvite(ALEX.id, 70, NOW)).resolves.toBeUndefined()

      expect(repo.deleteInvite).toHaveBeenCalledWith(70, TX)
    })

    it('lets other members leave it be', async () => {
      household([ALEX, SAM, JO], { invites })
      repo.findInvite.mockResolvedValue({ invitedById: SAM.id })

      await expect(cancelInvite(JO.id, 70, NOW)).resolves.toEqual({
        error: 'NOT_ALLOWED',
        message:
          'Only the owner, or whoever sent it, can cancel an invitation.',
      })
      expect(repo.deleteInvite).not.toHaveBeenCalled()
    })

    it('says when it isn’t the household’s, or is gone', async () => {
      household([ALEX, SAM])
      repo.findInvite.mockResolvedValue(undefined as never)

      await expect(cancelInvite(ALEX.id, 70, NOW)).resolves.toEqual({
        error: 'NOT_FOUND',
        message: 'That invitation isn’t there anymore.',
      })
      expect(repo.deleteInvite).not.toHaveBeenCalled()
    })

    it('says it isn’t there to someone not in a household', async () => {
      household([ALEX])

      await expect(cancelInvite(PAT.id, 70, NOW)).resolves.toMatchObject({
        error: 'NOT_FOUND',
      })
      expect(repo.findInvite).not.toHaveBeenCalled()
    })
  })

  describe('acceptInvitation', () => {
    // Pat is invited to Alex and Sam's household
    beforeEach(() => {
      household([ALEX, SAM])
      repo.findInvitationTo.mockResolvedValue({ householdId: HOUSEHOLD })
      repo.addMember.mockImplementation(async () => {
        household([ALEX, SAM, PAT])
        return true
      })
    })

    it('joins the household, not as its owner, and deletes the invitation', async () => {
      const result = await acceptInvitation(PAT.id, 70, NOW)

      expect(repo.findInvitationTo).toHaveBeenCalledWith(
        70,
        'pat@example.com',
        NOW,
        TX,
      )
      expect(repo.addMember).toHaveBeenCalledWith(HOUSEHOLD, PAT.id, TX)
      // In turn with other joins, once they're in
      expect(repo.movePantryIn).toHaveBeenCalledWith(PAT.id, HOUSEHOLD, TX)
      expect(repo.addMember.mock.invocationCallOrder[0]).toBeLessThan(
        repo.movePantryIn.mock.invocationCallOrder[0],
      )
      expect(repo.deleteInvite).toHaveBeenCalledWith(70, TX)
      expect(result).toMatchObject({
        household: {
          youOwn: false,
          members: [
            { userId: ALEX.id, owner: true },
            { userId: SAM.id, owner: false },
            { userId: PAT.id, owner: false, you: true },
          ],
        },
      })
    })

    it('compares the address on the person’s account in lower case', async () => {
      await acceptInvitation(PAT.id, 70, NOW)

      expect(repo.findInvitationTo).toHaveBeenNthCalledWith(
        1,
        70,
        'pat@example.com',
        NOW,
      )
    })

    it('notifies the household’s other members after the response', async () => {
      await acceptInvitation(PAT.id, 70, NOW)
      expect(push.notify).not.toHaveBeenCalled()
      await afterResponse()

      expect(push.notify).toHaveBeenCalledWith([ALEX.id, SAM.id], {
        title: 'New household member',
        body: 'Pat joined your household',
        url: '/household',
      })
    })

    it('turns away someone in a household already', async () => {
      household([PAT])

      await expect(acceptInvitation(PAT.id, 70, NOW)).resolves.toEqual({
        error: 'ALREADY_IN_HOUSEHOLD',
        message: 'Leave your household to join another.',
      })
      expect(repo.addMember).not.toHaveBeenCalled()
    })

    it('turns away someone who joined another household while this waited', async () => {
      repo.addMember.mockResolvedValue(false)

      await expect(acceptInvitation(PAT.id, 70, NOW)).resolves.toMatchObject({
        error: 'ALREADY_IN_HOUSEHOLD',
      })
      expect(repo.movePantryIn).not.toHaveBeenCalled()
      expect(repo.deleteInvite).not.toHaveBeenCalled()
      await afterResponse()
      expect(push.notify).not.toHaveBeenCalled()
    })

    it('turns them away from a household full of members', async () => {
      household([ALEX, SAM, JO, KIM, NONAME])

      await expect(acceptInvitation(PAT.id, 70, NOW)).resolves.toEqual({
        error: 'HOUSEHOLD_FULL',
        message: 'That household has 5 people already.',
      })
      expect(repo.addMember).not.toHaveBeenCalled()
    })

    it('says when the invitation is gone or expired', async () => {
      repo.findInvitationTo.mockResolvedValue(undefined as never)

      await expect(acceptInvitation(PAT.id, 70, NOW)).resolves.toEqual({
        error: 'NOT_FOUND',
        message: 'That invitation isn’t there anymore.',
      })
      expect(repo.changeHousehold).not.toHaveBeenCalled()
    })

    it('says when the invitation was answered or cancelled while this waited', async () => {
      repo.findInvitationTo
        .mockResolvedValueOnce({ householdId: HOUSEHOLD })
        .mockResolvedValueOnce(undefined as never)

      await expect(acceptInvitation(PAT.id, 70, NOW)).resolves.toMatchObject({
        error: 'NOT_FOUND',
      })
      expect(repo.addMember).not.toHaveBeenCalled()
    })

    it('decides joins in turn, so two accepting at once can’t take the household past its limit', async () => {
      const members = [ALEX, SAM, JO, KIM]
      household(members)
      repo.findMembers.mockImplementation(async () => ({
        name: '',
        members: members.map(member => ({
          userId: member.id,
          user: { name: member.name, email: member.email },
        })),
      }))
      repo.addMember.mockImplementation(async (_householdId, userId) => {
        members.push(PEOPLE.find(({ id }) => id === userId) as Person)
        return true
      })
      // One at a time, as the database's lock lets them through
      let turn = Promise.resolve()
      repo.changeHousehold.mockImplementation((householdId, change) => {
        expect(householdId).toBe(HOUSEHOLD)
        const changing = turn.then(() => change(TX))
        turn = changing.then(() => {})
        return changing as never
      })

      const results = await Promise.all([
        acceptInvitation(PAT.id, 70, NOW),
        acceptInvitation(NONAME.id, 71, NOW),
      ])

      expect(members).toHaveLength(LIMITS.members)
      expect(results[0]).toHaveProperty('household')
      expect(results[1]).toMatchObject({ error: 'HOUSEHOLD_FULL' })
    })
  })

  describe('declineInvitation', () => {
    it('declines the invitation to the address on the person’s account, telling nobody', async () => {
      repo.declineInvitationTo.mockResolvedValue(true)

      await expect(declineInvitation(PAT.id, 70, NOW)).resolves.toBeUndefined()

      // Kept for the household until it expires, as it would be for an
      // address without an account, rather than deleted
      expect(repo.declineInvitationTo).toHaveBeenCalledWith(
        70,
        'pat@example.com',
        NOW,
      )
      expect(repo.deleteInvite).not.toHaveBeenCalled()
      expect(after).not.toHaveBeenCalled()
      expect(push.notify).not.toHaveBeenCalled()
    })

    it('leaves the household seeing it waiting, and renews it without notifying again', async () => {
      repo.declineInvitationTo.mockResolvedValue(true)
      household([ALEX, SAM], {
        invites: [{ id: 70, email: 'pat@example.com', invitedBy: SAM }],
      })
      const before = await getState(SAM.id, NOW)

      await declineInvitation(PAT.id, 70, NOW)
      repo.renewInvite.mockResolvedValue(true)
      const again = await invite(SAM.id, 'pat@example.com', NOW)

      expect(again).toEqual({ household: before.household })
      expect(after).not.toHaveBeenCalled()
      expect(repo.addInvite).not.toHaveBeenCalled()
    })

    it('says when the invitation isn’t there', async () => {
      repo.declineInvitationTo.mockResolvedValue(false)

      await expect(declineInvitation(PAT.id, 70, NOW)).resolves.toEqual({
        error: 'NOT_FOUND',
        message: 'That invitation isn’t there anymore.',
      })
    })
  })
})
