import clsx from 'clsx'
import { canEdit } from '../utils/recipe-access'
import type { RecipePickProps } from './types'

/**
 * What covers a recipe while recipes are selected: for one the person can
 * edit, a checkbox named by its title, which a click anywhere on the recipe
 * ticks; for one they can't, a dimmed cover saying so, which keeps it from
 * being opened by mistake.
 */
export function RecipePick({
  recipe,
  checked,
  onToggle,
  boxClassName,
}: Readonly<RecipePickProps>) {
  if (!canEdit(recipe)) {
    return (
      <div className='absolute inset-0 z-10 rounded-2xl bg-page/60'>
        <p className='sr-only'>Saved from others, so it can’t be selected</p>
      </div>
    )
  }

  return (
    <label className='absolute inset-0 z-10 cursor-pointer rounded-2xl has-checked:bg-primary/10 has-checked:ring-2 has-checked:ring-primary has-checked:ring-inset has-focus-visible:outline-2 has-focus-visible:outline-primary'>
      {/* 44 px to tap, though the whole recipe ticks it */}
      <span
        className={clsx(
          'absolute grid size-11 place-items-center rounded-xl',
          boxClassName,
        )}
      >
        <input
          type='checkbox'
          checked={checked}
          onChange={onToggle}
          aria-label={recipe.title}
          className='size-5 cursor-pointer accent-primary outline-none'
        />
      </span>
    </label>
  )
}
