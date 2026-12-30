import { CircleAlert } from 'lucide-react'
import { HAVE_IT_NAME } from './constants'
import { SuggestionLine } from './suggestion-line'
import { Button, Spinner } from '@/components/common'
import type { SuggestionCardProps } from './types'

/**
 * A recipe in What you can make: its title, linking to it, how much of it
 * is at home, Plan it, and under them, what it uses in place of what it
 * needs, what it uses that's soon to expire or past its date, why it might
 * seem a repeat, and what's missing, each with Have it when adding it would
 * count it as at home. It carries its recipe's id, so focus can find it
 * after Have it.
 */
export function SuggestionCard({
  card: { suggestion, using, dated, missing },
  note,
  adding,
  onHaveIt,
  onPlan,
}: Readonly<SuggestionCardProps>) {
  const { recipe } = suggestion
  // What Have it can add, whose places focus goes by, and which of them
  // is being added
  const addable = missing.filter(need => need.canAdd)
  const addingHere = adding?.recipeId === recipe.id ? adding.match : undefined
  const more =
    using !== undefined ||
    dated.length > 0 ||
    note !== undefined ||
    missing.length > 0

  return (
    <li data-recipe={recipe.id} className='flex flex-col gap-1 py-3.5'>
      <SuggestionLine suggestion={suggestion} size='md' onPlan={onPlan} />
      {more && (
        <div className='flex flex-col gap-1 pl-15 text-[0.8125rem]'>
          {using && <p className='text-text-secondary'>{using}</p>}
          {dated.map(line => (
            <p
              key={line}
              className='flex items-center gap-1.5 font-semibold text-text-primary wrap-anywhere'
            >
              <CircleAlert
                aria-hidden
                className='size-3.5 shrink-0 text-warning'
              />
              {line}
            </p>
          ))}
          {note && <p className='text-text-secondary'>{note}</p>}
          {missing.length > 0 && (
            <>
              <p className='mt-1 font-bold text-text-secondary'>Missing</p>
              <ul>
                {missing.map(need => {
                  // The one being added spins and keeps focus, which a
                  // browser takes from a disabled button, ignoring presses
                  // till it's done; the rest wait
                  const busy = addingHere === need.match
                  return (
                    <li
                      key={need.match}
                      className='flex min-h-11 items-center justify-between gap-2 text-[0.9375rem]'
                    >
                      <span className='min-w-0 wrap-anywhere'>{need.name}</span>
                      {need.canAdd && (
                        <Button
                          name={HAVE_IT_NAME}
                          variant='ghost'
                          icon={busy ? Spinner : undefined}
                          aria-label={`Have it: ${need.name}`}
                          aria-disabled={busy || undefined}
                          disabled={adding !== undefined && !busy}
                          onClick={() => onHaveIt(need, addable.indexOf(need))}
                          className='-mr-2'
                        >
                          Have it
                        </Button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </div>
      )}
    </li>
  )
}
