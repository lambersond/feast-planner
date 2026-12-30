'use client'

import { type ChangeEvent, useId, useState } from 'react'
import { AI_NOTE } from '../swap-ideas/constants'
import { SwapGoalButtons } from '../swap-ideas/swap-goal-buttons'
import { SwapIdea } from '../swap-ideas/swap-idea'
import { useSwapIdeas } from '../swap-ideas/use-swap-ideas'
import { ideaKey, ideasSaid } from '../swap-ideas/utils'
import { SWAP_IDEAS } from './constants'
import { KeepIdea } from './keep-idea'
import { useKeepIdea } from './use-keep-idea'
import { ideaNotes, keepState, namesAsked } from './utils'
import { Alert, Select } from '@/components/common'
import { SWAP_IDEA_LIMITS } from '@/constants'
import type { SwapIdeasPanelProps } from './types'
import type { SwapGoal } from '../swap-ideas/types'

/**
 * Swap ideas from AI, under Your swaps, for someone signed in, on a recipe
 * that needs something: for the whole recipe or one of its first lines,
 * healthier or other options, each idea with Keep, which keeps it as their
 * swap for that line's need. Kept answers show though AI isn't on. Asking
 * and keeping need the internet.
 */
export function SwapIdeasPanel({
  recipeId,
  lines,
  lineCount,
  yourSwaps,
  level,
}: Readonly<SwapIdeasPanelProps>) {
  const { asking, shown, error, offline, ask, clear, goalRef } =
    useSwapIdeas(recipeId)
  const keeper = useKeepIdea({ recipeId, view: yourSwaps })
  // The line asked about, or none for the whole recipe
  const [line, setLine] = useState<number>()
  const headingId = useId()
  const forId = useId()
  const firstId = `${forId}-first`
  // One under the Ingredients heading
  const Heading = level === 2 ? 'h3' : 'h4'
  const firstOnly = lineCount > SWAP_IDEA_LIMITS.lines
  const ideas = shown?.ideas ?? []
  const states = ideas.map(idea => keepState(idea, keeper.needs))
  const notes = ideaNotes(states, yourSwaps.gone)
  // Said as it goes, and seen when there are no ideas
  const said = ideasSaid(asking !== undefined, shown)
  const none = shown !== undefined && ideas.length === 0
  // What's asked waits for a Keep, so why it failed shows with its answer
  const keeping = keeper.keeping !== undefined

  // A new choice takes away the answer shown, until a button's pressed
  const choose = (event: ChangeEvent<HTMLSelectElement>) => {
    const { value } = event.target
    setLine(value === '' ? undefined : Number(value))
    clear()
    keeper.clearFailure()
  }

  // Why a Keep failed goes with the answer it was tried on
  const askFor = (goal: SwapGoal) => {
    keeper.clearFailure()
    return ask(goal, namesAsked(lines, line), line)
  }

  return (
    <section
      aria-labelledby={headingId}
      className='mt-2 flex flex-col gap-3 border-t border-border-light pt-5'
    >
      <Heading id={headingId} className='font-display text-xl'>
        {SWAP_IDEAS.heading}
      </Heading>
      <p>{SWAP_IDEAS.intro}</p>
      <div className='flex flex-col gap-1'>
        <Select
          name={forId}
          label={SWAP_IDEAS.for}
          size='lg'
          value={line ?? ''}
          disabled={keeping}
          onChange={choose}
          aria-describedby={firstOnly ? firstId : undefined}
        >
          <option value=''>{SWAP_IDEAS.whole}</option>
          {lines.map(({ label }, place) => (
            <option key={`${place}-${label}`} value={place}>
              {label}
            </option>
          ))}
        </Select>
        {firstOnly && (
          <p id={firstId} className='text-sm text-text-secondary'>
            {SWAP_IDEAS.firstLines}
          </p>
        )}
      </div>
      <SwapGoalButtons
        pressed={shown?.goal}
        asking={asking}
        offline={offline}
        waiting={keeping}
        goalRef={goalRef}
        onAsk={askFor}
      />
      <p
        aria-live='polite'
        className={none ? 'text-text-secondary' : 'sr-only'}
      >
        {said}
      </p>
      {error && <Alert tone='error'>{error}</Alert>}
      {ideas.length > 0 && (
        <>
          {notes.map(note => (
            <p key={note} className='text-text-secondary'>
              {note}
            </p>
          ))}
          <ul className='flex flex-col divide-y divide-border-light'>
            {ideas.map((idea, at) => {
              // The server answers only while its lines are the page's
              const lineName = lines.at(idea.line)?.name
              return (
                <SwapIdea key={ideaKey(idea)} idea={idea} lineName={lineName}>
                  <KeepIdea
                    idea={idea}
                    state={states[at]}
                    lineName={lineName}
                    keeper={keeper}
                  />
                </SwapIdea>
              )
            })}
          </ul>
          <p className='text-sm text-text-secondary'>{AI_NOTE}</p>
        </>
      )}
    </section>
  )
}
