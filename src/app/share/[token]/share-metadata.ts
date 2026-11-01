import type { ShareView } from '@/schemas/types'
import type { Metadata } from 'next'

/**
 * A share link's page title. It's for whoever has the link, so search
 * engines are asked to leave it out.
 */
export function shareMetadata(view: ShareView): Metadata {
  const title =
    view.status === 'open'
      ? `${view.recipe.title} | Feast Planner`
      : 'Shared recipe | Feast Planner'
  return { title, robots: { index: false, follow: false } }
}
