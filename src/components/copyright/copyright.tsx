import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'

export function Copyright() {
  return (
    <Typography
      variant='body2'
      align='center'
      className='absolute bottom-1'
      sx={{
        color: 'text.secondary',
      }}
    >
      {'Copyright © '}
      <MuiLink color='inherit' href='https://food-picker-preview.vercel.app/'>
        Feast Picker
      </MuiLink>{' '}
      {new Date().getFullYear()}.
    </Typography>
  )
}
