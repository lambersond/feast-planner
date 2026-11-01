import type { PlanScopeChoice } from '@/hooks/plan-scope'
import type { PlanScopeName } from '@/schemas/household-schema'
import type {
  ShoppingList,
  ShoppingListItem,
  ShoppingListState,
} from '@/schemas/types'
import type { ReactNode, RefObject } from 'react'

/** How the list is laid out: each item once, A to Z, or by meal or dish. */
export type Grouping = 'item' | 'meal' | 'dish'

/** One thing a meal or dish needs, and how much of it. */
export type GroupRow = {
  item: ShoppingListItem
  amount: string
  /** Which dishes need it, when it's for some of the meal's dishes. */
  note: string
}

export type ListGroup = {
  key: string
  title: string
  /** Such as the meal's dishes, or how many meals a dish is planned for. */
  detail: string
  rows: GroupRow[]
}

/** A list, with the plan it's for. */
export type PlanShoppingList = ShoppingListState & { scope: PlanScopeName }

/** The list shown, as it loads. */
export type LoadedList = {
  /** The plan asked for, and the household changes counted then, as `loadKey` has them. */
  key: string
} & (
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; state: PlanShoppingList }
)

/** A change to the list's items, made to them as they are by then. */
export type ItemsChange = (items: ShoppingListItem[]) => ShoppingListItem[]

/** What the list shows, worked out from it and how it's grouped. */
export type ListView = {
  /** What's left to buy, A to Z. */
  toBuy: ShoppingListItem[]
  /** What's been checked off, A to Z. */
  done: ShoppingListItem[]
  /** Whether any of it is from recipes, so there's something to group by. */
  fromRecipes: boolean
  /** Nothing planned, and nothing added. */
  empty: boolean
  /** Meals are planned, but their recipes don't list any ingredients. */
  noIngredients: boolean
  /** Grouping by meal or dish was chosen for a list made before it could be. */
  madeBeforeGrouping: boolean
  /** The meals or dishes shown, when it's grouped by them. */
  groups?: ListGroup[]
  /** Shown A to Z, with what's checked off tucked away under it. */
  aToZ: boolean
  /** Everything on the list is checked off. */
  gotEverything: boolean
}

/**
 * What's been heard since dictation started: each part said before a pause,
 * and what's being said now, which can still change.
 */
export type Heard = { final: string[]; interim: string }

/** Checks an item off, or back on, saving it. */
export type OnToggle = (item: ShoppingListItem) => Promise<void>

/** Takes something people added off the list, from the button that did. */
export type OnRemove = (
  item: ShoppingListItem,
  button: HTMLButtonElement,
) => Promise<void>

/** What every row of the list is given, wherever it shows. */
export type RowActions = {
  /** What's said of things people added themselves, rather than planned. */
  added: string
  onToggle: OnToggle
  onRemove: OnRemove
}

export type ItemRowProps = RowActions & {
  item: ShoppingListItem
  /** The group's amount, in a group. */
  amount?: string
  /** The group's note, in a group. */
  note?: string
}

export type ItemListProps = RowActions & {
  items: ShoppingListItem[]
  /** What the list is called, where there's no heading to name it. */
  label?: string
}

export type GroupSectionProps = RowActions & { group: ListGroup }

export type CheckedOffProps = RowActions & {
  items: ShoppingListItem[]
  /** Whether what's checked off shows, or is tucked away. */
  open: boolean
  onToggleOpen: VoidFunction
  toggleRef: RefObject<HTMLButtonElement | null>
}

export type GroupingChoiceProps = {
  grouping: Grouping
  onChange: (grouping: Grouping) => void
}

export type ListHeaderProps = {
  plan: Pick<PlanScopeChoice, 'scope' | 'household'>
  list?: ShoppingList
  now: Date
  view: Pick<ListView, 'toBuy' | 'done'>
  copied: boolean
  onCopy: VoidFunction
}

export type ListProgressProps = {
  /** How many are checked off. */
  done: number
  /** How many are on the list. */
  total: number
}

export type UpdateListAlertProps = {
  making: boolean
  onUpdate: VoidFunction
  /** Why the list could do with being made again. */
  children: ReactNode
}

export type AddItemsProps = {
  /** The plan whose list it adds to. */
  scope: PlanScopeName
  today: string
  /** The list as shown, to say what an add changed. */
  list?: ShoppingList
  onAdded: (list: ShoppingList) => void
  fieldRef: RefObject<HTMLInputElement | null>
}

export type ToAddProps = {
  /** The things the next add takes. */
  names: string[]
  /** How many are written past what one add takes. */
  left: number
  saving: boolean
  onDrop: (index: number) => void
  listRef: RefObject<HTMLUListElement | null>
}
