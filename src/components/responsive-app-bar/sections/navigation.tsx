import { type MouseEvent, useState, type MouseEventHandler } from 'react'
import MenuIcon from '@mui/icons-material/Menu'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Menu from '@mui/material/Menu'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { PAGE_MAP } from './constants'

const pages = Object.values(PAGE_MAP)

export default function Navigation() {
  const [anchorElNav, setAnchorElNav] = useState<HTMLElement>()

  const path = usePathname()

  const handleOpenNavMenu = (event: MouseEvent<HTMLElement>) => {
    setAnchorElNav(event.currentTarget)
  }

  const handleCloseNavMenu = () => {
    setAnchorElNav(undefined)
  }

  return (
    <>
      <div className='flex md:hidden flex-row items-center grow'>
        <IconButton
          size='large'
          className='p-2 sm:p-3'
          aria-controls='menu-appbar'
          aria-haspopup='true'
          onClick={handleOpenNavMenu}
          color='inherit'
        >
          <MenuIcon />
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
          <Pages path={path} onClick={handleCloseNavMenu} />
        </Menu>
      </div>

      <div className='hidden md:flex flex-row items-center gap-1 grow'>
        <Pages path={path} />
      </div>
    </>
  )
}

const Pages = ({
  path,
  onClick,
}: {
  path: string
  onClick?: MouseEventHandler
}) => {
  return pages.map(({ href, label, key }) => (
    <Button
      key={key}
      onClick={onClick}
      variant='text'
      LinkComponent={Link}
      href={href}
      className={`uppercase underline-offset-2 text-lg ${href === path ? 'underline text-sky-400' : 'text-white'}`}
    >
      {label}
    </Button>
  ))
}
