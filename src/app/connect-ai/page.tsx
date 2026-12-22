import { notFound } from 'next/navigation'
import { AppSetups } from './app-setups'
import { FirstRecipeTips } from './first-recipe-tips'
import { connectorIsOn } from '@/server/recipe-connector/switch'
import type { Metadata } from 'next'

// Named only while the switch is on, so the 404 doesn't carry the page's
// title. Read when the site is built, like the page
export function generateMetadata(): Metadata {
  if (!connectorIsOn()) return {}

  return {
    title: 'Connect your AI | Feast Planner',
    robots: { index: false, follow: false },
  }
}

// Built ahead of time, so the switch is read when the site is built and
// "not found" is a real 404. Drawn on each visit, the loading screen would
// go first and lock in a 200; this makes the build fail if that creeps in
export const dynamic = 'error'

// How to add the recipe checker to your own AI app, while the checker's
// switch is on. Nothing in the app links here yet: testers get the address
export default function ConnectAiPage() {
  if (!connectorIsOn()) notFound()

  return (
    <article className='flex w-full max-w-3xl flex-col gap-8 pt-8 leading-relaxed text-text-primary/85'>
      <header className='flex flex-col gap-3'>
        <h1 className='font-display text-3xl text-text-primary'>
          Connect your AI
        </h1>
        <p>
          Add Feast Planner to Claude or ChatGPT once. Then tell your AI a
          recipe, typed or spoken. It asks about anything missing and gives you
          a link. Tap it, check the recipe, and save it.
        </p>
        <p>
          For this, Feast Planner doesn’t use or pay for any AI. Your AI app
          does the work, on your own plan.
        </p>
        <p>
          Saving needs a Feast Planner account. If you’re not signed in when the
          recipe opens, you’ll be asked to sign in with Google.
        </p>
      </header>

      <AppSetups />
      <FirstRecipeTips />

      <div className='flex flex-col gap-3 text-sm text-text-secondary'>
        <p>
          Rather copy and paste? In Feast Planner, choose <b>Add a recipe</b>,
          then <b>With your AI assistant</b>.
        </p>
        <p>
          To stop, remove Feast Planner from your AI app: from Claude’s
          connectors, or ChatGPT’s plugins.
        </p>
      </div>
    </article>
  )
}
