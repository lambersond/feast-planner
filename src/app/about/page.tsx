import Button from '@mui/material/Button'
import Container from '@mui/material/Container'
import { Link } from '@/components/common/link'
import { Copyright } from '@/components/copyright'

export default function About() {
  return (
    <Container maxWidth='lg' className='py-12'>
      <div className='flex flex-col items-center justify-center'>
        <Button variant='contained' component={Link} href='/'>
          Go to the home page
        </Button>
        <Copyright />
      </div>
    </Container>
  )
}
