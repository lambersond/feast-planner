import {
  CircleAlert,
  CircleCheck,
  Info,
  type LucideIcon,
  TriangleAlert,
} from 'lucide-react'
import { cx } from '@/utils/cx'
import type { AlertProps, AlertTone } from './types'

const TONES: Record<
  AlertTone,
  { Icon: LucideIcon; box: string; icon: string }
> = {
  info: {
    Icon: Info,
    box: 'border-sky-400/30 bg-sky-400/10 text-sky-50',
    icon: 'text-sky-300',
  },
  warning: {
    Icon: TriangleAlert,
    box: 'border-amber-400/30 bg-amber-400/10 text-amber-50',
    icon: 'text-amber-300',
  },
  error: {
    Icon: CircleAlert,
    box: 'border-red-400/30 bg-red-500/10 text-red-50',
    icon: 'text-red-300',
  },
  success: {
    Icon: CircleCheck,
    box: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-50',
    icon: 'text-emerald-300',
  },
}

/** A message about what just happened, such as a warning or an error. */
export function Alert({
  tone = 'info',
  title,
  action,
  children,
  className,
}: Readonly<AlertProps>) {
  const { Icon, box, icon } = TONES[tone]
  const urgent = tone === 'error' || tone === 'warning'

  return (
    <div
      role={urgent ? 'alert' : 'status'}
      className={cx(
        'flex gap-3 rounded-lg border px-4 py-3 text-sm',
        box,
        className,
      )}
    >
      <Icon className={cx('mt-0.5 size-4 shrink-0', icon)} />
      <div className='flex min-w-0 flex-1 flex-col gap-1'>
        {title && <p className='font-semibold'>{title}</p>}
        {children}
        {action && <div className='mt-2'>{action}</div>}
      </div>
    </div>
  )
}
