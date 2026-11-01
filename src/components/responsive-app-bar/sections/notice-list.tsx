import { useId } from 'react'
import Link from 'next/link'
import { choosePlanFor } from '@/hooks/plan-scope'
import { useNow } from '@/hooks/use-now'
import { noticeWhen, planNoticeText } from '@/utils/plan-notice'
import type { NoticeListProps } from './types'

/**
 * What's been planned for the household lately, newest first, each opening
 * the week it's in, on the household's plan.
 */
export function NoticeList({
  notices,
  isNew,
  onOpen,
}: Readonly<NoticeListProps>) {
  const headingId = useId()
  const now = useNow()

  return (
    <div className='flex flex-col gap-1'>
      <h3 id={headingId} className='text-sm font-semibold text-text-secondary'>
        Meal plan
      </h3>
      <ul aria-labelledby={headingId} className='-mx-2 flex flex-col'>
        {notices.map(notice => {
          const fresh = isNew(notice)
          return (
            <li key={notice.id}>
              <Link
                href={notice.url}
                onClick={() => {
                  // The household's, before the week opens, so it doesn't
                  // load the plan this device showed first
                  choosePlanFor(notice.url)
                  onOpen()
                }}
                className='grid grid-cols-[0.5rem_minmax(0,1fr)] gap-x-2.5 rounded-xl px-2 py-2.5 transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-primary'
              >
                {fresh && (
                  <span
                    aria-hidden
                    data-new
                    className='mt-2 size-2 rounded-full bg-primary'
                  />
                )}
                {/* Dish names can be long without a space */}
                <span className='col-start-2 wrap-anywhere'>
                  {fresh && <span className='sr-only'>New, </span>}
                  {planNoticeText(notice, now)}
                </span>
                <time
                  dateTime={notice.updatedAt}
                  className='col-start-2 text-sm text-text-secondary'
                >
                  {noticeWhen(notice.updatedAt, now)}
                </time>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
