import type { ReactNode } from 'react'

export type HomeForSessionProps = {
  /** What home is for someone who isn't signed in. */
  signedOut: ReactNode
}

/** A step of how Feast Planner works, with a picture of it. */
export type WelcomeStep = {
  title: string
  text: string
  more?: string
  mockup: ReactNode
}

export type HowItWorksStepProps = {
  step: WelcomeStep
  index: number
}
