import type { PlanScopeName } from '@/schemas/household-schema'
import type { Household } from '@/schemas/types'

export type PlanScopeSwitchProps = {
  scope: PlanScopeName
  household: Pick<Household, 'displayName'>
  onChange: (scope: PlanScopeName) => void
}
