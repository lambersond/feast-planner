import { cache } from 'react'
import { shareMetadata } from './share-metadata'
import { SharePage } from '@/components/recipe/share-page'
import { getSessionUserId } from '@/lib/auth'
import { recipeShareService } from '@/server/recipe-share'
import type { ShareRouteProps } from './types'
import type { Metadata } from 'next'

// Shared by generateMetadata and the page, so the link is read once
const loadShare = cache(async (token: string) =>
  recipeShareService.openShare(token, await getSessionUserId()),
)

export async function generateMetadata({
  params,
}: ShareRouteProps): Promise<Metadata> {
  const { token } = await params
  return shareMetadata(await loadShare(token))
}

// Where a link to share a copy of a recipe leads
export default async function ShareRoute({ params }: ShareRouteProps) {
  const { token } = await params
  return <SharePage view={await loadShare(token)} token={token} />
}
