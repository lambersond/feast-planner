import type { ButtonProps } from '@/components/common/button'
import type { StripeFailure } from '@/components/support/types'
import type {
  SupportInterval,
  SupportReturn,
  SupportTier,
} from '@/constants/support'
import type { SupportChoice } from '@/schemas/support-schema'
import type { SupportState } from '@/schemas/types'
import type { SessionContextValue } from 'next-auth/react'
import type { ReactNode, RefObject } from 'react'

/** Whether the person is signed in, as far as the page knows yet. */
export type SessionStatus = SessionContextValue['status']

/** Who's looking at the support page, as far as it knows yet. */
export type Viewer =
  'loading' | 'signed-out' | 'signed-in' | 'supporter' | 'unavailable'

/** Who the menu is shown to: anyone, while support is available. */
export type MenuViewer = Exclude<Viewer, 'unavailable'>

/** The support page's state, and going to Stripe from it. */
export type SupportPageState = {
  support?: SupportState
  loadError?: string
  /** How Stripe sent them back, once, if it did. */
  returned?: SupportReturn
  /** Whether it's still looking for the tier they just subscribed to. */
  checkingTier: boolean
  /** The key of what's being opened at Stripe, if anything. */
  opening?: string
  failure?: StripeFailure
  choose: (choice: SupportChoice) => void
  manage: VoidFunction
  /** The thanks, focused once they're back from paying. */
  thanksRef: RefObject<HTMLDivElement | null>
}

export type SignInToSupportProps = Pick<
  ButtonProps,
  'variant' | 'size' | 'className' | 'children'
>

export type IntervalTabsProps = {
  interval: SupportInterval
  disabled: boolean
  onChange: (interval: SupportInterval) => void
}

export type TierLineProps = {
  tier: SupportTier
  interval: SupportInterval
  /** Said at the end of the tier's note, such as that it's theirs. */
  aside?: ReactNode
}

export type TierChoicesProps = {
  interval: SupportInterval
  tier: SupportTier
  signedIn: boolean
  /** Whether anything's being opened at Stripe. */
  busy: boolean
  /** Whether it's the tier chosen that's being opened at Stripe. */
  loading: boolean
  onTierChange: (tier: SupportTier) => void
  onChoose: VoidFunction
}

export type TierListProps = {
  interval: SupportInterval
  yourTier: SupportTier
  busy: boolean
  onManage: VoidFunction
}

export type MenuCardProps = {
  viewer: MenuViewer
  yourTier?: SupportTier
  opening?: string
  failure?: StripeFailure
  onChoose: (choice: SupportChoice) => void
  onManage: VoidFunction
}

export type YourSupportProps = {
  tier: SupportTier
  opening?: string
  /** Why the portal couldn't be opened, if it couldn't. */
  error?: string
  onManage: VoidFunction
}

export type PayWhatYouWantProps = {
  viewer: MenuViewer
  opening?: string
  /** Why Stripe couldn't be opened to pay, if it couldn't. */
  error?: string
  onChoose: VoidFunction
}
