import { useState } from 'react'
import PostAdd from '@mui/icons-material/PostAdd'
import RestaurantMenu from '@mui/icons-material/RestaurantMenu'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import { GenerateMealsModal } from '@/components/modals/generate-meals-modal'
import { RecipeModal } from '@/components/modals/recipe-modal'

export default function Actions() {
  const [popups, setPopups] = useState({ create: false, generate: false })

  const popup =
    (popup: keyof typeof popups, state = false) =>
    () => {
      setPopups(prev => ({ ...prev, [popup]: state }))
    }

  return (
    <div className='hidden md:flex flex-row items-center mr-6'>
      <Tooltip title='Create a new recipe'>
        <IconButton onClick={popup('create', true)} className='hover:bg-slate-700 p-2'>
          <PostAdd fontSize='large' color='primary' />
        </IconButton>
      </Tooltip>
      <Tooltip title='Pick a random recipe'>
        <IconButton onClick={popup('generate', true)} className='hover:bg-slate-700 p-2'>
          <RestaurantMenu fontSize='large' color='primary' />
        </IconButton>
      </Tooltip>
      <RecipeModal open={popups.create} onClose={popup('create')} />
      <GenerateMealsModal open={popups.generate} onClose={popup('generate')} />
    </div>
  )
}
