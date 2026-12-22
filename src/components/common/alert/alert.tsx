import clsx from 'clsx'
import {
  CircleAlert,
  CircleCheck,
  Info,
  type LucideIcon,
  TriangleAlert,
} from 'lucide-react'
import type { AlertProps, AlertTone } from './types'

const TONES: Record<
  AlertTone,
  { Icon: LucideIcon; box: string; icon: string }
> = {
  info: {
    Icon: Info,
    box: 'border-info/40 bg-info/10',
    icon: 'text-info',
  },
  warning: {
    Icon: TriangleAlert,
    box: 'border-warning/40 bg-warning/10',
    icon: 'text-warning',
  },
  error: {
    Icon: CircleAlert,
    box: 'border-danger/40 bg-danger/10',
    icon: 'text-danger',
  },
  success: {
    Icon: CircleCheck,
    box: 'border-success/40 bg-success/10',
    icon: 'text-success',
  },
}

/** A message about what just happened, such as a warning or an error. */
export function Alert({
  tone = 'info',
  title,
  action,
  children,
  className,
  live = true,
}: Readonly<AlertProps>) {
  const { Icon, box, icon } = TONES[tone]
  const urgent = tone === 'error' || tone === 'warning'
  const role = urgent ? 'alert' : 'status'

  return (
    <div
      role={live ? role : undefined}
      className={clsx(
        'flex gap-3 rounded-lg border px-4 py-3 text-sm text-text-primary',
        box,
        className,
      )}
    >
      <Icon className={clsx('mt-0.5 size-4 shrink-0', icon)} />
      <div className='flex min-w-0 flex-1 flex-col gap-1'>
        {title && <p className='font-semibold'>{title}</p>}
        {children}
        {action && <div className='mt-2'>{action}</div>}
      </div>
    </div>
  )
}
