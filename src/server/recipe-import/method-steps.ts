import {
  isOnlyMethodHeading,
  methodLabelOf,
  methodsNamedBy,
  methodsOf,
} from '@/utils/cooking-methods'
import { splitMethod } from '@/utils/recipe-lines'

type StepLike = { text: string; section?: string | null }

// A step that's only a way to cook's heading, as some pages give them:
// "STOVE TOP DIRECTIONS", "Instant Pot:". One that says more is a step
// without its full stop, as "Remove from the oven" is
const headingStepOf = (text: string) =>
  isOnlyMethodHeading(text) ? text.replace(/\s*:$/, '').trim() : undefined

/**
 * Puts the steps of each way to cook a recipe in a section named for it,
 * where a page says which way a step is for in its text rather than in
 * sections. A step that starts with a way's label, as "Slow Cooker: Cook
 * on low…" does, goes in a section of that name, without it. A step that's
 * only a way's heading, as "STOVE TOP DIRECTIONS" is, becomes the section
 * of the steps after it in its own section, up to the next label. Only a
 * recipe that names at least two different ways like this has them, so
 * "Oven: 350°F" in a recipe with one way is left as it is, as are "Oven:"
 * and "Bake:", one way in different words.
 */
export function labelledMethods<S extends StepLike>(steps: S[]): S[] {
  // A step that starts with a label isn't a heading, though "Slow cooker:
  // all of it on low" reads as one
  const read = steps.map(step => {
    const label = methodLabelOf(step.text)
    return {
      step,
      label,
      heading: label ? undefined : headingStepOf(step.text),
    }
  })
  const named = read.flatMap(({ label, heading }) => {
    const name = label?.label ?? heading
    return name === undefined ? [] : [methodsNamedBy(name)]
  })
  if (new Set(named).size < 2) return steps

  const sectioned: S[] = []
  let heading: { name: string; within?: string | null } | undefined
  for (const { step, label, heading: name } of read) {
    if (name) {
      heading = { name, within: step.section }
      continue
    }
    if (
      label ||
      (step.section ?? undefined) !== (heading?.within ?? undefined)
    ) {
      heading = undefined
    }
    if (label) {
      sectioned.push({ ...step, text: label.text, section: label.label })
    } else {
      sectioned.push(heading ? { ...step, section: heading.name } : step)
    }
  }
  return sectioned
}

/**
 * Splits a method that came as one step into steps, as `splitMethod` does,
 * and the same within a recipe that gives more than one way to cook it:
 * each way that's one step, and the steps before and after them that every
 * way shares, if they're one. The steps keep their sections.
 */
export function splitMethods<S extends StepLike>(
  steps: S[],
): { steps: S[]; guessed: boolean } {
  const found = methodsOf(steps)
  if (!found) return splitMethod(steps)

  const parts = [
    found.before,
    ...found.methods.map(method => method.steps),
    found.after,
  ].map(part => splitMethod(part))
  return {
    steps: parts.flatMap(part => part.steps),
    guessed: parts.some(part => part.guessed),
  }
}

/**
 * A recipe's steps as an import gives them: each way to cook it labelled
 * in its text put in its own section, then any part that came as one
 * paragraph split, saying whether where its steps end is a guess.
 */
export function methodSteps<S extends StepLike>(steps: S[]) {
  return splitMethods(labelledMethods(steps))
}
