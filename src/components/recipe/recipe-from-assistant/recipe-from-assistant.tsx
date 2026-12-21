'use client'

import { BookOpenCheck } from 'lucide-react'
import { SignInToAdd } from '../sign-in-to-add'
import { AssistantRecipeCard } from './assistant-recipe-card'
import { LinkMessage } from './link-message'
import { useRecipeFromAssistant } from './use-recipe-from-assistant'
import { Button, LogoLoader } from '@/components/common'

const SMALL_PRINT = 'text-sm text-text-secondary'

/**
 * Opens a recipe someone's AI assistant sent in a link, through Feast
 * Planner's recipe checker. It's shown at a glance, read from the link
 * before anyone signs in, then opened for the person to review and save.
 * Nothing's fetched or saved until they tap Save.
 */
export function RecipeFromAssistant() {
  const { session, link, review } = useRecipeFromAssistant()

  if (link.status === 'reading') return <LogoLoader />
  if (link.status !== 'ready') return <LinkMessage problem={link.status} />
  if (session === 'loading') return <LogoLoader />

  const signedIn = session === 'authenticated'

  return (
    <section className='flex w-full max-w-2xl min-w-0 flex-col gap-6 pt-8'>
      <h1 className='font-display text-3xl'>Recipe from your assistant</h1>
      <AssistantRecipeCard recipe={link.imported.recipe}>
        {signedIn && (
          <div>
            <Button icon={BookOpenCheck} onClick={() => review(link.imported)}>
              Review and save
            </Button>
          </div>
        )}
      </AssistantRecipeCard>
      {!signedIn && (
        <div className='flex flex-col gap-3'>
          <SignInToAdd />
          <p className={SMALL_PRINT}>
            Nothing’s saved until you check it and tap Save.
          </p>
          {!link.kept && (
            <p className={SMALL_PRINT}>
              After you sign in, tap the link in your chat again.
            </p>
          )}
        </div>
      )}
    </section>
  )
}
