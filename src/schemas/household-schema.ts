import { z } from 'zod'
import {
  HOUSEHOLD_LIMITS as LIMITS,
  MAX_ID,
  type MealSlot,
  PLAN_NOTICE_LIMITS,
} from '@/constants'

/** A household's name, or empty for one named after its members. */
const nameSchema = z.string().trim().max(LIMITS.nameLength)

export const createHouseholdSchema = z.object({ name: nameSchema.optional() })

export const renameHouseholdSchema = z.object({ name: nameSchema })

/** The address to invite, kept in lower case, as sign-in addresses are compared. */
export const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
})

/** A browser's push subscription, as PushSubscription.toJSON() gives it. */
export const pushSubscriptionSchema = z.object({
  endpoint: z.url({ protocol: /^https$/ }).max(2048),
  keys: z.object({
    p256dh: z.string().min(1).max(200),
    auth: z.string().min(1).max(100),
  }),
})

/** Which of the person's devices to stop notifying. */
export const forgetDeviceSchema = z.object({
  endpoint: z.string().min(1).max(2048),
})

/**
 * Which meal plan and shopping list a request is about: the household's (the
 * one people get when they're in one) or the person's own.
 */
export const planScopeSchema = z.enum(['household', 'me'])

export type PlanScopeName = z.infer<typeof planScopeSchema>

/** Someone in the household, as its members see them. */
export type HouseholdMember = {
  userId: number
  /** Their name as Google gives it. */
  name: string
  image: string
  owner: boolean
  /** Whether it's the person asking. */
  you: boolean
  joinedAt: string
}

/** An invitation the household has sent, waiting for an answer. */
export type HouseholdInvite = {
  id: number
  email: string
  /** The name of the member who sent it. */
  invitedBy: string
  expiresAt: string
  /** Whether the person asking can cancel it: the owner, or who sent it. */
  canCancel: boolean
}

/** The person's household, as only its members see it. */
export type Household = {
  id: number
  /** The name it was given, or '' when it has none. */
  name: string
  /** Its name, or its members' first names when it has none. */
  displayName: string
  /** The owner first, then in the order they joined. */
  members: HouseholdMember[]
  invites: HouseholdInvite[]
  /** Whether the person asking is the owner. */
  youOwn: boolean
  /** Whether members and invitations together are at the limit. */
  full: boolean
}

/** An invitation to the person asking, from another household. */
export type Invitation = {
  id: number
  /** The name of who sent it. */
  from: string
  /** The household's name, or '' when it has none, as its members aren't shown. */
  household: string
  expiresAt: string
}

/** A dish a notice says was planned: its recipe's title, at a meal of a day. */
export type PlanNoticeMeal = { date: string; slot: MealSlot; title: string }

/**
 * One entry in the bell: the dishes another member added to the household's
 * meal plan, at one save or a few soon after each other.
 */
export type PlanNoticeView = {
  id: number
  /** Who planned, by their first name when they did. */
  from: string
  /** The dishes added, earliest first, then breakfast, lunch and dinner. */
  meals: PlanNoticeMeal[]
  /** The Week page at the week of its first day, on the household's plan. */
  url: string
  /** When dishes were last added to it. */
  updatedAt: string
  /** Whether the person has seen it in the bell. */
  seen: boolean
}

/**
 * What GET /api/household gives: the person's household, invitations to
 * them, and what's been planned for the household lately.
 */
export type HouseholdState = {
  household?: Household
  invitations: Invitation[]
  /**
   * The person's notices about their household's plan, newest first, from
   * the last two weeks; none out of a household.
   */
  notices: PlanNoticeView[]
  /**
   * The server's time when the notices were read, to send back when they're
   * seen, so one changed since stays new.
   */
  noticesAt: string
  /** Whether the person is told when someone plans meals for the household. */
  planNotices: boolean
}

/**
 * Which notices the person saw, and `at`, the `noticesAt` they came with.
 * Only those not changed since are marked seen.
 */
export const seenNoticesSchema = z.object({
  ids: z
    .array(z.number().int().positive().max(MAX_ID))
    .min(1, 'Say which notices')
    .max(PLAN_NOTICE_LIMITS.kept, `Up to ${PLAN_NOTICE_LIMITS.kept} at a time`),
  at: z.iso.datetime(),
})

/** Whether the person is told when someone plans meals for the household. */
export const planNoticesSchema = z.object({ planNotices: z.boolean() })

/** What a push notification carries, for the service worker to show. */
export type PushMessage = {
  title: string
  body: string
  /** The page to open when it's tapped, on this site. */
  url: string
}
