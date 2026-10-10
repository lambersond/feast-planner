import { CookingPot, RefreshCw, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { IconButton } from '@/components/common/button'
import { formatMinutes, totalMinutes } from '@/utils/format-minutes'
import type { RecipeSummary } from '@/schemas/recipe-schema'

type MealRowProps = {
  meal: RecipeSummary
  number: number
  canSwap: boolean
  onSwap: VoidFunction
  onRemove: VoidFunction
  onNavigate: VoidFunction
}

/** One picked meal, with ways to swap it for another or drop it. */
export function MealRow({
  meal,
  number,
  canSwap,
  onSwap,
  onRemove,
  onNavigate,
}: Readonly<MealRowProps>) {
  const time = formatMinutes(totalMinutes(meal))
  const details = [time, ...meal.tags.slice(0, 3)].filter(Boolean).join(' · ')

  return (
    <li className='flex items-center gap-3 rounded-xl border border-border-light bg-card p-2 shadow-card'>
      <span
        className='w-5 shrink-0 text-center text-sm font-bold text-primary'
        aria-hidden
      >
        {number}
      </span>
      <div className='relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-tertiary text-text-tertiary'>
        {meal.imageUrl ? (
          <Image
            src={meal.imageUrl}
            alt=''
            fill
            sizes='56px'
            className='object-cover'
          />
        ) : (
          <CookingPot className='size-6' />
        )}
      </div>
      <div className='min-w-0 flex-1'>
        <Link
          href={`/recipes/${meal.id}`}
          onClick={onNavigate}
          className='line-clamp-2 font-medium text-text-primary hover:underline'
        >
          {meal.title}
        </Link>
        {details && (
          <p className='mt-0.5 truncate text-xs text-text-secondary'>
            {details}
          </p>
        )}
      </div>
      <IconButton
        icon={RefreshCw}
        tooltip='Swap for another recipe'
        label={`Swap ${meal.title} for another recipe`}
        intent='text-secondary'
        disabled={!canSwap}
        onClick={onSwap}
      />
      <IconButton
        icon={X}
        tooltip='Remove from the plan'
        label={`Remove ${meal.title} from the plan`}
        intent='normal'
        onClick={onRemove}
      />
    </li>
  )
}
