import { IconButton } from '@/components/common/buttons/icon-button'
import { EditIcon } from '@/components/common/icons/edit'
import type { FoodItemCardProps } from './types'

const headerClasses =
  'text-xl font-bold text-slate-100 hover:text-blue-400 transition-colors duration-200 ease-in-out'

export function FoodItemCard({ foodItem, onEdit, readonly = false }: Readonly<FoodItemCardProps>) {
  return (
    <div className='bg-slate-800 p-4 rounded-xl shadow-xl min-w-80 flex justify-between items-center'>
      {foodItem.sourceUrl ? (
        <>
          <a href={foodItem.sourceUrl} target='_blank' rel='noreferrer' className={headerClasses}>
            {foodItem.title}
          </a>
        </>
      ) : (
        <p className={headerClasses}>{foodItem.title}</p>
      )}
      {!readonly && (
        <IconButton onClick={onEdit}>
          <EditIcon />
        </IconButton>
      )}
    </div>
  )
}
