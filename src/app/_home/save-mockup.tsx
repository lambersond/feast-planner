import { MOCKUP } from './constants'

// What saving finds on a recipe page
export function SaveMockup() {
  const facts = [
    ['Prep', '15 min'],
    ['Cook', '75 min'],
    ['Servings', '4'],
    ['Calories', '480'],
  ]

  return (
    <div aria-hidden className={`${MOCKUP} gap-3.5 p-6`}>
      <p className='font-bold'>Review recipe</p>
      <div className='rounded-xl border border-border-dark px-3.5 py-3 font-display text-xl'>
        Lemon Herb Roast Chicken
      </div>
      <div className='grid grid-cols-[repeat(auto-fit,minmax(6rem,1fr))] gap-2'>
        {facts.map(([label, value]) => (
          <div key={label} className='rounded-xl bg-tertiary px-3 py-2'>
            <span className='block text-sm text-text-secondary'>{label}</span>
            <span className='font-semibold'>{value}</span>
          </div>
        ))}
      </div>
      <p className='text-text-secondary'>8 ingredients and 5 steps found</p>
    </div>
  )
}
