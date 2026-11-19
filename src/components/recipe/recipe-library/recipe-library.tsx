'use client'

import { useRef, useState } from 'react'
import clsx from 'clsx'
import { ListChecks, Tags } from 'lucide-react'
import { redirect, useRouter } from 'next/navigation'
import { canEdit } from '../utils/recipe-access'
import { DraftList } from './draft-list'
import { EmptyLibrary } from './empty-library'
import { NoMatches } from './no-matches'
import { RecipeList } from './recipe-list'
import { RecipeSearch } from './recipe-search'
import { SelectionBar } from './selection-bar'
import { TagFilter } from './tag-filter'
import { useLabelEditing } from './use-label-editing'
import { useRecipeSelection } from './use-recipe-selection'
import { useRecipeStatus } from './use-recipe-status'
import { countPhrase, filterRecipes } from './utils'
import { Alert, Button, LogoLoader } from '@/components/common'
import { useRecipes, useRecipesStatus } from '@/hooks/use-recipes'
import { useSessionStatus } from '@/hooks/use-session-status'
import { tagCounts } from '@/utils/pick-meals'
import type { LibraryProps } from './types'

function Library({ draftId }: Readonly<LibraryProps>) {
  const router = useRouter()
  const recipes = useRecipes()
  const status = useRecipesStatus()
  const planned = useRecipeStatus()
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string>()
  const search = useRef<HTMLInputElement>(null)
  const selectButton = useRef<HTMLButtonElement>(null)

  const counts = tagCounts(recipes)
  const searched = query.trim().toLowerCase()
  const shown = filterRecipes(recipes, tag, searched)
  const labels = useLabelEditing(counts, setTag, search)
  const selection = useRecipeSelection(recipes, shown)
  // Only recipes the person can edit can be selected, to add labels to
  const selectable = recipes.some(recipe => canEdit(recipe))
  const picking = selection.selecting
    ? { picked: selection.picked, onToggle: selection.toggle }
    : undefined

  // Back to every recipe, with the search box ready for another go
  const showAll = () => {
    setQuery('')
    setTag(undefined)
    search.current?.focus()
  }

  // Back to the recipes as they were, with focus on the button that selects
  // them, as the bar goes
  const stopSelecting = () => {
    selection.done()
    selectButton.current?.focus()
  }

  return (
    <div
      className={clsx(
        'flex w-full flex-col gap-5 pt-8',
        // Room for the selection bar at the bottom of phones' screens
        selection.selecting && 'max-md:pb-32',
      )}
    >
      <header className='flex flex-wrap items-end justify-between gap-4'>
        <div>
          <h1 className='font-display text-3xl'>My recipes</h1>
          {recipes.length > 0 && (
            <p aria-live='polite' className='mt-1 text-text-secondary'>
              {countPhrase(shown.length, recipes.length, tag, searched)}
            </p>
          )}
        </div>
        {recipes.length > 0 && (
          <RecipeSearch ref={search} query={query} onChange={setQuery} />
        )}
      </header>

      <DraftList
        openId={draftId}
        // Opened once, so going back or refreshing doesn't open it again
        onOpened={() => router.replace('/my-recipes', { scroll: false })}
      />

      {status === 'error' && (
        <Alert tone='error'>
          Your recipes couldn’t be loaded. Refresh the page to try again.
        </Alert>
      )}

      {(counts.length > 0 || selectable) && (
        <div className='flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4'>
          {counts.length > 0 && (
            <div className='min-w-0 sm:flex-1'>
              <TagFilter
                counts={counts}
                total={recipes.length}
                tag={tag}
                onChange={setTag}
              />
            </div>
          )}
          <div className='flex gap-2 self-start sm:ml-auto'>
            {selectable && (
              <Button
                ref={selectButton}
                variant='secondary'
                icon={ListChecks}
                aria-pressed={selection.selecting}
                onClick={selection.selecting ? stopSelecting : selection.start}
              >
                Select
              </Button>
            )}
            {counts.length > 0 && (
              <Button variant='secondary' icon={Tags} onClick={labels.edit}>
                Edit labels
              </Button>
            )}
          </div>
        </div>
      )}
      {/* Says what changing labels did, kept on the page for it to be heard */}
      <p role='status' className='text-sm text-text-secondary empty:sr-only'>
        {labels.status}
      </p>

      {selection.selecting && (
        <SelectionBar
          count={selection.ids.length}
          hidden={selection.hidden}
          onSelectShown={selection.selectShown}
          onClear={selection.clear}
          onAdd={() => labels.add(selection.ids)}
          onDone={stopSelecting}
        />
      )}

      {status === 'ready' && recipes.length === 0 && <EmptyLibrary />}

      {recipes.length > 0 && shown.length === 0 && (
        <NoMatches search={query.trim()} onShowAll={showAll} />
      )}

      {shown.length > 0 && (
        <RecipeList recipes={shown} planned={planned} selection={picking} />
      )}
    </div>
  )
}

/**
 * The user's recipes, to search, filter by tag and act on: cards on larger
 * screens, rows on phones. Some can be selected to add labels to at once.
 */
export function RecipeLibrary({ draftId }: Readonly<LibraryProps>) {
  const sessionStatus = useSessionStatus()
  const status = useRecipesStatus()

  if (sessionStatus === 'unauthenticated') redirect('/')
  if (sessionStatus === 'loading' || status === 'idle' || status === 'loading')
    return <LogoLoader />

  return <Library draftId={draftId} />
}
