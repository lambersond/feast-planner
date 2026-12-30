import type { SwapAnswers } from '../../swap-ideas/types'
import type { RecipeFormInput } from '@/schemas/recipe-schema'
import type { RecipeDetail, SwapIdea } from '@/schemas/types'
import type { ShrunkPhoto } from '@/utils/types'
import type { ButtonHTMLAttributes, RefObject } from 'react'
import type { FieldArrayMethodProps, FieldPath } from 'react-hook-form'

/** What a list holds, like "ingredient" and "ingredients". */
export type ListNoun = { one: string; many: string }

/**
 * What the last rows added were, or why some weren't. `key` changes with
 * each add, so saying the same again is still announced.
 */
export type ListStatus = { message: string; key: number }

/** A row of an ingredient or step list, in the section shown above it. */
export type SectionedRow = { section?: string | null }

/**
 * The section a row of the form is in: its name, and the key that tells it
 * from the others, whatever their names, while the form's open. Rows in a
 * row with the same key are one section, under one heading.
 */
export type RowSection = { section?: string | null; sectionKey?: string }

/** The rows whose section changes, by index, and the section each is then in. */
export type SectionChanges = Map<number, RowSection>

/** A list of the recipe form whose rows can be in sections. */
export type SectionedList = 'ingredients' | 'steps'

/**
 * Where a row goes when it's moved, and the sections the rows are then in.
 */
export type RowMove = {
  /** Where the row goes. */
  to: number
  /** The section the row's shown in before it's moved. */
  was?: string
  /** The section it's in once it's moved. */
  section?: string
  /**
   * The rows whose section changes, by where they are before the move, and
   * the section each is then in.
   */
  sections: Map<number, string | undefined>
}

/** The top and bottom of what's on screen of what a list scrolls in. */
export type ScrollView = { top: number; bottom: number }

export type RowMenuProps = {
  /** What the list holds, which names the items, like "Add step above". */
  noun: ListNoun
  /** The menu's button, like "More for step 3". */
  label: string
  /** Each is left out of the menu when it's not given. */
  onAddAbove?: VoidFunction
  onAddBelow?: VoidFunction
  onMoveUp?: VoidFunction
  onMoveDown?: VoidFunction
  /** Puts a heading over the row, starting a section there. */
  onStartSection?: VoidFunction
  /** Adds a box under the row for another ingredient that will do instead. */
  onAddSwap?: VoidFunction
  /** Opens the row's swap ideas from AI, under it. */
  onSwapIdeas?: VoidFunction
  /** Removes the row: the menu's last item, in red. */
  onRemove?: VoidFunction
}

/** What a row's More menu can do, which its list works out. */
export type RowMenuActions = Omit<RowMenuProps, 'noun' | 'label'>

export type DragHandleProps = {
  /** What the handle moves, like "Move step 3". */
  label: string
  /** The id of how to use it, said after its label. */
  hintId: string
} & Pick<
  ButtonHTMLAttributes<HTMLButtonElement>,
  | 'onPointerDown'
  | 'onPointerMove'
  | 'onPointerUp'
  | 'onPointerCancel'
  | 'onKeyDown'
>

/** Along which edge of the row beside it a row being dragged would land. */
export type DropLineProps = { at: 'top' | 'bottom' }

export type RowDragOptions = {
  /** The list, whose rows carry `data-row`. */
  listRef: RefObject<HTMLElement | null>
  /** Puts the row dragged from `from` in the gap before row `gap`. */
  onDrop: (from: number, gap: number) => void
  /** Moves the row one place up (-1) or down (1), as its arrow keys do. */
  onNudge: (from: number, by: -1 | 1) => void
}

/**
 * The row being dragged, and the gap before the row it would land before,
 * or the list's length for after the last. No gap while it would stay put.
 */
export type RowDragging = { from: number; gap?: number }

/** A row being dragged, as it follows the pointer. */
export type RowDrag = RowDragging & {
  pointerId: number
  /** Where the pointer went down, and where it is now. */
  startY: number
  y: number
  /** Once it's moved far enough to be a drag, not a tap. */
  started: boolean
  /** What the list scrolls in, and how far it had scrolled at the start. */
  scroller: Element
  startScroll: number
  /** The row, which follows the pointer. */
  row: HTMLElement
  /** The next frame's scroll near an edge. */
  frame: number
}

export type ListActionsProps = {
  /** What the list holds, which names its buttons for screen readers. */
  noun: ListNoun
  /** What the button that adds one row shows after "Add", like "Ingredient". */
  oneLabel: string
  onAdd: VoidFunction
  /** What to type in the box for several, like "One ingredient per line". */
  severalLabel: string
  severalPlaceholder: string
  /** Adds the rows typed or pasted in, returning how many were added. */
  onAddSeveral: (text: string) => number
  /** Adds a heading at the end; left out once the list's full. */
  onAddSection?: VoidFunction
  status: ListStatus
}

/** A section's heading in a list of the form: its name, to type in. */
export type SectionFieldProps = {
  /** The name's field, that of the section's first row. */
  name: `${SectionedList}.${number}.section`
  /** Its field's label, like "Name of the section before step 3". */
  label: string
  /**
   * Its remove button's label, like "Remove the heading Sauce before step
   * 3", where it is telling it from another heading with the same name.
   */
  removeLabel: string
  error?: string
  /** Called with the name as it's typed, to give it the section's rows. */
  onRename: (name: string) => void
  /** Moves on from the name, on Enter, to the section's first row. */
  onNext: VoidFunction
  onRemove: VoidFunction
}

/**
 * The swaps under an ingredient row: other ingredients that will do instead,
 * like "ground turkey" for ground beef.
 */
export type IngredientSwapsProps = {
  /** The row's place in the list. */
  index: number
  /** How many swaps it has, a box for each. */
  count: number
  /** Moves on from a box, on Enter, to the next row. */
  onNext: VoidFunction
  /** Removes the row's swap at `swap`. */
  onRemove: (swap: number) => void
}

export type IngredientsFieldProps = {
  /** Set when editing a saved recipe, whose rows can then have swap ideas. */
  recipeId?: number
}

export type RowSwapIdeasOptions = {
  /** Set when editing a saved recipe: there are no swap ideas without it. */
  recipeId?: number
  /** The list, whose rows' More buttons carry `data-row-menu`. */
  listRef: RefObject<HTMLElement | null>
}

/** A row's amount and name, as typed or as saved. */
export type LineWords = { quantity?: string; name?: string }

/**
 * Swap ideas from AI for an ingredient row of a saved recipe, under it, to
 * add to its swaps.
 */
export type RowSwapIdeasProps = {
  recipeId: number
  /** The row's place in the list, which is the saved line's it's asked of. */
  index: number
  /** The answers the form's swap ideas got, kept while it's open. */
  answers: SwapAnswers
  /** Adds a swap to the row, as its swaps' boxes have them. */
  onAdd: (swap: string) => void
  onClose: VoidFunction
}

/**
 * What a swap idea is to its row: one to add, one the row has already, or
 * one there's no room for, as the row has all the swaps it can.
 */
export type AddState = 'add' | 'added' | 'full'

export type AddIdeaProps = {
  idea: SwapIdea
  state: AddState
  /** Adds a swap to the row, as its swaps' boxes have them. */
  onAdd: (swap: string) => void
}

/** A button that removes a section's heading, or a swap, from a list. */
export type RemoveButtonProps = {
  label: string
  onClick: VoidFunction
}

export type ListRowsOptions<R> = {
  /** The list's rows as they are now. */
  rows: () => R[]
  /**
   * The list's own field array methods, which move each row's error with
   * it, and leave the other rows' inputs as they are.
   */
  remove: (index: number[]) => void
  insert: (index: number, rows: R[], options: FieldArrayMethodProps) => void
  isEmpty: (row: R) => boolean
  /** The most rows the list can have. */
  limit: number
  /** The field to focus in a row, like its amount. */
  firstField: (index: number) => FieldPath<RecipeFormInput>
  noun: ListNoun
  /**
   * The list, whose rows' More buttons carry `data-row-menu`, and whose Add
   * button carries `data-list-add`, as does the box for adding several
   * while that's open in its place.
   */
  listRef: RefObject<HTMLElement | null>
}

export type ListSectionsOptions = {
  name: SectionedList
  noun: ListNoun
  /** The most rows the list can have. */
  limit: number
  /** The list, whose rows carry `data-row`. */
  listRef: RefObject<HTMLElement | null>
  /** Puts an empty row in a section at `index`. */
  addRow: (
    index: number,
    section: RowSection,
    options: FieldArrayMethodProps,
  ) => void
  /** The list's own field array method, which moves a row's error with it. */
  move: (from: number, to: number) => void
  /** The field to focus in a row, like its amount. */
  firstField: (index: number) => FieldPath<RecipeFormInput>
  /** Says what changed in the list, as its status. */
  say: (message: string) => void
}

export type SeveralPanelProps = {
  /** What the list holds, like "ingredients". */
  many: string
  label: string
  placeholder: string
  onAdd: (text: string) => void
  onCancel: VoidFunction
}

export type SplitStepProps = {
  index: number
  onSplit: VoidFunction
}

export type NumberFieldProps = {
  name: 'prepTime' | 'cookTime' | 'totalTime' | 'servings' | 'calories'
  label: string
}

export type PublicFieldProps = {
  /** Set when editing a saved recipe, so it isn't counted among the others. */
  recipeId?: number
} & Pick<RecipeDetail, 'editAs' | 'imported' | 'sharedBy'>

export type PhotosReadProps = {
  /** The photos the recipe was read from, in the order they were read. */
  photos: readonly ShrunkPhoto[]
  onChoose: (photo: ShrunkPhoto) => void
  disabled?: boolean
}

export type PhotoFieldProps = {
  /** A photo picked here, shown as it is. It's sent when the recipe's saved. */
  picked?: ShrunkPhoto
  /**
   * The photos the recipe was read from, offered while it has no photo. They
   * stay in the browser unless one is picked and the recipe's saved.
   */
  photosRead?: readonly ShrunkPhoto[]
  onPick: (photo: ShrunkPhoto) => void
  /** Called as the photo's removed, so one picked isn't sent after all. */
  onRemove: VoidFunction
  /** Called as a photo picked starts and stops being got ready. */
  onPreparing: (preparing: boolean) => void
  /** Why the photo picked wasn't added when the recipe was saved. */
  uploadError?: string
  /** While the recipe's saving, so the photo can't change as it's sent. */
  disabled?: boolean
}
