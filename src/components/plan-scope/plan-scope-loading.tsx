import { CircularLoader } from '@/components/common'
import type { PlanScopeName } from '@/schemas/household-schema'

/** In place of a page's plan while the other one loads, keeping the switch. */
export function PlanScopeLoading({
  scope,
}: Readonly<{ scope: PlanScopeName }>) {
  const label =
    scope === 'household' ? 'Loading the household’s plan' : 'Loading your plan'

  return (
    <div className='py-16'>
      <CircularLoader label={label} />
    </div>
  )
}
