import { SharedRecipeDetails } from '../recipe-details'
import { ShareGone } from './share-gone'
import { SharePanel } from './share-panel'
import type { SharePageProps } from './types'

/**
 * A share link's page: the recipe it gives, read only, and what the person
 * can do with it, or that the link is gone.
 */
export function SharePage({ view, token }: Readonly<SharePageProps>) {
  if (view.status === 'gone') return <ShareGone />

  return (
    <SharedRecipeDetails recipe={view.recipe}>
      <div className='pt-1'>
        <SharePanel viewer={view.viewer} token={token} />
      </div>
    </SharedRecipeDetails>
  )
}
