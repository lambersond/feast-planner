import { MOCKUP } from './constants'

// The planner picking from tagged recipes
export function PlanMockup() {
  const tags = [
    ['dinner', true],
    ['chicken', false],
    ['soup', true],
    ['sunday', false],
  ] as const
  const picks = [
    ['Creamy Tomato Soup', 'Wed dinner'],
    ['Homemade Pizza', 'Thu dinner'],
  ]

  return (
    <div aria-hidden className={`${MOCKUP} gap-4 p-6`}>
      <div className='flex items-center justify-between gap-3'>
        <span className='font-semibold'>How many meals?</span>
        <span className='flex items-center gap-1 rounded-xl border border-border-dark p-1'>
          <span className='grid size-8 place-items-center text-text-secondary'>
            –
          </span>
          <span className='w-7 text-center font-bold'>5</span>
          <span className='grid size-8 place-items-center text-text-secondary'>
            +
          </span>
        </span>
      </div>
      <div className='flex flex-col gap-2'>
        <span className='font-semibold'>Only recipes tagged</span>
        <span className='flex flex-wrap gap-1.5'>
          {tags.map(([tag, chosen]) => (
            <span
              key={tag}
              className={
                chosen
                  ? 'rounded-full bg-primary px-3 py-1 text-sm font-bold text-on-primary'
                  : 'rounded-full border border-border-dark px-3 py-1 text-sm'
              }
            >
              {tag}
            </span>
          ))}
        </span>
      </div>
      <div className='flex flex-col gap-1.5 border-t border-border-light pt-3'>
        {picks.map(([dish, when]) => (
          <span key={dish} className='flex justify-between gap-3'>
            <span className='font-display text-lg'>{dish}</span>
            <span className='text-text-secondary'>{when}</span>
          </span>
        ))}
      </div>
    </div>
  )
}
