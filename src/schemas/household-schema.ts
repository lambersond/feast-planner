import { z } from 'zod'
import {
  HOUSEHOLD_LIMITS as LIMITS,
  MAX_ID,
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
