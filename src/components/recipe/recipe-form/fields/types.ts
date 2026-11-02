import type { RecipeDetail } from '@/schemas/types'
import type { ShrunkPhoto } from '@/utils/types'
import type { ButtonHTMLAttributes } from 'react'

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
}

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
  /** The button that adds one row, like "Add ingredient". */
  addLabel: string
  onAdd: VoidFunction
  /** What to type in the box for several, like "One ingredient per line". */
  severalLabel: string
  severalPlaceholder: string
  /** Adds the rows typed or pasted in, returning how many were added. */
  onAddSeveral: (text: string) => number
  status: ListStatus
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
