'use client'

import { useEffect, useId, useState } from 'react'
import clsx from 'clsx'
import {
  CalendarPlus,
  Check,
  ChevronRight,
  Copy,
  RefreshCw,
  ShoppingCart,
} from 'lucide-react'
import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { Alert, Button, LogoLoader } from '@/components/common'
import { useModals } from '@/hooks/use-modals'
import { useNow } from '@/hooks/use-now'
import { throughDay, toDateKey } from '@/utils/meal-schedule'
import {
  checkShoppingItem,
  fetchShoppingList,
  makeShoppingList,
} from '@/utils/shopping-list-api'
import type {
  ShoppingListItem,
  ShoppingListState,
} from '@/schemas/shopping-list-schema'

type Loaded =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; state: ShoppingListState }

const mealCount = (count: number) =>
  `${count} ${count === 1 ? 'meal' : 'meals'}`

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback

// The first visit makes a list as soon as there's a plan to make it from
async function openList(from: string): Promise<ShoppingListState> {
  const state = await fetchShoppingList(from)
  if (state.list || state.planned === 0) return state
  return {
    list: await makeShoppingList(from),
    planned: state.planned,
    changed: false,
  }
}

// One line for each thing to buy, with the recipes that need it to the side
function ItemRow({
  item,
  onToggle,
}: Readonly<{
  item: ShoppingListItem
  onToggle: (item: ShoppingListItem) => void
}>) {
  const recipes = item.recipes.join(', ')

  return (
    <li>
      <label className='flex cursor-pointer items-center gap-3 px-3 py-2 transition-colors hover:bg-hover/40'>
        <input
          type='checkbox'
          checked={item.checked}
          onChange={() => onToggle(item)}
          className='size-4.5 shrink-0 cursor-pointer accent-primary'
        />
        <span
          className={clsx(
            'min-w-0 flex-1',
            item.checked && 'text-text-secondary line-through',
          )}
        >
          <span className='font-medium'>{item.name}</span>
          {item.amount && (
            <span className='text-text-secondary'>{` · ${item.amount}`}</span>
          )}
        </span>
        {recipes && (
          <span
            title={recipes}
            className='max-w-[40%] shrink-0 truncate text-xs text-text-tertiary'
          >
            {recipes}
          </span>
        )}
      </label>
    </li>
  )
}

const LIST_STYLES =
  'divide-y divide-border-light overflow-hidden rounded-xl border border-border-light bg-card'

function ShoppingListContent() {
  const now = useNow()
  const today = toDateKey(now)
  const { openModal } = useModals()
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' })
  const [making, setMaking] = useState(false)
  const [error, setError] = useState<string>()
  const [copied, setCopied] = useState(false)
  // What's checked off is tucked away, so what's left to buy stays short
  const [showDone, setShowDone] = useState(false)
  const doneId = useId()

  // Loads the list, and again when the tab comes back into view, as when
  // it's been checked off on another device
  useEffect(() => {
    let cancelled = false
    const load = async (quietly: boolean) => {
      try {
        const state = await openList(today)
        if (!cancelled) setLoaded({ status: 'ready', state })
      } catch (error_) {
        if (cancelled || quietly) return
        setLoaded({
          status: 'error',
          message: errorMessage(
            error_,
            'Your shopping list couldn’t be loaded. Refresh the page to try again.',
          ),
        })
      }
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') load(true)
    }

    load(false)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [today])

  if (loaded.status === 'loading') return <LogoLoader />

  const state = loaded.status === 'ready' ? loaded.state : undefined
  const list = state?.list
  const toBuy = list?.items.filter(item => !item.checked) ?? []
  const done = list?.items.filter(item => item.checked) ?? []

  const setChecked = (id: number, checked: boolean) => {
    setLoaded(current =>
      current.status === 'ready' && current.state.list
        ? {
            ...current,
            state: {
              ...current.state,
              list: {
                ...current.state.list,
                items: current.state.list.items.map(item =>
                  item.id === id ? { ...item, checked } : item,
                ),
              },
            },
          }
        : current,
    )
  }

  const toggle = async (item: ShoppingListItem) => {
    const checked = !item.checked
    setError(undefined)
    setCopied(false)
    setChecked(item.id, checked)
    try {
      await checkShoppingItem(item.id, checked)
    } catch (error_) {
      setChecked(item.id, item.checked)
      setError(errorMessage(error_, 'That couldn’t be saved. Try again.'))
    }
  }

  const make = async () => {
    setMaking(true)
    setError(undefined)
    setCopied(false)
    try {
      const made = await makeShoppingList(today)
      setLoaded({
        status: 'ready',
        state: { list: made, planned: made.meals, changed: false },
      })
    } catch (error_) {
      setError(
        errorMessage(error_, 'Your shopping list couldn’t be made. Try again.'),
      )
    }
    setMaking(false)
  }

  const copy = async () => {
    const lines = toBuy.map(item =>
      item.amount ? `${item.name}, ${item.amount}` : item.name,
    )
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopied(true)
    } catch {
      setError('Your browser didn’t let Feast Picker copy the list.')
    }
  }

  return (
    <div className='flex w-full max-w-2xl flex-col gap-6 pt-8'>
      <header className='flex flex-wrap items-end justify-between gap-4'>
        <div>
          <h1 className='text-3xl font-bold tracking-tight'>Shopping list</h1>
          {list && (
            <p className='mt-1 text-sm text-text-secondary'>
              {`For ${mealCount(list.meals)} ${throughDay(list.lastDay, now)}`}
              {list.items.length > 0 && (
                <>
                  {' · '}
                  <span aria-live='polite'>
                    {`${done.length} of ${list.items.length} checked off`}
                  </span>
                </>
              )}
            </p>
          )}
        </div>
        {toBuy.length > 0 && (
          <Button
            variant='secondary'
            icon={copied ? Check : Copy}
            onClick={copy}
          >
            {copied ? 'Copied' : 'Copy list'}
          </Button>
        )}
      </header>

      {loaded.status === 'error' && (
        <Alert tone='error'>{loaded.message}</Alert>
      )}

      {state?.changed && (
        <Alert
          tone='info'
          action={
            <Button
              variant='secondary'
              size='sm'
              icon={RefreshCw}
              loading={making}
              onClick={make}
            >
              Update list
            </Button>
          }
        >
          Your meal plan has changed since this list was made. Updating it keeps
          your checks, except on things the new meals need.
        </Alert>
      )}
      {error && <Alert tone='error'>{error}</Alert>}

      {state && !list && (
        <div className='flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border-dark px-6 py-16 text-center'>
          <ShoppingCart className='size-12 text-text-tertiary' />
          <div>
            <h2 className='text-xl font-semibold'>Nothing to shop for yet</h2>
            <p className='mt-1 max-w-sm text-text-secondary'>
              Plan some meals, and your shopping list fills in from their
              recipes.
            </p>
          </div>
          <Button
            size='lg'
            icon={CalendarPlus}
            onClick={() => openModal('GenerateMealsModal', {})}
          >
            Plan meals
          </Button>
        </div>
      )}

      {list && list.items.length === 0 && (
        <p className='text-text-secondary'>
          The recipes on your plan don’t list any ingredients yet.
        </p>
      )}

      {list && list.items.length > 0 && (
        <>
          {toBuy.length > 0 ? (
            <ul aria-label='To buy' className={LIST_STYLES}>
              {toBuy.map(item => (
                <ItemRow key={item.id} item={item} onToggle={toggle} />
              ))}
            </ul>
          ) : (
            <Alert tone='success'>You’ve got everything on the list.</Alert>
          )}
          {done.length > 0 && (
            <section aria-labelledby={doneId} className='flex flex-col gap-2'>
              <h2 id={doneId}>
                <button
                  type='button'
                  aria-expanded={showDone}
                  onClick={() => setShowDone(open => !open)}
                  className='inline-flex items-center gap-1 rounded-md text-sm font-semibold text-text-secondary hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
                >
                  <ChevronRight
                    aria-hidden
                    className={clsx(
                      'size-4 transition-transform',
                      showDone && 'rotate-90',
                    )}
                  />
                  {`Checked off (${done.length})`}
                </button>
              </h2>
              {showDone && (
                <ul className={LIST_STYLES}>
                  {done.map(item => (
                    <ItemRow key={item.id} item={item} onToggle={toggle} />
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}
    </div>
  )
}

/**
 * What to buy for the meals planned from today on, made from their recipes,
 * with what's been checked off saved for every device.
 */
export function ShoppingListPage() {
  const { status } = useSession()

  if (status === 'loading') return <LogoLoader />
  if (status === 'unauthenticated') redirect('/')
  return <ShoppingListContent />
}
