import type { FoodItem } from '@prisma/client'

const headerClasses = 'text-xl font-bold text-slate-100'

export function FoodItemCard({ foodItem }: Readonly<{ foodItem: FoodItem }>) {
  return (
    <div className='bg-slate-800 p-4 rounded-xl shadow-xl'>
      {foodItem.sourceUrl ? (
        <a href={foodItem.sourceUrl} target='_blank' rel='noreferrer' className={headerClasses}>
          {foodItem.title}
        </a>
      ) : (
        <p className={headerClasses}>{foodItem.title}</p>
      )}
    </div>
  )
}
