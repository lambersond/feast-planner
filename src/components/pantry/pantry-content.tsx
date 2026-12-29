import { useRef, useState } from 'react'
import { ChevronLeft, Package, Receipt } from 'lucide-react'
import Link from 'next/link'
import { AddToPantry } from './add-to-pantry'
import { CheckThese } from './check-these'
import { DatesPanel } from './dates'
import { PantryList } from './pantry-list'
import { PantryTabs } from './pantry-tabs'
import { ReceiptImport, useReceiptPanel } from './receipt'
import { SoonCard } from './soon-card'
import { useBackLink } from './use-back-link'
import { usePantry } from './use-pantry'
import { usePantrySuggestions } from './use-pantry-suggestions'
import { usePantryTabs } from './use-pantry-tabs'
import { WhatYouCanMake } from './what-you-can-make'
import { Alert, Button, LogoLoader, PinnedStatus } from '@/components/common'
import type { PantryItem } from '@/schemas/types'

/**
 * The things the person has at home, their household's when they're in
 * one, which their shopping list leaves off: checking what meals used,
 * what to use soon, adding them, typed, said or from a receipt, their
 * dates, and taking them out once they're used up; and beside them, or in
 * a second tab on a phone, what they can make with them.
 */
export function PantryContent() {
  const {
    today,
    loading,
    notLoaded,
    items,
    scope,
    checking,
    sharedWith,
    status,
    addError,
    pinned,
    link,
    error,
    undoing,
    refs,
    add,
    clearAddStatus,
    save,
    haveIt,
    say,
    remove,
    takeOut,
    undo,
    stillHave,
    setAlways,
    setDates,
  } = usePantry()
  const back = useBackLink()
  const suggestions = usePantrySuggestions(items, today)
  const { tabs, headingRef: makeHeadingRef } = usePantryTabs(
    items !== undefined,
  )
  // Where focus goes once the Check these card goes
  const headingRef = useRef<HTMLHeadingElement>(null)
  const receipt = useReceiptPanel(refs.field)
  // What the dates panel is open for
  const [datesFor, setDatesFor] = useState<PantryItem>()

  if (loading) return <LogoLoader />

  return (
    <div className='flex w-full max-w-2xl flex-col gap-6 pt-2 md:pt-6 lg:max-w-5xl'>
      <header className='flex flex-col items-start gap-1'>
        <Link
          href={back.href}
          className='-ml-1 inline-flex min-h-11 items-center gap-1 rounded-lg pr-2 font-semibold text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
        >
          <ChevronLeft aria-hidden className='size-5' />
          {back.label}
        </Link>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className='font-display text-3xl outline-none'
        >
          Pantry
        </h1>
        <p className='text-text-secondary'>
          Things you have at home. Your shopping list leaves these off, so you
          don’t buy them twice.
        </p>
        {/* A household's name can be long without a space */}
        {sharedWith && (
          <p className='text-text-secondary wrap-anywhere'>{sharedWith}</p>
        )}
      </header>

      {notLoaded && <Alert tone='error'>{notLoaded}</Alert>}

      {items && (
        <PantryTabs
          tabs={tabs}
          pantry={
            <>
              {checking.length > 0 && (
                <CheckThese
                  items={checking}
                  today={today}
                  headingRef={headingRef}
                  onStillHave={stillHave}
                  onUsedUp={takeOut}
                  onAlways={setAlways}
                />
              )}

              {suggestions.soon.length > 0 && (
                <SoonCard rows={suggestions.soon} onSay={say} />
              )}

              <AddToPantry
                fieldRef={refs.field}
                status={status}
                error={addError}
                onAdd={add}
                onDictate={clearAddStatus}
              />
              <Button
                ref={receipt.buttonRef}
                variant='secondary'
                icon={Receipt}
                onClick={receipt.show}
              >
                Add from a receipt
              </Button>

              {items.length === 0 ? (
                <div className='flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border-dark px-6 py-12 text-center'>
                  <Package className='size-12 text-text-tertiary' />
                  <div>
                    <h2 className='text-xl font-semibold'>Nothing here yet.</h2>
                    <p className='mt-1 max-w-sm text-text-secondary'>
                      Add what you have at home, and your shopping list will
                      leave it off.
                    </p>
                  </div>
                </div>
              ) : (
                <PantryList
                  items={items}
                  today={today}
                  listRef={refs.list}
                  onUsedUp={remove}
                  onAlways={setAlways}
                  onDates={setDatesFor}
                />
              )}
            </>
          }
          make={
            <WhatYouCanMake
              state={suggestions.state}
              groups={suggestions.groups}
              notes={suggestions.notes}
              ideas={suggestions.ideas}
              household={scope === 'household'}
              headingRef={makeHeadingRef}
              onRetry={suggestions.retry}
              onHaveIt={haveIt}
              onSay={say}
            />
          }
        />
      )}

      {/* What was taken out, with Undo, what Have it and Plan it did, and
          why a change couldn't be made: in sight wherever the row or card
          was, across both columns */}
      <PinnedStatus
        message={pinned}
        link={link}
        undoing={undoing}
        onUndo={undo}
        error={error}
      />

      {/* Only while it's open, so closing it throws its photos and ticks
          away, and a read on its way with them. It says itself why its
          add failed. */}
      {receipt.open && (
        <ReceiptImport
          onAdd={save}
          onClose={receipt.close}
          onTypeThemIn={receipt.typeThemIn}
        />
      )}

      {/* Only while it's open, so closing it throws the dates picked away */}
      {datesFor && (
        <DatesPanel
          item={datesFor}
          today={today}
          onSave={setDates}
          onClose={() => setDatesFor(undefined)}
        />
      )}
    </div>
  )
}
