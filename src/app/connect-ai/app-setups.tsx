import { ChevronDown } from 'lucide-react'
import { HEADING, STEPS, TIPS } from './styles'
import { buttonStyles } from '@/components/common/button'
import { SITE_URL } from '@/constants'
import type { SetupProps } from './types'

const CONNECTOR_ADDRESS = `${SITE_URL}/api/mcp`

// Opens Claude's form to add a custom connector, filled in. Written with
// encodeURIComponent, as Claude's own link is: URLSearchParams would write
// the name's space as +
const ADD_TO_CLAUDE = `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=${encodeURIComponent('Feast Planner')}&connectorUrl=${encodeURIComponent(CONNECTOR_ADDRESS)}`

const SMALL_PRINT = `${TIPS} text-sm text-text-secondary`

// One app's steps, folded away under its name until it's opened. The app
// hides summaries' own markers, so the chevron shows it opens
function Setup({ title, note, open = false, children }: Readonly<SetupProps>) {
  return (
    <details
      open={open}
      className='group rounded-2xl border border-border-light bg-card shadow-card'
    >
      <summary className='flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-2xl px-5 py-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'>
        <span>
          <span className='text-lg font-semibold text-text-primary'>
            {title}
          </span>
          <span className='text-sm text-text-secondary'>{` · ${note}`}</span>
        </span>
        <ChevronDown
          aria-hidden
          className='size-5 shrink-0 text-text-secondary transition-transform group-open:rotate-180'
        />
      </summary>
      <div className='flex flex-col gap-4 px-5 pb-5'>{children}</div>
    </details>
  )
}

// The address to paste, all selected with one click, as it's only needed
// on a computer
const ConnectorAddress = () => (
  <code className='block rounded-xl border border-border-light bg-paper px-4 py-3 text-sm break-all text-text-primary select-all'>
    {CONNECTOR_ADDRESS}
  </code>
)

/** How to add Feast Planner's recipe checker to Claude or ChatGPT. */
export function AppSetups() {
  return (
    <section aria-labelledby='set-up' className='flex flex-col gap-4'>
      <h2 id='set-up' className={HEADING}>
        Set it up once
      </h2>

      <Setup title='Claude' note='Free and paid plans' open>
        <div>
          <a
            href={ADD_TO_CLAUDE}
            target='_blank'
            rel='noreferrer'
            className={buttonStyles({ size: 'lg' })}
          >
            Add to Claude
          </a>
        </div>
        <ol className={STEPS}>
          <li>
            Tap <b>Add to Claude</b>. Sign in to Claude if it asks.
          </li>
          <li>
            Claude shows Feast Planner and its address. Tap <b>Add</b>.
          </li>
          <li>
            If you see <b>Connect</b>, tap it.
          </li>
        </ol>
        <ul className={SMALL_PRINT}>
          <li>
            Easiest on a computer. After that it works in the Claude phone app
            too, from the next time you sign in there.
          </li>
          <li>
            The free plan allows one custom connector. Remove any other one
            first.
          </li>
          <li>On a work or school Claude account, your admin has to add it.</li>
        </ul>
        <p>
          Button didn’t work? In Claude’s connector settings, add a custom
          connector. Name it Feast Planner and use this address:
        </p>
        <ConnectorAddress />
      </Setup>

      <Setup title='ChatGPT' note='Some paid plans, on the website'>
        <p>
          Only on chatgpt.com on a computer, and only on plans that let you add
          your own apps. If you don’t see these options, use copy and paste
          instead (at the bottom of this page).
        </p>
        <ol className={STEPS}>
          <li>
            Open <b>Plugins</b> and select <b>+</b>.
          </li>
          <li>
            Choose <b>Add custom MCP server</b>.
          </li>
          <li>
            Name it <b>Feast Planner</b> and paste the address below as the URL.
          </li>
          <li>
            Choose <b>No authentication</b>, then tick{' '}
            <b>I understand and want to continue</b>.
          </li>
          <li>
            Select <b>Create</b>, then <b>Install</b>.
          </li>
        </ol>
        <ConnectorAddress />
        <p>
          Then type <b>@Feast Planner</b> in each message about a recipe.
        </p>
      </Setup>
    </section>
  )
}
