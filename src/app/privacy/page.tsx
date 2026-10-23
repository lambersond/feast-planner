import { PrivacyPolicy } from '@/components/privacy'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Privacy policy | Feast Planner',
  description:
    'What Feast Planner and its Chrome extension keep about you, why, and who else sees it.',
}

export default function Privacy() {
  return <PrivacyPolicy />
}
