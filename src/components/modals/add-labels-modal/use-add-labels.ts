import { useState } from 'react'
import { useChangeReview } from '../change-review'
import { addLabels, previewAddLabels } from '../labels-api'
import { checkAdding } from './utils'
import type { OnLabelsAdded } from './types'

/**
 * The steps of adding labels to recipes: the labels to add, then the
 * summary of what adding them does, which `review` counts and makes. Going
 * on checks them as the API would, saying what's wrong; going back keeps
 * them.
 */
export function useAddLabels(recipeIds: number[], onAdded: OnLabelsAdded) {
  const [added, setAdded] = useState<string[]>([])
  const [problem, setProblem] = useState<string>()
  const review = useChangeReview({
    preview: previewAddLabels,
    make: addLabels,
    onDone: onAdded,
    failed: 'The labels couldn’t be added.',
  })

  const change = (labels: string[]) => {
    setProblem(undefined)
    setAdded(labels)
  }

  const next = () => {
    const { change: adding, problem: why } = checkAdding(recipeIds, added)
    setProblem(why)
    if (adding) review.review(adding)
  }

  return { added, problem, review, change, next, back: review.drop }
}
