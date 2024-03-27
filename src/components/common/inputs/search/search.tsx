'use client'

import { useRef, type ChangeEventHandler, memo } from 'react'
import { IconButton } from '../../buttons/icon-button'
import { SearchIcon } from '../../icons/search'

function _SearchInput({
  onChange,
  className,
}: {
  onChange: ChangeEventHandler<HTMLInputElement>
  className?: string
}) {
  const ref = useRef<HTMLInputElement | null>(null)

  const handleIconClick = () => {
    ref.current?.focus()
  }

  return (
    <div className={`flex gap-1 rounded-lg bg-gray-800 ${className}`}>
      <IconButton size='sm' onClick={handleIconClick}>
        <SearchIcon />
      </IconButton>
      <input
        ref={ref}
        onChange={onChange}
        placeholder='Search...'
        className='bg-transparent outline-none w-full text-white'
      />
    </div>
  )
}

export const SearchInput = memo(_SearchInput)
