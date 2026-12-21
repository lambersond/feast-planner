import { summaryOf } from './utils'
import type { AssistantRecipeCardProps } from './types'

/**
 * A recipe from an assistant at a glance: its title, on one line and as
 * plain text, never a link, and its size.
 */
export function AssistantRecipeCard({
  recipe,
  children,
}: Readonly<AssistantRecipeCardProps>) {
  const title = recipe.title || 'Untitled recipe'

  return (
    <div className='flex min-w-0 flex-col gap-4 rounded-2xl border border-border-light bg-card p-6 shadow-card'>
      <div className='min-w-0'>
        <h2 className='truncate text-xl font-semibold' title={title}>
          {title}
        </h2>
        <p className='text-sm text-text-secondary'>{summaryOf(recipe)}</p>
      </div>
      {children}
    </div>
  )
}
