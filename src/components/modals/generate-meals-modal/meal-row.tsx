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
    <li className='flex items-center gap-3 rounded-xl border border-slate-700 bg-slate-900/40 p-2'>
      <span
        className='w-5 shrink-0 text-center text-sm font-semibold text-sky-300'
        aria-hidden
      >
        {number}
      </span>
      <div className='relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-700/60 text-slate-400'>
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
          className='line-clamp-2 font-medium text-slate-100 hover:underline'
        >
          {meal.title}
        </Link>
        {details && (
          <p className='mt-0.5 truncate text-xs text-slate-400'>{details}</p>
        )}
      </div>
      <IconButton
        label={`Swap ${meal.title} for another recipe`}
        icon={RefreshCw}
        size='sm'
        disabled={!canSwap}
        onClick={onSwap}
      />
      <IconButton
        label={`Remove ${meal.title} from the plan`}
        icon={X}
        size='sm'
        variant='danger'
        onClick={onRemove}
      />
    </li>
  )
}
