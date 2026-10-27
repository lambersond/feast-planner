'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
  type LoadedHousehold,
  loadHouseholdState,
  useHouseholdState,
  useLoadedHouseholdState,
} from '@/components/household/household-state'
import {
  type Household,
  type PlanScopeName,
  planScopeSchema,
} from '@/schemas/household-schema'

// The plan this device shows, remembered in this browser: the household's
// unless the person picks their own. Kept here too, for browsers that block
// storage.
const SCOPE_KEY = 'feast-planner:plan-scope'
let chosenScope: PlanScopeName | undefined

// What the plans loaded here say of the person's household, and what the
// household state says of it: the household by its id, 'member' when a
// plan said they're in one without saying which, 'none', or nothing yet
type KnownHousehold = number | 'member' | 'none' | undefined
let known: KnownHousehold
// The household's plan was asked for and the person's own came back, as
// after they've left it on another device
let left = false
// Counts the times the person joined or left a household while the app was
// open, so plans loaded before load again
let householdChanges = 0
const listeners = new Set<VoidFunction>()

function notify() {
  for (const listener of listeners) listener()
}

function subscribe(listener: VoidFunction) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function readChosenScope(): PlanScopeName {
  try {
    return localStorage.getItem(SCOPE_KEY) === 'me' ? 'me' : 'household'
  } catch {
    return chosenScope ?? 'household'
  }
}

/** Shows the household's plan or the person's own on this device from now on. */
export function choosePlanScope(scope: PlanScopeName) {
  chosenScope = scope
  try {
    localStorage.setItem(SCOPE_KEY, scope)
  } catch {
    // Kept for this visit only
  }
  notify()
}

function setLeft(next: boolean) {
  if (left === next) return
  left = next
  notify()
}

/**
 * Notes the plan a response was for, given the one asked for. The person's
 * own, when the household's was asked for, means they're in none: the
 * switch hides. A response that has them in a household when they were
 * known to be in none, or in none when they were known to be in one, means
 * they joined or left it elsewhere, which counts as a household change, so
 * plans and recipes loaded before load again, whether this or the household
 * state says so first. The household state is loaded again then too.
 */
export function notePlanScope(asked: PlanScopeName, used: PlanScopeName) {
  if (used === 'household') {
    const joined = known === 'none'
    if (known === undefined || joined) known = 'member'
    if (!joined) {
      setLeft(false)
      return
    }
    householdChanges += 1
    left = false
    notify()
    loadHouseholdState()
    return
  }
  if (asked !== 'household') return
  const thoughtIn = known !== undefined && known !== 'none'
  known = 'none'
  if (!thoughtIn) {
    setLeft(true)
    return
  }
  householdChanges += 1
  left = true
  notify()
  loadHouseholdState()
}

// Whether the household state says something the plans loaded don't know:
// a household joined or left since. Learning the id of the one a plan said
// they're in isn't news.
function isNews(before: KnownHousehold, now: number | 'none') {
  if (before === undefined || before === now) return false
  return before !== 'member' || now === 'none'
}

/** Notes the household the household state has the person in, or 'none'. */
function noteHousehold(now: number | 'none') {
  const news = isNews(known, now)
  known = now
  if (!news) return
  householdChanges += 1
  left = false
  notify()
}

/** Forgets what plans said of the person's household, as when they sign out. */
export function forgetPlanScope() {
  known = undefined
  setLeft(false)
}

const HOUSEHOLD = () => 'household' as const

// The household the household state has the person in, or 'none', once
// it's loaded
const householdIn = (loaded: LoadedHousehold) =>
  loaded.status === 'ready' ? (loaded.state.household?.id ?? 'none') : undefined

/**
 * The plan to load: the one chosen on this device, and a count that changes
 * when the person joins or leaves a household, so it loads again. It follows
 * the household state as the bell and the household page load it, so a
 * household joined or left there counts at once, but doesn't load it, so it
 * suits loading while signed out too.
 */
export function usePlanToLoad() {
  const scope = useSyncExternalStore(subscribe, readChosenScope, HOUSEHOLD)
  const changes = useSyncExternalStore(
    subscribe,
    () => householdChanges,
    () => 0,
  )
  const seen = householdIn(useLoadedHouseholdState())

  useEffect(() => {
    if (seen !== undefined) noteHousehold(seen)
  }, [seen])

  return { scope, householdChanges: changes }
}

export type PlanScopeChoice = ReturnType<typeof usePlanToLoad> & {
  setScope: (scope: PlanScopeName) => void
  /** Whether to show the switch: in a household that plans still say they're in. */
  showSwitch: boolean
  /** The household, while the switch shows. */
  household?: Household
}

// The address's word for the plan to show, as a notice about the
// household's plan links to it with
const PLAN_PARAM = 'plan'

/**
 * Chooses the plan a link's address asks for on this device, with
 * `plan=household` or `plan=me`, as it's followed, so the page it opens
 * loads that plan from the start, rather than the one the device showed
 * before it. The page still drops it from the address.
 */
export function choosePlanFor(href: string) {
  const { searchParams } = new URL(href, globalThis.location.href)
  const scope = planScopeSchema.safeParse(searchParams.get(PLAN_PARAM))
  if (scope.success) choosePlanScope(scope.data)
}

/**
 * Chooses the plan the address asks for on this device, with `plan=household`
 * or `plan=me`, so a notice about the household's plan opens it whichever
 * plan the device shows. The address then drops it, keeping the rest, so
 * going back or refreshing doesn't choose it again; any other value is
 * dropped without choosing.
 */
function usePlanFromAddress() {
  const params = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()
  const asked = params.get(PLAN_PARAM)

  useEffect(() => {
    if (asked === null) return
    const scope = planScopeSchema.safeParse(asked)
    if (scope.success) choosePlanScope(scope.data)

    const rest = new URLSearchParams(params.toString())
    rest.delete(PLAN_PARAM)
    const query = rest.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }, [asked, params, pathname, router])
}

/**
 * The plan chosen on this device, how to choose another, and whether to show
 * the switch between them, from the person's household state. For pages
 * shown signed in, as it loads the household state. The address can choose
 * the plan too, with `plan=household` or `plan=me`.
 */
export function usePlanScope(): PlanScopeChoice {
  usePlanFromAddress()
  const loaded = useHouseholdState()
  const plan = usePlanToLoad()
  const hasLeft = useSyncExternalStore(
    subscribe,
    () => left,
    () => false,
  )
  const household =
    loaded.status === 'ready' ? loaded.state.household : undefined

  const showSwitch = household !== undefined && !hasLeft
  return {
    ...plan,
    setScope: choosePlanScope,
    showSwitch,
    household: showSwitch ? household : undefined,
  }
}

/**
 * Whose plan a page shows, for the line under its heading while the switch
 * shows: "For The Testers", or "Just for you".
 */
export function planOwner(
  scope: PlanScopeName,
  household: Pick<Household, 'displayName'>,
) {
  return scope === 'household' ? `For ${household.displayName}` : 'Just for you'
}
