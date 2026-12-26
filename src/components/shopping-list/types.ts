import type { TickRow } from '@/components/common'
import type { PlanScopeName } from '@/schemas/household-schema'
import type {
  PantryItem,
  PantryState,
  PantryUse,
  ShoppingList,
  ShoppingListItem,
  ShoppingListState,
} from '@/schemas/types'
import type { Dispatch, ReactNode, RefObject, SetStateAction } from 'react'

/** How the list is laid out: each item once, A to Z, or by meal or dish. */
export type Grouping = 'item' | 'meal' | 'dish'

/** What shows of a line whose change, made offline, is waiting to sync. */
export type SyncMarks = {
  /** A change to it is waiting on the device to be sent. */
  waiting?: boolean
  /** It was added offline, so it isn't on the list on the server yet. */
  adding?: boolean
}

/** A line of a list, as it shows with the changes waiting to sync. */
export type MarkedItem = ShoppingListItem & SyncMarks

/** A thing to buy, with the plan whose list it's on. */
export type ListItem = MarkedItem & {
  scope: PlanScopeName
  /** Whether it's on the person's own list, shown beside the household's. */
  own: boolean
}

/** One thing a meal or dish needs, and how much of it. */
export type GroupRow = {
  item: ListItem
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

/**
 * A list as an add or making it saved it, with the plan it's on: the
 * person's own when the household's was asked for and they're in none.
 */
export type SavedList = { list: ShoppingList; scope: PlanScopeName }

/**
 * The lists shown as one, by plan: the household's, when the person's in
 * one, and their own.
 */
export type ShownLists = Partial<Record<PlanScopeName, ShoppingListState>> & {
  /** The one that couldn't be loaded, while the other could. */
  failed?: PlanScopeName
  /** The pantry the person uses, which the lists leave things off for. */
  pantry?: PantryState
  /** The pantry couldn't be loaded, so nothing's left off. */
  pantryFailed?: true
}

/** The lists shown, as they load. */
export type LoadedLists = {
  /** The household changes counted when they were asked for, as `loadKey` has them. */
  key: string
} & (
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; lists: ShownLists }
)

/** One plan's list, as a part of what shows. */
export type ListPart = {
  scope: PlanScopeName
  /** Whether it's the person's own list, shown beside the household's. */
  own: boolean
  state: ShoppingListState
}

/** What the header says of the lists shown. */
export type ListHeading = {
  /** Whose they are, in a household, such as "For The Testers and you". */
  owner?: string
  /** The meals they're for together, such as "6 meals through Saturday". */
  meals?: string
}

/** A change to the list's items, made to them as they are by then. */
export type ItemsChange = (items: ShoppingListItem[]) => ShoppingListItem[]

/**
 * Something the pantry has that the lists need from recipes, so it's left
 * off what's to buy: once, however many of the lists need it.
 */
export type AtHomeRow = {
  /** The key the lists and the pantry both give it. */
  key: string
  /** As the household's list names it, or the person's own without it. */
  name: string
  /** The lines of the lists it is, the household's first. */
  lines: ListItem[]
  /** The pantry's things it matched, which Buy it takes out. */
  pantryIds: number[]
  /**
   * The meals that used it since anyone last said the pantry had it, the
   * latest first, so someone can say whether it still does. Only when
   * there are some.
   */
  usedIn?: PantryUse[]
  /**
   * The earliest day the pantry's things it matched expire, when one has
   * an expiry date.
   */
  expiresOn?: string
}

/** What the list shows, worked out from it and how it's grouped. */
export type ListView = {
  /** What's left to buy, A to Z, but for what's at home. */
  toBuy: ListItem[]
  /** What's been checked off, A to Z. */
  done: ListItem[]
  /** What's left off as the pantry has it, A to Z. */
  atHome: AtHomeRow[]
  /** How many things are on the lists, checked off or not, but at home. */
  total: number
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
  /**
   * Everything on the list is checked off or at home, and something's
   * checked off.
   */
  gotEverything: boolean
  /** Nothing's checked off, and everything on the list is at home. */
  allAtHome: boolean
}

/**
 * What's been heard since dictation started: each part said before a pause,
 * and what's being said now, which can still change.
 */
export type Heard = { final: string[]; interim: string }

/** Checks an item off its list, or back on, saving it. */
export type OnToggle = (item: ListItem) => Promise<void>

/** Takes something people added off its list, from the button that did. */
export type OnRemove = (
  item: ListItem,
  button: HTMLButtonElement,
) => Promise<void>

/** What every row of the list is given, wherever it shows. */
export type RowActions = {
  onToggle: OnToggle
  onRemove: OnRemove
}

export type WaitingTagProps = {
  /** For what it can't do yet to say why. */
  id: string
}

export type ItemRowProps = RowActions & {
  item: ListItem
  /** The group's amount, in a group. */
  amount?: string
  /** The group's note, in a group. */
  note?: string
}

export type ItemListProps = RowActions & {
  items: ListItem[]
  /** What the list is called, where there's no heading to name it. */
  label?: string
}

export type GroupSectionProps = RowActions & { group: ListGroup }

export type CheckedOffProps = RowActions & {
  items: ListItem[]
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
  heading: ListHeading
  view: Pick<ListView, 'toBuy' | 'done' | 'total' | 'atHome'>
  copied: boolean
  onCopy: VoidFunction
}

/** Moves what's at home to what's to buy, from the button that did. */
export type OnBuyIt = (row: AtHomeRow, button: HTMLButtonElement) => void

/** Says what's at home is still there, so meals no longer flag it. */
export type OnStillHave = (row: AtHomeRow) => Promise<void>

/** What Buy it and Still have are given of the page. */
/** Sends a change, counting it as it starts and once it's settled. */
export type CountChange = <T>(change: Promise<T>) => Promise<T>

export type BuyItOptions = {
  /** The pantry shown, whose things Buy it takes out. */
  pantry?: PantryState
  /** The browser's day, which Still have says the pantry had it on. */
  today: string
  setLoaded: Dispatch<SetStateAction<LoadedLists>>
  /** Has the lists and the pantry load again once changes settle. */
  catchUp: VoidFunction
  /** Sends a change to the pantry, so lists loading meanwhile keep it. */
  countChange: CountChange
  /** The page, where focus finds the rows. */
  page: RefObject<HTMLDivElement | null>
}

/** What Buy it last took out of the pantry, which Undo puts back. */
export type Bought = {
  /** The row's key, for focus to find it once it's back. */
  key: string
  /** What's said of it. */
  message: string
  /** The pantry's things as they were, so they go back with their own day. */
  taken: PantryItem[]
  /** Whether taking them out was saved, once it's known. */
  saved: Promise<boolean>
}

export type AtHomeSectionProps = {
  /** What meals used first, then A to Z. */
  rows: AtHomeRow[]
  today: string
  onBuyIt: OnBuyIt
  onStillHave: OnStillHave
}

export type AtHomeRowProps = {
  row: AtHomeRow
  today: string
  onBuyIt: OnBuyIt
  onStillHave: OnStillHave
}

/**
 * Something ticked on the lists that the pantry doesn't have, to put in it
 * after a shop: once, however many lines of the lists it is.
 */
export type PutAwayItem = {
  /** The key the lists and the pantry both give it. */
  key: string
  /** As the household's list names it, or the person's own without it. */
  name: string
}

/** What Put in pantry is given of the page. */
export type PutAwayOptions = {
  /** The lists shown, as one, with what's ticked on them. */
  parts: ListPart[]
  /** The pantry shown, which what's put away goes in. */
  pantry?: PantryState
  /** Whether every list loaded, so what's ticked on them is all known. */
  settled: boolean
  today: string
  /** Has the lists and the pantry load again once changes settle. */
  catchUp: VoidFunction
  /** The page, where focus finds the rows. */
  page: RefObject<HTMLDivElement | null>
  /** The toggle of what's checked off, when it shows. */
  doneToggle: RefObject<HTMLButtonElement | null>
}

/**
 * Put in pantry, after a shop: whether its card offers it, the panel to
 * tick what to keep and add it, and what the add did.
 */
export type PutAwayState = {
  /** Whether the card shows, offering it. */
  offering: boolean
  /** Whether the panel's open. */
  open: boolean
  /** What the panel lists to tick, as it was when it opened. */
  rows: TickRow[]
  /** The keys of the rows ticked. */
  ticked: string[]
  allTicked: boolean
  /** Whether what's ticked is being added. */
  saving: boolean
  /** Why it couldn't be added, said in the panel. */
  error?: string
  /** What the last add did. */
  said?: string
  /**
   * Where focus goes once it's said, when the button that opened the panel
   * went with the card.
   */
  saidRef: RefObject<HTMLParagraphElement | null>
  openPanel: VoidFunction
  notNow: VoidFunction
  toggle: (key: string) => void
  tickAll: VoidFunction
  add: () => Promise<void>
  close: VoidFunction
}

export type PutAwayProps = { putAway: PutAwayState }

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
  /**
   * Whether the person's in a household, so things go on its list unless
   * they choose to add them just for themselves.
   */
  inHousehold: boolean
  today: string
  /** The lists as shown, to say what an add changed. */
  lists: ShownLists
  /** Given the list an add returns, and the plan it's for. */
  onAdded: (scope: PlanScopeName, list: ShoppingList) => void
  fieldRef: RefObject<HTMLInputElement | null>
}

export type JustForMeSwitchProps = {
  /** Whether what's added goes on the person's own list. */
  on: boolean
  onChange: (on: boolean) => void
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
