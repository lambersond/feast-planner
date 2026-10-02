import { MouseEvent, useState } from 'react'
import AutoAwesome from '@mui/icons-material/AutoAwesome'
import PostAdd from '@mui/icons-material/PostAdd'
import RestaurantMenu from '@mui/icons-material/RestaurantMenu'
import IconButton from '@mui/material/IconButton'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { useModals } from '@/hooks/use-modals'

export default function Actions() {
  const [anchorElNav, setAnchorElNav] = useState<HTMLElement>()
  const { openModal } = useModals()

  const handleOpenNavMenu = (event: MouseEvent<HTMLElement>) => {
    setAnchorElNav(event.currentTarget)
  }

  const handleCloseNavMenu = () => {
    setAnchorElNav(undefined)
  }

  const open = (modal: Parameters<typeof openModal>[0]) => () => {
    openModal(modal, {})
  }

  return (
    <>
      <div className='flex md:hidden flex-row items-center grow mr-2'>
        <IconButton
          size='large'
          className='p-2 sm:p-3'
          aria-controls='menu-appbar'
          aria-haspopup='true'
          onClick={handleOpenNavMenu}
          color='inherit'
        >
          <AutoAwesome />
        </IconButton>
        <Menu
          id='menu-appbar'
          anchorEl={anchorElNav}
          anchorOrigin={{
            vertical: 'bottom',
            horizontal: 'left',
          }}
          keepMounted
          transformOrigin={{
            vertical: 'top',
            horizontal: 'left',
          }}
          open={Boolean(anchorElNav)}
          onClose={handleCloseNavMenu}
          sx={{
            display: { xs: 'block', md: 'none' },
          }}
        >
          <MenuItem
            onClick={open('RecipeModal')}
            className='flex justify-between align-center gap-4'
          >
            <Typography
              sx={{
                textAlign: 'center',
              }}
            >
              Add New Recipe
            </Typography>
            <PostAdd />
          </MenuItem>
          <MenuItem
            onClick={open('GenerateMealsModal')}
            className='flex justify-between align-center gap-4'
          >
            <Typography
              sx={{
                textAlign: 'center',
              }}
            >
              Generate Meal Plans
            </Typography>
            <RestaurantMenu />
          </MenuItem>
        </Menu>
      </div>

      <div className='hidden md:flex flex-row items-center mr-6'>
        <Tooltip title='Create a new recipe'>
          <IconButton
            onClick={open('RecipeModal')}
            className='hover:bg-slate-700 p-2'
          >
            <PostAdd fontSize='large' color='primary' />
          </IconButton>
        </Tooltip>
        <Tooltip title='Pick a random recipe'>
          <IconButton
            onClick={open('GenerateMealsModal')}
            className='hover:bg-slate-700 p-2'
          >
            <RestaurantMenu fontSize='large' color='primary' />
          </IconButton>
        </Tooltip>
      </div>
    </>
  )
}
