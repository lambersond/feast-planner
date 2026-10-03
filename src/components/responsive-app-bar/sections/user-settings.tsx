import { type MouseEvent, useState } from 'react'
import Avatar from '@mui/material/Avatar'
import IconButton from '@mui/material/IconButton'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { useRouter } from 'next/navigation'
import { Session } from 'next-auth'
import { SETTING_MAP } from './constants'
import { getOrUndefined } from '@/utils/get-or-undefined'

const settings = Object.values(SETTING_MAP)

export default function UserSettings({
  user,
}: Readonly<{ user: Session['user'] }>) {
  const [anchorElUser, setAnchorElUser] = useState<HTMLElement>()
  const router = useRouter()

  const handleOpenUserMenu = (event: MouseEvent<HTMLElement>) => {
    setAnchorElUser(event.currentTarget)
  }

  const handleCloseUserMenu = () => {
    setAnchorElUser(undefined)
  }

  const handleAccountClick = (label: keyof typeof SETTING_MAP) => () => {
    SETTING_MAP[label].callback?.()
    handleCloseUserMenu()

    if (SETTING_MAP[label].href) {
      router.push(SETTING_MAP[label].href)
    }
  }

  return (
    <div>
      <Tooltip title='Open settings'>
        <IconButton onClick={handleOpenUserMenu} sx={{ p: 0 }}>
          <Avatar
            alt={getOrUndefined(user?.name)}
            src={getOrUndefined(user?.image)}
          />
        </IconButton>
      </Tooltip>
      <Menu
        sx={{ mt: '45px' }}
        id='menu-appbar'
        anchorEl={anchorElUser}
        anchorOrigin={{
          vertical: 'top',
          horizontal: 'right',
        }}
        keepMounted
        transformOrigin={{
          vertical: 'top',
          horizontal: 'right',
        }}
        open={Boolean(anchorElUser)}
        onClose={handleCloseUserMenu}
      >
        {settings.map(({ key, label, Icon }) => (
          <MenuItem
            key={key}
            onClick={handleAccountClick(key)}
            className='flex justify-between align-center gap-4'
          >
            <Typography
              sx={{
                textAlign: 'center',
              }}
            >
              {label}
            </Typography>
            <Icon />
          </MenuItem>
        ))}
      </Menu>
    </div>
  )
}
