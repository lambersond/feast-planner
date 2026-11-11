import type { MealReminderSetting } from '@/schemas/meal-reminder-schema'

const REMINDER = '/api/account/reminder'

// What went wrong, in the API's words when it says
async function failure(response: Response | void, fallback: string) {
  const body = await response?.json().catch(() => {})
  return new Error(typeof body?.message === 'string' ? body.message : fallback)
}

/** The person's daily reminder of the day's meals. */
export async function fetchReminder(): Promise<MealReminderSetting> {
  const response = await fetch(REMINDER, { credentials: 'include' }).catch(
    () => {},
  )
  if (!response?.ok) {
    throw await failure(
      response,
      'Your reminder couldn’t be loaded. Refresh the page to try again.',
    )
  }
  return response.json()
}

/** Saves the person's reminder: on, at an hour in a time zone, or off. */
export async function saveReminder(setting: MealReminderSetting) {
  const response = await fetch(REMINDER, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(setting),
  }).catch(() => {})
  if (!response?.ok) {
    throw await failure(response, 'Your reminder couldn’t be saved. Try again.')
  }
}
