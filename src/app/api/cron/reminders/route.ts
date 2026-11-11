import { type NextRequest, NextResponse } from 'next/server'
import { isFromVercelCron } from '../vercel-cron'
import { errorResponse } from '@/lib/auth-handlers'
import { mealReminderService } from '@/server/meal-reminder'

// A run stops starting lots of reminders well before this
export const maxDuration = 300

/**
 * The hourly run: notifies each person whose reminder's hour it is where
 * they are of the meals planned for their day, as their Account page set
 * it. Vercel runs it at the start of every hour, as vercel.json says.
 */
export async function GET(req: NextRequest) {
  if (!isFromVercelCron(req)) {
    return errorResponse('UNAUTHORIZED', 'Only Vercel Cron can run this.', 401)
  }

  return NextResponse.json(await mealReminderService.sendDueReminders())
}
