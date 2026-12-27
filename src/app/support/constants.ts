import type { SupportInterval, SupportTier } from '@/constants/support'

/** What the menu says under each tier. */
export const TIER_NOTES: Record<SupportTier, string> = {
  tasty: 'A good meal.',
  delicious: 'Worth coming back for.',
  'chefs-kiss': 'Compliments to the chef.',
}

/** How often a tier is paid, as the menu's tabs say it. */
export const INTERVAL_LABELS: Record<SupportInterval, string> = {
  month: 'Monthly',
  year: 'Yearly',
}
