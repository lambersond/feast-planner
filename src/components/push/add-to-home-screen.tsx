import { HomeScreenSteps } from '@/components/install-app/home-screen-steps'

/** On an iPhone or iPad, how to get notifications: from the Home Screen. */
export function AddToHomeScreen() {
  return (
    <div className='flex flex-col gap-2 text-text-secondary'>
      <p>
        On an iPhone or iPad, Feast Planner can notify you once it’s on your
        Home Screen:
      </p>
      <HomeScreenSteps then='Open Feast Planner from your Home Screen, and turn notifications on here.' />
    </div>
  )
}
