import type { ShareView, ShareViewer } from '@/schemas/types'

export type SharePageProps = {
  view: ShareView
  /** The link's token, from its address, to add a copy with. */
  token: string
}

export type SharePanelProps = {
  viewer: ShareViewer
  token: string
}
