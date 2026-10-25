'use client'

import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import clsx from 'clsx'
import {
  CalendarPlus,
  Check,
  ChevronRight,
  Copy,
  RefreshCw,
  ShoppingCart,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { AddItems } from './add-items'
import {
  addedTitle,
  byItem,
  canGroup,
  groupedText,
  type Grouping,
  groupsByDish,
  groupsByMeal,
  type ListGroup,
} from './groups'
import { Alert, Button, buttonStyles, LogoLoader } from '@/components/common'
import {
  notePlanScope,
  planOwner,
  PlanScopeLoading,
  PlanScopeSwitch,
  usePlanScope,
} from '@/components/plan-scope'
import { useNow } from '@/hooks/use-now'
import { throughDay, toDateKey } from '@/utils/meal-schedule'
import {
  checkShoppingItem,
  fetchShoppingList,
  makeShoppingList,
  type PlanShoppingList,
  removeShoppingItem,
} from '@/utils/shopping-list-api'
import type { PlanScopeName } from '@/schemas/household-schema'
import type {
  ShoppingList,
  ShoppingListItem,
} from '@/schemas/shopping-list-schema'

type Loaded = {
  /** The plan asked for, and the household changes counted then, as `loadKey` has them. */
  key: string
} & (
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; state: PlanShoppingList }
)

const mealCount = (count: number) =>
  `${count} ${count === 1 ? 'meal' : 'meals'}`

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback

// The first visit makes a list as soon as there's a plan to make it from,
// as it does when the list is only things people added, or a new shop's.
// It's made for the plan the list came from, which is the person's own when
// they asked for the household's and are in none.
async function openList(
  scope: PlanScopeName,
  from: string,
): Promise<PlanShoppingList> {
  const state = await fetchShoppingList(scope, from)
  if (state.planned === 0 || (state.list && state.list.meals > 0)) return state
  return {
    list: await makeShoppingList(state.scope, from),
    planned: state.planned,
    changed: false,
    scope: state.scope,
  }
}

type OnRemove = (item: ShoppingListItem, button: HTMLButtonElement) => void

// One row for each thing to buy, with the recipes that need it underneath,
// or, for what people added themselves, `added`. In a group, the amount and
// note are the group's. What people added themselves can be removed.
function ItemRow({
  item,
  amount = item.amount,
  note,
  added,
  onToggle,
  onRemove,
}: Readonly<{
  item: ShoppingListItem
  amount?: string
  note?: string
  added: string
  onToggle: (item: ShoppingListItem) => void
  onRemove: OnRemove
}>) {
  const recipes = note ?? (item.custom ? added : item.recipes.join(', '))

  return (
    <li className='flex items-center gap-2'>
      <label className='flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3.5 py-1.5'>
        <input
          type='checkbox'
          checked={item.checked}
          onChange={() => onToggle(item)}
          className='size-5.5 shrink-0 cursor-pointer accent-primary'
        />
        {/* Names people add can be long without a space, as a link is */}
        <span className='flex min-w-0 flex-1 flex-col leading-snug wrap-anywhere'>
          <span
            className={clsx(
              'text-[1.0625rem]',
              item.checked && 'text-text-secondary line-through',
            )}
          >
            <span className='font-semibold'>{item.name}</span>
            {amount && (
              <span className='text-text-secondary'>{`, ${amount}`}</span>
            )}
          </span>
          {recipes && (
            <span className='text-[0.8125rem] text-text-tertiary'>
              {recipes}
            </span>
          )}
        </span>
      </label>
      {/* Beside the label, so removing it doesn't check it off */}
      {item.custom && (
        <button
          type='button'
          aria-label={`Remove ${item.name}`}
          onClick={event => onRemove(item, event.currentTarget)}
          className='-mr-1.5 grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-text-secondary transition-colors hover:bg-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
        >
          <X aria-hidden className='size-5' />
        </button>
      )}
    </li>
  )
}

const LIST_STYLES =
  'divide-y divide-border-light rounded-2xl bg-card px-3.5 sm:px-4'

// How the list is grouped, remembered in this browser. Kept here too, for
// browsers that block storage.
const GROUPING_KEY = 'feast-planner:shopping-list-grouping'
const groupingListeners = new Set<VoidFunction>()
let chosenGrouping: Grouping | undefined

function readGrouping(): Grouping {
  try {
    const saved = localStorage.getItem(GROUPING_KEY)
    return saved === 'meal' || saved === 'dish' ? saved : 'item'
  } catch {
    return chosenGrouping ?? 'item'
  }
}

function chooseGrouping(grouping: Grouping) {
  chosenGrouping = grouping
  try {
    localStorage.setItem(GROUPING_KEY, grouping)
  } catch {
    // Kept for this visit only
  }
  for (const listener of groupingListeners) listener()
}

function subscribeGrouping(listener: VoidFunction) {
  groupingListeners.add(listener)
  return () => {
    groupingListeners.delete(listener)
  }
}

const GROUPINGS: { value: Grouping; label: string }[] = [
  { value: 'item', label: 'Item' },
  { value: 'meal', label: 'Meal' },
  { value: 'dish', label: 'Dish' },
]

function GroupingChoice({ grouping }: Readonly<{ grouping: Grouping }>) {
  const name = useId()

  return (
    <fieldset className='flex items-center gap-2.5'>
      <legend className='sr-only'>Group by</legend>
      <span aria-hidden className='text-sm text-text-secondary'>
        Group by
      </span>
      <div className='grid flex-1 grid-cols-3 gap-1 rounded-2xl bg-card p-1 sm:max-w-80'>
        {GROUPINGS.map(({ value, label }) => (
          <label key={value} className='cursor-pointer'>
            <input
              type='radio'
              name={name}
              value={value}
              checked={grouping === value}
              onChange={() => chooseGrouping(value)}
              className='peer sr-only'
            />
            <span className='flex min-h-10 items-center justify-center rounded-xl font-semibold text-text-secondary transition-colors peer-checked:bg-text-primary peer-checked:font-bold peer-checked:text-page peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary hover:text-text-primary peer-checked:hover:text-page'>
              {label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

// One meal or dish, and what it needs. What's checked off stays in place.
function GroupSection({
  group,
  added,
  onToggle,
  onRemove,
}: Readonly<{
  group: ListGroup
  added: string
  onToggle: (item: ShoppingListItem) => void
  onRemove: OnRemove
}>) {
  const headingId = useId()

  return (
    <section aria-labelledby={headingId} className='flex flex-col gap-1.5'>
      <div>
        <h2 id={headingId} className='font-display text-xl leading-snug'>
          {group.title}
        </h2>
        {group.detail && (
          <p className='text-sm text-text-secondary'>{group.detail}</p>
        )}
      </div>
      <ul className={LIST_STYLES}>
        {group.rows.map(row => (
          <ItemRow
            key={row.item.id}
            item={row.item}
            amount={row.amount}
            note={row.note}
            added={added}
            onToggle={onToggle}
            onRemove={onRemove}
          />
        ))}
      </ul>
    </section>
  )
}

// The checkboxes of the rows shown, in the order they're shown
const CHECKBOXES = 'input[type="checkbox"]'

// Where a row is among the rows shown
function rowIndex(page: HTMLElement | null, row: Element | null) {
  const box = row?.querySelector(CHECKBOXES)
  const boxes = [...(page?.querySelectorAll(CHECKBOXES) ?? [])]
  return box ? boxes.indexOf(box) : -1
}

function ShoppingListContent() {
  const now = useNow()
  const today = toDateKey(now)
  const plan = usePlanScope()
  // The plan chosen, loaded again when the person joins or leaves a household
  const loadKey = `${plan.scope} ${plan.householdChanges}`
  const { scope } = plan
  const [loaded, setLoaded] = useState<Loaded>({
    key: loadKey,
    status: 'loading',
  })
  const [making, setMaking] = useState(false)
  const [error, setError] = useState<string>()
  const [copied, setCopied] = useState(false)
  // What's checked off is tucked away, so what's left to buy stays short
  const [showDone, setShowDone] = useState(false)
  const doneId = useId()
  const page = useRef<HTMLDivElement>(null)
  const addField = useRef<HTMLInputElement>(null)
  const doneToggle = useRef<HTMLButtonElement>(null)
  const removedAt = useRef<number>(undefined)
  const grouping = useSyncExternalStore(
    subscribeGrouping,
    readGrouping,
    () => 'item' as const,
  )

  // Loads the list, and again when the tab comes back into view, as when
  // it's been checked off on another device, or another plan is chosen
  useEffect(() => {
    let cancelled = false
    const load = async (quietly: boolean) => {
      try {
        const state = await openList(scope, today)
        if (cancelled) return
        notePlanScope(scope, state.scope)
        setLoaded({ key: loadKey, status: 'ready', state })
      } catch (error_) {
        if (cancelled || quietly) return
        setLoaded({
          key: loadKey,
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
  }, [today, loadKey, scope])

  // After something's removed, focus moves to the next row's checkbox, or
  // the one before, or to what's checked off when it's tucked away, or to
  // adding once nothing's left
  useEffect(() => {
    const index = removedAt.current
    if (index === undefined) return
    removedAt.current = undefined
    const boxes = page.current?.querySelectorAll<HTMLInputElement>(CHECKBOXES)
    const next = boxes?.[Math.min(index, boxes.length - 1)]
    ;(next ?? doneToggle.current ?? addField.current)?.focus()
  })

  // Another plan's list, just chosen, loads under the switch
  const switching = loaded.key !== loadKey && loaded.status !== 'loading'
  if (loaded.status === 'loading' && !switching) return <LogoLoader />

  const shownKey = loaded.key
  const state =
    loaded.status === 'ready' && !switching ? loaded.state : undefined
  const list = state?.list
  // Changes go to the plan whose list shows
  const listScope = state?.scope ?? scope
  // On the household's list, what members added themselves is nobody's
  const addedBy = addedTitle(listScope)
  const toBuy = byItem(list?.items.filter(item => !item.checked) ?? [])
  const done = byItem(list?.items.filter(item => item.checked) ?? [])
  // A list of only what people added has nothing to group by
  const fromRecipes = list?.items.some(item => !item.custom) ?? false
  const groupable = list ? fromRecipes && canGroup(list.items) : false
  // Nothing planned, and nothing added
  const empty = !list || (list.meals === 0 && list.items.length === 0)
  let groups: ListGroup[] | undefined
  if (list && groupable && grouping === 'meal') {
    groups = groupsByMeal(list.items, now, addedBy)
  } else if (list && groupable && grouping === 'dish') {
    groups = groupsByDish(list.items, addedBy)
  }

  const changeItems = (
    change: (items: ShoppingListItem[]) => ShoppingListItem[],
  ) => {
    setLoaded(current =>
      current.status === 'ready' && current.state.list
        ? {
            ...current,
            state: {
              ...current.state,
              list: {
                ...current.state.list,
                items: change(current.state.list.items),
              },
            },
          }
        : current,
    )
  }

  const setChecked = (id: number, checked: boolean) => {
    changeItems(items =>
      items.map(item => (item.id === id ? { ...item, checked } : item)),
    )
  }

  const toggle = async (item: ShoppingListItem) => {
    const checked = !item.checked
    setError(undefined)
    setCopied(false)
    setChecked(item.id, checked)
    try {
      await checkShoppingItem(listScope, item.id, checked, today)
    } catch (error_) {
      setChecked(item.id, item.checked)
      setError(errorMessage(error_, 'That couldn’t be saved. Try again.'))
    }
  }

  // Off the list straight away, and back where it was if that fails
  const remove = async (item: ShoppingListItem, button: HTMLButtonElement) => {
    const at = list?.items.findIndex(other => other.id === item.id) ?? -1
    setError(undefined)
    setCopied(false)
    removedAt.current = rowIndex(page.current, button.closest('li'))
    changeItems(items => items.filter(other => other.id !== item.id))
    try {
      await removeShoppingItem(listScope, item.id)
    } catch (error_) {
      changeItems(items =>
        items.some(other => other.id === item.id)
          ? items
          : items.toSpliced(Math.max(at, 0), 0, item),
      )
      setError(errorMessage(error_, 'That couldn’t be removed. Try again.'))
    }
  }

  // The list an add returns, which it made when there wasn't one, unless
  // another plan's list shows by then
  const added = (addedTo: ShoppingList) => {
    setError(undefined)
    setCopied(false)
    setLoaded(current =>
      current.status === 'ready' && current.key === shownKey
        ? { ...current, state: { ...current.state, list: addedTo } }
        : current,
    )
  }

  const make = async () => {
    setMaking(true)
    setError(undefined)
    setCopied(false)
    try {
      const made = await makeShoppingList(listScope, today)
      setLoaded(current =>
        current.key === shownKey
          ? {
              key: shownKey,
              status: 'ready',
              state: {
                list: made,
                planned: made.meals,
                changed: false,
                scope: listScope,
              },
            }
          : current,
      )
    } catch (error_) {
      setError(
        errorMessage(error_, 'Your shopping list couldn’t be made. Try again.'),
      )
    }
    setMaking(false)
  }

  // Copied the way it's shown, grouped or A to Z
  const copy = async () => {
    const text = groups
      ? groupedText(groups)
      : toBuy
          .map(item =>
            item.amount ? `${item.name}, ${item.amount}` : item.name,
          )
          .join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      setError('Your browser didn’t let Feast Planner copy the list.')
    }
  }

  return (
    <div ref={page} className='flex w-full max-w-2xl flex-col gap-6 pt-8'>
      <header className='flex flex-col gap-2'>
        {/* Copy list stays beside the title, even on a phone */}
        <div className='flex items-start justify-between gap-3'>
          <h1 className='font-display text-3xl'>Shopping list</h1>
          {toBuy.length > 0 && (
            <Button
              variant='secondary'
              icon={copied ? Check : Copy}
              onClick={copy}
              className='shrink-0'
            >
              {copied ? 'Copied' : 'Copy list'}
            </Button>
          )}
        </div>
        {/* A household's name can be long without a space */}
        {plan.household && (
          <p className='text-text-secondary wrap-anywhere'>
            {planOwner(plan.scope, plan.household)}
          </p>
        )}
        {list && list.meals > 0 && (
          <p className='text-text-secondary'>
            {/* Under whose list it is, it needn't say "For" again */}
            {`${plan.household ? '' : 'For '}${mealCount(list.meals)} ${throughDay(list.lastDay, now)}`}
          </p>
        )}
        {list && list.items.length > 0 && (
          <div className='flex items-center gap-3'>
            <div
              aria-hidden
              className='h-1.5 flex-1 overflow-hidden rounded-full bg-tertiary'
            >
              <div
                className='h-full rounded-full bg-primary transition-[width]'
                style={{ width: `${(done.length / list.items.length) * 100}%` }}
              />
            </div>
            <p
              aria-live='polite'
              className='text-sm font-semibold whitespace-nowrap'
            >
              {`${done.length} of ${list.items.length} checked off`}
            </p>
          </div>
        )}
      </header>

      {plan.household && (
        <PlanScopeSwitch
          scope={plan.scope}
          household={plan.household}
          onChange={plan.setScope}
        />
      )}
      {switching && <PlanScopeLoading scope={plan.scope} />}

      {loaded.status === 'error' && !switching && (
        <Alert tone='error'>{loaded.message}</Alert>
      )}

      {state && (
        <AddItems
          scope={listScope}
          today={today}
          list={list}
          onAdded={added}
          fieldRef={addField}
        />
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
          {`${listScope === 'household' ? 'The household’s' : 'Your'} meal plan has changed since this list was made. Updating it keeps the checks, except on things the new meals need.`}
        </Alert>
      )}
      {error && <Alert tone='error'>{error}</Alert>}

      {state && empty && (
        <div className='flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border-dark px-6 py-16 text-center'>
          <ShoppingCart className='size-12 text-text-tertiary' />
          <div>
            <h2 className='text-xl font-semibold'>Nothing to shop for yet</h2>
            <p className='mt-1 max-w-sm text-text-secondary'>
              Plan some meals, and your shopping list fills in from their
              recipes. You can add other things above.
            </p>
          </div>
          <Link href='/plan' className={buttonStyles({ size: 'lg' })}>
            <CalendarPlus aria-hidden className='size-5' />
            Plan meals
          </Link>
        </div>
      )}

      {list && list.meals > 0 && !fromRecipes && (
        <p className='text-text-secondary'>
          The recipes on your plan don’t list any ingredients yet.
        </p>
      )}

      {fromRecipes && <GroupingChoice grouping={grouping} />}

      {list && fromRecipes && grouping !== 'item' && !groupable && (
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
          This list was made before it could be grouped. Update it to group it
          by meal or dish.
        </Alert>
      )}

      {groups && (
        <>
          {toBuy.length === 0 && (
            <Alert tone='success'>You’ve got everything on the list.</Alert>
          )}
          {groups.map(group => (
            <GroupSection
              key={group.key}
              group={group}
              added={addedBy}
              onToggle={toggle}
              onRemove={remove}
            />
          ))}
        </>
      )}

      {list && list.items.length > 0 && !groups && (
        <>
          {toBuy.length > 0 ? (
            <ul aria-label='To buy' className={LIST_STYLES}>
              {toBuy.map(item => (
                <ItemRow
                  key={item.id}
                  item={item}
                  added={addedBy}
                  onToggle={toggle}
                  onRemove={remove}
                />
              ))}
            </ul>
          ) : (
            <Alert tone='success'>You’ve got everything on the list.</Alert>
          )}
          {done.length > 0 && (
            <section aria-labelledby={doneId} className='flex flex-col gap-2'>
              <h2 id={doneId}>
                <button
                  ref={doneToggle}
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
                    <ItemRow
                      key={item.id}
                      item={item}
                      added={addedBy}
                      onToggle={toggle}
                      onRemove={remove}
                    />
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
