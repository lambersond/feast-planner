import { type NextRequest, NextResponse } from 'next/server'
import { done, fromElsewhere } from '@/app/api/responses'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { mealReminderSchema } from '@/schemas/meal-reminder-schema'
import { mealReminderService } from '@/server/meal-reminder'

/** The person's daily reminder of the day's meals: when it comes, if it's on. */
export const GET = withUser(async (_req: NextRequest, _context, user) =>
  NextResponse.json(await mealReminderService.reminderFor(user.id)),
)

/** Turns the person's reminder on, at an hour in their time zone, or off. */
export const PUT = withUser(async (req: NextRequest, _context, user) => {
  const elsewhere = fromElsewhere(req)
  if (elsewhere) return elsewhere

  const parsed = mealReminderSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse(
      'INVALID_REMINDER',
      'Say whether to be reminded, and at what hour in which time zone.',
      400,
    )
  }

  await mealReminderService.setReminder(user.id, parsed.data)
  return done()
})
