import { RecipeFromAssistant } from '@/components/recipe/recipe-from-assistant'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Recipe from your assistant | Feast Planner',
  robots: { index: false, follow: false },
}

// Where a link from someone's AI assistant opens its recipe, which comes
// after the #. It isn't behind the recipe checker's switch: it keeps
// nothing and reads the recipe in the browser, so links already given out
// still open once the checker is off
export default function FromAssistantPage() {
  return <RecipeFromAssistant />
}
