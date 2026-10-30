import clsx from 'clsx'
import { CalendarX, Check, Ellipsis, Plus } from 'lucide-react'
import { type AddDish, type CookMeal, mealKey, type RemoveMeal } from './types'
import { Menu, type Option, Popover, usePopover } from '@/components/common'
import type { UpcomingMeal } from '@/hooks/use-planned-meals'
import type { MealGroup } from '@/utils/meal-schedule'

/** Each meal's More button, which carries the meal's key. */
export const MORE_BUTTONS = 'button[data-meal]'

/** The buttons in an element that match a selector, in order. */
export const buttonsIn = (element: HTMLElement | null, selector: string) => [
  ...(element?.querySelectorAll<HTMLButtonElement>(selector) ?? []),
]

type MealActionsMenuProps = {
  group: MealGroup<UpcomingMeal>
  /** When the meal is, such as "Dinner tonight". */
  when: string
  /** Whether the meal is over, so it can't take another dish. */
  over: boolean
  /** Whether it's being marked cooked right now. */
  cooking: boolean
  /** Recipes being taken off the plan right now. */
  removing: ReadonlySet<number>
  onCook: CookMeal
  onAddDish: AddDish
  onRemove: RemoveMeal
  /** Layout classes for the button, such as margins. */
  className?: string
}

function Actions({
  group,
  over,
  cooking,
  removing,
  onCook,
  onAddDish,
  onRemove,
}: Readonly<Omit<MealActionsMenuProps, 'when' | 'className'>>) {
  const { setOpen } = usePopover()

  // The menu closes first, and focus goes back to its button
  const then = (action: VoidFunction) => () => {
    setOpen(false)
    action()
  }

  const dishes = group.meals.filter(meal => !removing.has(meal.id))
  const options: Option[] = [
    ...(cooking
      ? []
      : [
          {
            label: 'Mark cooked',
            icon: <Check className='size-4' />,
            onClick: then(() => onCook(group, 'menu')),
          },
        ]),
    // A meal that's over is done with
    ...(over
      ? []
      : [
          {
            label: 'Add a dish',
            icon: <Plus className='size-4' />,
            onClick: then(() => onAddDish(group)),
          },
        ]),
    // One recipe comes off at a time, so a main and its side each have one
    ...dishes.map((meal, index) => ({
      label:
        group.meals.length === 1
          ? 'Remove from plan'
          : `Remove ${meal.recipe.title}`,
      icon: <CalendarX className='size-4' />,
      color: 'danger' as const,
      divider: index === 0,
      onClick: then(() => onRemove(meal)),
    })),
  ]

  return <Menu options={options} />
}

/**
 * A meal's More menu on the plan: mark it cooked, add a dish, or take a
 * recipe off. The button carries the meal's key, for moving focus to it.
 */
export function MealActionsMenu({
  when,
  className,
  ...props
}: Readonly<MealActionsMenuProps>) {
  return (
    <Popover asChild placement='bottom-end' content={<Actions {...props} />}>
      <button
        type='button'
        aria-label={`More for ${when}`}
        data-meal={mealKey(props.group)}
        className={clsx(
          'grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-text-secondary transition-colors hover:bg-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary data-[state=open]:bg-hover',
          className,
        )}
      >
        <Ellipsis aria-hidden className='size-5' />
      </button>
    </Popover>
  )
}
