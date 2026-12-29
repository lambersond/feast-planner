import clsx from 'clsx'
import { PART_LABELS, PARTS } from './constants'
import { checkLine, partLabelId } from './utils'
import { SegmentedTabs } from '@/components/common/segmented-tabs'
import type { PartTabsProps } from './types'
import type { RecipePart } from '../utils/types'

/**
 * The form's tabs, one for each part of the recipe, held above what
 * scrolls. A tab with something to check has a dot, and a line under the
 * tabs says which, so the dot isn't the only sign. While the line shows, it
 * describes each tab, and each tab with a dot says ", check this".
 */
export function PartTabs({
  id,
  chosen,
  onChoose,
  toCheck,
  ref,
}: Readonly<PartTabsProps>) {
  const lineId = `${id}-check`
  const checking = toCheck.length > 0

  // Its panel is named by the words alone (partLabelId), not the dot
  const label = (part: RecipePart) => (
    <span className='inline-flex items-center gap-1.5'>
      <span id={partLabelId(id, part)}>{PART_LABELS[part]}</span>
      {toCheck.includes(part) && (
        <>
          <span
            aria-hidden
            className={clsx(
              'size-2 shrink-0 rounded-full',
              part === chosen ? 'bg-current' : 'bg-primary',
            )}
          />
          <span className='sr-only'>, check this</span>
        </>
      )}
    </span>
  )

  return (
    <div className='shrink-0 px-3 pt-1 pb-2'>
      <SegmentedTabs
        ref={ref}
        label='Parts of the recipe'
        id={id}
        tabs={PARTS}
        labels={{
          details: label('details'),
          ingredients: label('ingredients'),
          steps: label('steps'),
        }}
        chosen={chosen}
        onChoose={onChoose}
        describedBy={checking ? lineId : undefined}
      />
      {checking && (
        <p
          id={lineId}
          className='mt-2 flex items-center gap-2 text-sm text-text-secondary'
        >
          <span
            aria-hidden
            className='size-2 shrink-0 rounded-full bg-primary'
          />
          {checkLine(toCheck)}
        </p>
      )}
    </div>
  )
}
