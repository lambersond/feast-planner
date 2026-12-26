'use client'

import { useState } from 'react'
import { AddItems } from './add-items'
import { AtHomeSection } from './at-home-section'
import { CheckedOff } from './checked-off'
import { useChosenGrouping } from './chosen-grouping'
import { EmptyList } from './empty-list'
import { GroupSection } from './group-section'
import { GroupingChoice } from './grouping-choice'
import { ItemList } from './item-list'
import { ListHeader } from './list-header'
import { PutAway } from './put-away'
import { UpdateListAlert } from './update-list-alert'
import { useShoppingList } from './use-shopping-list'
import { Alert, Button, LogoLoader, UndoAlert } from '@/components/common'
import type { RowActions } from './types'

/**
 * The household's list and the person's own, as one, with what's left to
 * buy, A to Z or grouped by meal or dish, what the pantry has, at home,
 * and what's checked off, then Put in pantry after a shop. Out of a
 * household, it's their own.
 */
export function ShoppingListContent() {
  const [grouping, chooseGrouping] = useChosenGrouping()
  const {
    today,
    loading,
    lists,
    notLoaded,
    pantryNotLoaded,
    inHousehold,
    heading,
    view,
    changedNote,
    making,
    error,
    copied,
    refs,
    buyIt,
    putAway,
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
      {pantryNotLoaded && <Alert tone='warning'>{pantryNotLoaded}</Alert>}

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

      {/* With Put in pantry when the card at the end offers it */}
      {view.gotEverything && (
        <Alert
          tone='success'
          action={
            putAway.offering && (
              <Button variant='secondary' onClick={putAway.openPanel}>
                Put in pantry
              </Button>
            )
          }
        >
          You’ve got everything on the list.
        </Alert>
      )}
      {view.allAtHome && (
        <Alert tone='success'>
          Everything this list needs is in your pantry.
        </Alert>
      )}

      {view.groups?.map(group => (
        <GroupSection key={group.key} group={group} {...rows} />
      ))}

      {view.aToZ && view.toBuy.length > 0 && (
        <ItemList label='To buy' items={view.toBuy} {...rows} />
      )}
      {/* After what's to buy, in the groups or A to Z, and before what's
          checked off */}
      {view.atHome.length > 0 && (
        <AtHomeSection
          rows={view.atHome}
          today={today}
          onBuyIt={buyIt.buy}
          onStillHave={buyIt.stillHave}
        />
      )}
      {/* What Buy it last did, with Undo, and why it, Undo or Still have
          couldn't be done: under the At home section, so it's in sight
          after Buy it, and stays once the last row's bought */}
      <UndoAlert
        message={buyIt.message}
        undoing={buyIt.undoing}
        onUndo={buyIt.undo}
      />
      {buyIt.error && <Alert tone='error'>{buyIt.error}</Alert>}
      {view.aToZ && view.done.length > 0 && (
        <CheckedOff
          items={view.done}
          open={showDone}
          onToggleOpen={() => setShowDone(open => !open)}
          toggleRef={refs.doneToggle}
          {...rows}
        />
      )}
      {/* Last, so it doesn't push what's to buy down in the shop */}
      <PutAway putAway={putAway} />
    </div>
  )
}
