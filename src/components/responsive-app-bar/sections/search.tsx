'use client'

import { type ChangeEvent, useRef } from 'react'
import SearchIcon from '@mui/icons-material/Search'
import IconButton from '@mui/material/IconButton'
import InputBase from '@mui/material/InputBase'
import { useSetRecipesFilter } from '@/hooks/use-recipes'

export default function Search() {
  const ref = useRef<HTMLInputElement | null>(null)
  const setFilter = useSetRecipesFilter()

  const handleIconClick = () => {
    ref.current?.focus()
  }

  const handleChange = ({ target }: ChangeEvent<HTMLInputElement>) => {
    setFilter(target.value)
  }

  return (
    <div className='flex gap-1 rounded-lg bg-gray-700 p-1 mr-2'>
      <IconButton
        type='button'
        aria-label='search'
        onClick={handleIconClick}
        size='small'
      >
        <SearchIcon />
      </IconButton>
      <InputBase
        sx={{ ml: 1, flex: 1 }}
        placeholder='Search Recipes...'
        inputRef={ref}
        inputProps={{ 'aria-label': 'search recipes' }}
        onChange={handleChange}
      />
    </div>
  )
}
