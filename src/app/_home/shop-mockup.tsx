import { Check } from 'lucide-react'
import { MOCKUP } from './constants'

// A few things on the shopping list, one checked off
export function ShopMockup() {
  const items = [
    ['Butter', '5 tbsp', false],
    ['Lemon', '2', true],
    ['Salmon fillets', '4', false],
    ['Greek yogurt', '1/2 cup', false],
  ] as const

  return (
    <div
      aria-hidden
      className={`${MOCKUP} divide-y divide-border-light px-5 py-2`}
    >
      {items.map(([name, amount, checked]) => (
        <span key={name} className='flex min-h-13 items-center gap-3'>
          {checked ? (
            <span className='grid size-5 place-items-center rounded-md bg-primary text-on-primary'>
              <Check className='size-3.5' strokeWidth={3} />
            </span>
          ) : (
            <span className='size-5 rounded-md border-2 border-border-dark' />
          )}
          {checked ? (
            <span className='text-text-tertiary line-through'>{`${name}, ${amount}`}</span>
          ) : (
            <span>
              <span className='font-semibold'>{name}</span>
              <span className='text-text-secondary'>{`, ${amount}`}</span>
            </span>
          )}
        </span>
      ))}
    </div>
  )
}
