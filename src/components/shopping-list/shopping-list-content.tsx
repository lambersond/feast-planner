'use client'

import { useState } from 'react'
import { AddItems } from './add-items'
import { CheckedOff } from './checked-off'
import { useChosenGrouping } from './chosen-grouping'
import { EmptyList } from './empty-list'
import { GroupSection } from './group-section'
import { GroupingChoice } from './grouping-choice'
import { ItemList } from './item-list'
import { ListHeader } from './list-header'
import { UpdateListAlert } from './update-list-alert'
import { useShoppingList } from './use-shopping-list'
import { planChanged } from './utils'
import { Alert, LogoLoader } from '@/components/common'
import { PlanScopeLoading, PlanScopeSwitch } from '@/components/plan-scope'
import type { RowActions } from './types'

/**
 * The list of the plan chosen, with what's left to buy, A to Z or grouped
 * by meal or dish, and what's checked off.
 */
export function ShoppingListContent() {
  const [grouping, chooseGrouping] = useChosenGrouping()
  const {
    now,
    today,
    plan,
    loaded,
    switching,
    state,
    listScope,
    addedBy,
    view,
    making,
    error,
    copied,
    refs,
    toggle,
    remove,
    added,
    make,
    copy,
  } = useShoppingList(grouping)
  // What's checked off is tucked away, so what's left to buy stays short
  const [showDone, setShowDone] = useState(false)

  if (loaded.status === 'loading' && !switching) return <LogoLoader />

  const list = state?.list
  const rows: RowActions = {
    added: addedBy,
    onToggle: toggle,
    onRemove: remove,
  }

  return (
    <div ref={refs.page} className='flex w-full max-w-2xl flex-col gap-6 pt-8'>
      <ListHeader
        plan={plan}
        list={list}
        now={now}
        view={view}
        copied={copied}
        onCopy={copy}
      />

      {plan.household && (
        <PlanScopeSwitch
          scope={plan.scope}
          household={plan.household}
          onChange={plan.setScope}
        />
      )}
      {switching && <PlanScopeLoading scope={plan.scope} />}

      {loaded.status === 'error' && !switching && (
        <Alert tone='error'>{loaded.message}</Alert>
      )}

      {state && (
        <AddItems
          scope={listScope}
          today={today}
          list={list}
          onAdded={added}
          fieldRef={refs.addField}
        />
      )}

      {state?.changed && (
        <UpdateListAlert making={making} onUpdate={make}>
          {planChanged(listScope)}
        </UpdateListAlert>
      )}
      {error && <Alert tone='error'>{error}</Alert>}

      {state && view.empty && <EmptyList />}

      {view.noIngredients && (
        <p className='text-text-secondary'>
          The recipes on your plan don’t list any ingredients yet.
        </p>
      )}

      {view.fromRecipes && (
        <GroupingChoice grouping={grouping} onChange={chooseGrouping} />
      )}

      {view.madeBeforeGrouping && (
        <UpdateListAlert making={making} onUpdate={make}>
          This list was made before it could be grouped. Update it to group it
          by meal or dish.
        </UpdateListAlert>
      )}

      {view.gotEverything && (
        <Alert tone='success'>You’ve got everything on the list.</Alert>
      )}

      {view.groups?.map(group => (
        <GroupSection key={group.key} group={group} {...rows} />
      ))}

      {view.aToZ && view.toBuy.length > 0 && (
        <ItemList label='To buy' items={view.toBuy} {...rows} />
      )}
      {view.aToZ && view.done.length > 0 && (
        <CheckedOff
          items={view.done}
          open={showDone}
          onToggleOpen={() => setShowDone(open => !open)}
          toggleRef={refs.doneToggle}
          {...rows}
        />
      )}
    </div>
  )
}
