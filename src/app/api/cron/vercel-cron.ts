import type { NextRequest } from 'next/server'

/**
 * Whether Vercel Cron sent this, with the project's CRON_SECRET, as it does
 * with each run. With none set, nothing can run a cron route.
 */
export function isFromVercelCron(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  return (
    Boolean(secret) && req.headers.get('authorization') === `Bearer ${secret}`
  )
}
