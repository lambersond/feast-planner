import { useId } from 'react'
import { SuggestionCard } from './suggestion-card'
import { usePlanIt } from './use-plan-it'
import { useSuggestionFocus } from './use-suggestion-focus'
import { useVariety } from '@/hooks/use-variety'
import type { SuggestionGroupsProps } from './types'

/**
 * What you can make's recipes, in their groups, everything at home first,
 * each with Have it on what it's missing and Plan it, then the notes on
 * what isn't counted.
 */
export function SuggestionGroups({
  groups,
  notes,
  headingRef,
  onHaveIt,
  onSay,
}: Readonly<SuggestionGroupsProps>) {
  const id = useId()
  const { listRef, adding, add } = useSuggestionFocus(onHaveIt, headingRef)
  const planIt = usePlanIt(onSay)
  const { repeatNote } = useVariety()

  return (
    <div ref={listRef} className='flex flex-col gap-5'>
      {groups.map(({ key, heading, cards }) => (
        <section
          key={key}
          aria-labelledby={`${id}-${key}`}
          className='flex flex-col gap-2'
        >
          <h3 id={`${id}-${key}`} className='font-semibold'>
            {heading}
          </h3>
          <ul className='divide-y divide-border-light rounded-2xl bg-card px-3.5 sm:px-4'>
            {cards.map(card => (
              <SuggestionCard
                key={card.suggestion.recipe.id}
                card={card}
                note={repeatNote(card.suggestion.recipe.id)}
                adding={adding}
                onHaveIt={(need, place) =>
                  add(card.suggestion.recipe.id, need, place)
                }
                onPlan={() => planIt(card.suggestion)}
              />
            ))}
          </ul>
        </section>
      ))}
      <ul className='flex flex-col gap-1 text-sm text-text-secondary'>
        {notes.map(note => (
          <li key={note}>{note}</li>
        ))}
      </ul>
    </div>
  )
}
