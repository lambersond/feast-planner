import { partLabelId } from './utils'
import { Alert } from '@/components/common'
import { panelId } from '@/components/common/segmented-tabs'
import type { PartPanelProps } from './types'

/**
 * What a tab of the form shows, with the import's notes about its part at
 * the top. It stays on the page while another tab's shown, hidden, so what's
 * typed in it and its lists stay as they were. Tab moves from the tab into
 * it, reading its notes first; they're not read out again as it's shown.
 */
export function PartPanel({
  id,
  part,
  shown,
  notes,
  children,
}: Readonly<PartPanelProps>) {
  return (
    <div
      role='tabpanel'
      id={panelId(id, part)}
      aria-labelledby={partLabelId(id, part)}
      hidden={!shown}
      tabIndex={0}
      className='flex flex-col gap-6 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
    >
      {notes.length > 0 && (
        <Alert tone='info' live={false}>
          {notes.map(text => (
            <p key={text}>{text}</p>
          ))}
        </Alert>
      )}
      {children}
    </div>
  )
}
