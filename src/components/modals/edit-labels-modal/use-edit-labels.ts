import { useState } from 'react'
import { useChangeReview } from '../change-review'
import { previewRelabel, relabelRecipes } from '../labels-api'
import { checkChange, pickedProblem, togglePicked } from './utils'
import type { EditLabelsStep, LabelAction, OnRelabeled } from './types'

/**
 * The steps of editing labels: the labels picked, what to do with them, and
 * the summary of the change, which `relabel` reviews and makes. Going on
 * checks the choices as the API would, saying what's wrong; going back
 * keeps them.
 */
export function useEditLabels(onChanged: OnRelabeled) {
  // The step before the summary, which shows while a change is reviewed
  const [choosing, setChoosing] =
    useState<Exclude<EditLabelsStep, 'summary'>>('pick')
  const [picked, setPicked] = useState<string[]>([])
  const [action, setAction] = useState<LabelAction>('change')
  const [target, setTarget] = useState('')
  const [problem, setProblem] = useState<string>()
  const relabel = useChangeReview({
    preview: previewRelabel,
    make: relabelRecipes,
    onDone: onChanged,
    failed: 'The labels couldn’t be changed.',
  })

  const step: EditLabelsStep = relabel.change ? 'summary' : choosing

  const toggle = (label: string) => {
    setProblem(undefined)
    setPicked(current => togglePicked(current, label))
  }

  const choose = (next: LabelAction) => {
    setProblem(undefined)
    setAction(next)
  }

  const type = (text: string) => {
    setProblem(undefined)
    setTarget(text)
  }

  const next = () => {
    if (step === 'pick') {
      const why = pickedProblem(picked)
      setProblem(why)
      if (!why) setChoosing('action')
      return
    }
    const { change, problem: why } = checkChange(picked, action, target)
    setProblem(why)
    if (change) relabel.review(change)
  }

  const back = () => {
    setProblem(undefined)
    if (relabel.change) relabel.drop()
    else setChoosing('pick')
  }

  return {
    step,
    picked,
    action,
    target,
    problem,
    relabel,
    toggle,
    choose,
    type,
    next,
    back,
  }
}
