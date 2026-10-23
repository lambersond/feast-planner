'use client'

import { useRef, useState } from 'react'
import clsx from 'clsx'
import { BookOpen, Plus, Search } from 'lucide-react'
import { redirect, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { RecipeCard } from '../recipe-card'
import { RecipeRow } from '../recipe-row'
import { DraftList } from './draft-list'
import { Alert, Button, LogoLoader } from '@/components/common'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useModals } from '@/hooks/use-modals'
import { useRecipeStatus } from '@/hooks/use-recipe-status'
import { useRecipes, useRecipesStatus } from '@/hooks/use-recipes'
import { tagCounts } from '@/utils/pick-meals'
import type { RecipeSummary } from '@/schemas/recipe-schema'

// The most used tags get buttons. Search still finds every tag.
const TAGS_SHOWN = 9

// Rows from the sm breakpoint down, where cards would be too big
const CARDS = '(min-width: 40rem)'

function matches(recipe: RecipeSummary, query: string) {
  return (
    recipe.title.toLowerCase().includes(query) ||
    recipe.tags.some(tag => tag.includes(query))
  )
}

const recipesPhrase = (count: number) =>
  `${count} ${count === 1 ? 'recipe' : 'recipes'}`

type TagButtonProps = {
  label: string
  count: number
  pressed: boolean
  onClick: VoidFunction
}

function TagButton({ label, count, pressed, onClick }: TagButtonProps) {
  return (
    <button
      type='button'
      aria-pressed={pressed}
      onClick={onClick}
      className={clsx(
        'inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        pressed
          ? 'border-text-primary bg-text-primary text-page'
          : 'border-border-dark text-text-primary hover:bg-hover',
      )}
    >
      {label} <span className='text-sm tabular-nums opacity-75'>{count}</span>
    </button>
  )
}

type LibraryProps = {
  /** A draft to open straight away, as from the extension's link. */
  draftId?: number
}

function Library({ draftId }: Readonly<LibraryProps>) {
  const router = useRouter()
  const recipes = useRecipes()
  const status = useRecipesStatus()
  const planned = useRecipeStatus()
  const cards = useMediaQuery(CARDS)
  const { openModal } = useModals()
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string>()
  const search = useRef<HTMLInputElement>(null)

  const counts = tagCounts(recipes)
  const searched = query.trim().toLowerCase()
  const shown = recipes.filter(
    recipe =>
      (!tag || recipe.tags.includes(tag)) &&
      (!searched || matches(recipe, searched)),
  )
  const filtered = Boolean(tag || searched)

  // Back to every recipe, with the search box ready for another go
  const showAll = () => {
    setQuery('')
    setTag(undefined)
    search.current?.focus()
  }

  return (
    <div className='flex w-full flex-col gap-5 pt-8'>
      <header className='flex flex-wrap items-end justify-between gap-4'>
        <div>
          <h1 className='font-display text-3xl'>My recipes</h1>
          {recipes.length > 0 && (
            <p aria-live='polite' className='mt-1 text-text-secondary'>
              {filtered
                ? `${shown.length} of ${recipesPhrase(recipes.length)}${tag ? `, tagged ${tag}` : ''}`
                : recipesPhrase(recipes.length)}
            </p>
          )}
        </div>
        {recipes.length > 0 && (
          <div className='relative w-full sm:w-80'>
            <Search
              aria-hidden
              className='pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-text-secondary'
            />
            <input
              ref={search}
              type='search'
              aria-label='Search recipes'
              placeholder='Search by name or tag'
              value={query}
              onChange={event => setQuery(event.target.value)}
              onKeyDown={event => {
                // Escape clears the search, so it's quick to start over
                if (event.key === 'Escape' && query) {
                  event.preventDefault()
                  setQuery('')
                }
              }}
              className='block h-12 w-full rounded-xl border border-border-dark bg-card pr-3.5 pl-11 text-text-primary outline-none placeholder:text-text-secondary focus:border-primary'
            />
          </div>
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

      {counts.length > 0 && (
        // Scrolls sideways on phones, edge to edge, rather than wrapping
        <div
          role='group'
          aria-label='Filter by tag'
          className='-mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0'
        >
          <TagButton
            label='All'
            count={recipes.length}
            pressed={!tag}
            onClick={() => setTag(undefined)}
          />
          {counts.slice(0, TAGS_SHOWN).map(({ tag: name, count }) => (
            <TagButton
              key={name}
              label={name}
              count={count}
              pressed={tag === name}
              onClick={() => setTag(tag === name ? undefined : name)}
            />
          ))}
        </div>
      )}

      {status === 'ready' && recipes.length === 0 && (
        <div className='flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border-dark px-6 py-16 text-center'>
          <BookOpen className='size-12 text-text-tertiary' />
          <div>
            <h2 className='text-xl font-semibold'>No recipes yet</h2>
            <p className='mt-1 max-w-sm text-text-secondary'>
              Paste a link from any recipe site or Pinterest and Feast Planner
              saves the ingredients and steps for you.
            </p>
          </div>
          <Button
            size='lg'
            icon={Plus}
            onClick={() => openModal('RecipeModal', {})}
          >
            Add your first recipe
          </Button>
        </div>
      )}

      {recipes.length > 0 && shown.length === 0 && (
        <div className='flex flex-col items-center gap-4 rounded-3xl border border-dashed border-border-dark px-6 py-16 text-center'>
          <p className='font-display text-xl'>
            {searched
              ? `No recipes match “${query.trim()}”`
              : 'No recipes with that tag'}
          </p>
          <Button variant='secondary' onClick={showAll}>
            Show all recipes
          </Button>
        </div>
      )}

      {shown.length > 0 &&
        (cards ? (
          <ul className='grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-5'>
            {shown.map((recipe, index) => (
              <li key={recipe.id} className='flex'>
                <RecipeCard
                  recipe={recipe}
                  status={planned.get(recipe.id)}
                  eager={index < 4}
                />
              </li>
            ))}
          </ul>
        ) : (
          <ul className='divide-y divide-border-light'>
            {shown.map((recipe, index) => (
              <li key={recipe.id}>
                <RecipeRow
                  recipe={recipe}
                  status={planned.get(recipe.id)}
                  eager={index < 6}
                />
              </li>
            ))}
          </ul>
        ))}
    </div>
  )
}

/**
 * The user's recipes, to search, filter by tag and act on: cards on larger
 * screens, rows on phones.
 */
export function RecipeLibrary({ draftId }: Readonly<LibraryProps>) {
  const session = useSession()
  const status = useRecipesStatus()

  if (session.status === 'unauthenticated') redirect('/')
  if (session.status === 'loading' || status === 'idle' || status === 'loading')
    return <LogoLoader />

  return <Library draftId={draftId} />
}
