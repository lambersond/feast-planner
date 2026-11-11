'use client'

import { useId } from 'react'
import { MealReminderSetting } from './meal-reminder-setting'
import { CARD } from './styles'
import {
  PushControls,
  usePushSettings,
  vapidPublicKey,
} from '@/components/push'

// The reminder, then this device's notifications, which it needs
function ReminderAndDevice({ vapidKey }: Readonly<{ vapidKey: string }>) {
  const headingId = useId()
  const push = usePushSettings(vapidKey)

  return (
    <>
      <MealReminderSetting push={push.state} />
      <div
        role='group'
        aria-labelledby={headingId}
        className='flex flex-col gap-4 border-t border-border-light pt-4'
      >
        <h3 id={headingId} className='font-semibold'>
          This device
        </h3>
        <PushControls push={push} />
      </div>
    </>
  )
}

/**
 * The person's notifications: their daily reminder of the day's meals, and
 * whether this device gets notifications, with the way to turn them on or
 * off. Without a key to send them with, there's only the reminder, which
 * says they can't be sent.
 */
export function NotificationsSection() {
  const headingId = useId()
  const key = vapidPublicKey()

  return (
    <section aria-labelledby={headingId} className={CARD}>
      <h2 id={headingId} className='text-xl font-bold'>
        Notifications
      </h2>
      {key ? (
        <ReminderAndDevice vapidKey={key} />
      ) : (
        <MealReminderSetting push='unavailable' />
      )}
    </section>
  )
}
