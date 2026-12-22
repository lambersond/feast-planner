import { HEADING, STEPS, TIPS } from './styles'
import type { TipsSectionProps } from './types'

function TipsSection({ id, title, children }: Readonly<TipsSectionProps>) {
  return (
    <section aria-labelledby={id} className='flex flex-col gap-3'>
      <h2 id={id} className={HEADING}>
        {title}
      </h2>
      {children}
    </section>
  )
}

/**
 * How the first recipe goes once an AI app has Feast Planner, with what's
 * different on a phone and when talking to it.
 */
export function FirstRecipeTips() {
  return (
    <>
      <TipsSection id='first-recipe' title='Your first recipe'>
        <ol className={STEPS}>
          <li>
            Start a new chat and say: “Help me add my chili to Feast Planner.”
            Then tell it the recipe.
          </li>
          <li>
            If your AI asks to use Feast Planner, choose <b>Always allow</b> if
            it’s offered.
          </li>
          <li>Answer its questions, like how many it serves.</li>
          <li>
            Tap <b>Open</b> on the card, or the <b>Open in Feast Planner</b>{' '}
            link.
          </li>
          <li>
            Check the recipe and tap <b>Save</b>.
          </li>
        </ol>
      </TipsSection>

      <TipsSection id='on-a-phone' title='On a phone'>
        <ul className={TIPS}>
          <li>
            The link opens in a browser, not the Feast Planner app, so you may
            need to sign in there.
          </li>
          <li>
            If Google won’t sign you in, go back to the recipe page and choose{' '}
            <b>Open in Safari</b> or <b>Open in Chrome</b> from the menu. Your
            recipe comes too.
          </li>
          <li>
            If it asks, tap the link in your chat again after you sign in.
          </li>
        </ul>
      </TipsSection>

      <TipsSection id='talking' title='Talking instead of typing'>
        <ul className={TIPS}>
          <li>
            Do one typed recipe first and choose <b>Always allow</b>. You may
            not be able to say yes out loud. If it asks anyway, allow it on the
            screen.
          </li>
          <li>
            Your AI is told not to read the link aloud. Find it in the chat when
            you’re done.
          </li>
        </ul>
      </TipsSection>
    </>
  )
}
