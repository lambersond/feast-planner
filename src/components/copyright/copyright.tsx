export function Copyright() {
  return (
    <p className='text-center text-sm text-text-secondary'>
      {'Copyright © '}
      <a
        href='https://food-picker-preview.vercel.app/'
        className='underline-offset-2 hover:underline'
      >
        Feast Picker
      </a>{' '}
      {new Date().getFullYear()}.
    </p>
  )
}
