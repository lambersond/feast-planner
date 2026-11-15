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
import { Alert, LogoLoader } from '@/components/common'
import type { RowActions } from './types'

/**
 * The household's list and the person's own, as one, with what's left to
 * buy, A to Z or grouped by meal or dish, and what's checked off. Out of a
 * household, it's their own.
 */
export function ShoppingListContent() {
  const [grouping, chooseGrouping] = useChosenGrouping()
  const {
    today,
    loading,
    lists,
    notLoaded,
    inHousehold,
    heading,
    view,
    changedNote,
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

  if (loading) return <LogoLoader />

  const rows: RowActions = { onToggle: toggle, onRemove: remove }

  return (
    <div ref={refs.page} className='flex w-full max-w-2xl flex-col gap-6 pt-8'>
      <ListHeader heading={heading} view={view} copied={copied} onCopy={copy} />

      {notLoaded && <Alert tone='error'>{notLoaded}</Alert>}

      {lists && (
        <AddItems
          inHousehold={inHousehold}
          today={today}
          lists={lists}
          onAdded={added}
          fieldRef={refs.addField}
        />
      )}

      {changedNote && (
        <UpdateListAlert making={making} onUpdate={make}>
          {changedNote}
        </UpdateListAlert>
      )}
      {error && <Alert tone='error'>{error}</Alert>}

      {/* Not while a list that would show couldn't be loaded */}
      {lists && !notLoaded && view.empty && <EmptyList />}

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
