import { MouseEventHandler, memo, useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { IconButton } from '@/components/common/buttons/icon-button'
import { EditIcon } from '@/components/common/icons/edit'
import { OpenGraphData } from '@/utils/fetch-open-graph'
import type { FoodItemCardProps } from './types'

const headerClasses =
  'text-xl font-bold text-slate-100 hover:text-blue-400 transition-colors duration-200 ease-in-out overflow-hidden rounded-t-xl'

const titleWrap =
  headerClasses +
  ' p-2 top-0 left-0 flex justify-between items-center absolute w-full bg-gradient-to-b from-black/75 to-90% via-black/75 backdrop-blur-sm backdrop-filter backdrop-saturate-200 bg-opacity-90 text-white'

function _FoodItemCard({ foodItem, onEdit, readonly = false }: Readonly<FoodItemCardProps>) {
  const [metadata, setMetadata] = useState<OpenGraphData | null>(null)

  useEffect(() => {
    const fetchMetadata = async (url: string | null) => {
      if (!url) return
      const res = await fetch(`/api/fetch-metadata?url=${url}`, {
        method: 'GET',
        credentials: 'include',
        headers: {
          'content-type': 'application/json',
        },
      })

      const data = await res.json()

      setMetadata(data)
    }

    fetchMetadata(foodItem.sourceUrl)
  }, [foodItem])

  return (
    <div className='relative bg-slate-800 rounded-xl shadow-xl min-w-80 max-w-xs overflow-hidden'>
      {metadata?.image ? (
        <>
          <div className={titleWrap}>
            <p>{foodItem.title}</p>
            <Edit readonly={readonly} onClick={onEdit} />
          </div>
          <Link href={metadata.url} passHref>
            <Image
              className=' cursor-pointer'
              src={metadata.image}
              alt={foodItem.title}
              width={metadata?.imageWidth ? +metadata.imageWidth : 320}
              height={metadata?.imageHeight ? +metadata.imageHeight : 320}
            />
          </Link>
        </>
      ) : (
        <div className={headerClasses}>
          <p>{foodItem.title}</p>
          <Edit readonly={readonly} onClick={onEdit} />
        </div>
      )}
    </div>
  )
}

const Edit = ({
  readonly,
  onClick,
}: {
  readonly: boolean
  onClick: MouseEventHandler<HTMLButtonElement> | undefined
}) =>
  readonly ? null : (
    <IconButton onClick={onClick}>
      <EditIcon />
    </IconButton>
  )

export const FoodItemCard = memo(_FoodItemCard)
