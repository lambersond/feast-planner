import clsx from 'clsx'
import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import type { SettingRowProps } from './types'

// The whole row's the target, its focus ring inside, as its list clips it
const ROW =
  'flex w-full items-center gap-3.5 pl-3.5 text-left transition-colors hover:bg-tertiary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary'

/**
 * A setting in its group's list: its icon, name and what it's set to, such
 * as "On · 7 AM". It opens the setting's drawer, or with `href`, goes to a
 * page. Rows after the first are divided from the one above.
 */
export function SettingRow({
  label,
  icon: Icon,
  accent = false,
  value,
  ...action
}: Readonly<SettingRowProps>) {
  const content = (
    <>
      <span className='grid size-8 shrink-0 place-items-center rounded-lg bg-page'>
        <Icon
          className={clsx(
            'size-4',
            accent ? 'text-primary' : 'text-text-primary',
          )}
        />
      </span>
      <span className='flex min-h-14 min-w-0 flex-1 items-center gap-2.5 self-stretch border-t border-border-light py-2 pr-3 group-first/row:border-t-0'>
        <span className='min-w-0 flex-1 leading-snug font-semibold'>
          {label}
        </span>
        {value && (
          <span className='flex max-w-[45%] shrink-0 flex-col items-end text-right text-sm leading-snug text-text-secondary'>
            <span className='max-w-full truncate'>{value.value}</span>
            {value.detail && (
              <span className='max-w-full truncate'>{value.detail}</span>
            )}
          </span>
        )}
        <ChevronRight className='size-4 shrink-0 text-text-tertiary' />
      </span>
    </>
  )

  if (action.href !== undefined) {
    return (
      <li className='group/row'>
        <Link href={action.href} className={ROW}>
          {content}
        </Link>
      </li>
    )
  }

  return (
    <li className='group/row'>
      <button
        type='button'
        ref={action.rowRef}
        aria-haspopup='dialog'
        onClick={action.onOpen}
        className={ROW}
      >
        {content}
      </button>
    </li>
  )
}
