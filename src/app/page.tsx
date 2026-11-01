import { HomeForSession } from './_home/home-for-session'
import { Welcome } from './_home/welcome'

// Signed in, home is the meal plan; signed out, it says what Feast Planner is
export default function Home() {
  return <HomeForSession signedOut={<Welcome />} />
}
