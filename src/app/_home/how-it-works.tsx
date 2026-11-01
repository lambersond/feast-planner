import { HowItWorksStep } from './how-it-works-step'
import { PlanMockup } from './plan-mockup'
import { SaveMockup } from './save-mockup'
import { ShopMockup } from './shop-mockup'
import type { WelcomeStep } from './types'

const STEPS: WelcomeStep[] = [
  {
    title: 'Save any recipe in one click',
    text: 'On a recipe site, click the Feast Planner button. It reads the recipe for you, so there’s nothing to copy out by hand. Check what it found, fix anything that’s off, and save.',
    more: 'Works with the Chrome extension, a bookmark in any other browser, or a link you paste in, Pinterest pins included.',
    mockup: <SaveMockup />,
  },
  {
    title: 'Plan the week from your recipes',
    text: 'Say how many meals you want and which tags to draw from, like soup or chicken, or which to skip. Feast Planner picks them for you. Swap any you don’t fancy and choose which day each one goes on.',
    more: 'Your next meal is always first on the page. Mark it cooked when you’re done.',
    mockup: <PlanMockup />,
  },
  {
    title: 'Shop from one list',
    text: 'Your shopping list adds up what every meal needs. Group it by item, meal or dish, check things off as you shop, or copy it into your notes.',
    mockup: <ShopMockup />,
  },
]

export function HowItWorks() {
  return (
    <section
      aria-labelledby='how-it-works'
      className='flex flex-col gap-14 border-t border-border-light py-14 sm:py-20'
    >
      <h2 id='how-it-works' className='font-display text-4xl'>
        How it works
      </h2>
      <ol className='flex flex-col gap-18'>
        {STEPS.map((step, index) => (
          <HowItWorksStep key={step.title} step={step} index={index} />
        ))}
      </ol>
    </section>
  )
}
