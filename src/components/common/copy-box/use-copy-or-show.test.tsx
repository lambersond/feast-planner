import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Button } from '../button'
import { CopyBox } from './copy-box'
import { useCopyOrShow } from './use-copy-or-show'

const TEXT = `Recipe helper for Feast Planner

End of Feast Planner instructions`

// A copy button and the disclosure that shows the text, as its users have them
function CopyOrShow() {
  const { copy, shown, onToggle, boxRef } = useCopyOrShow(TEXT)
  return (
    <>
      <Button onClick={copy}>Copy</Button>
      <details open={shown} onToggle={onToggle}>
        <summary>Show it</summary>
        <CopyBox ref={boxRef} name='text' label='Text to copy' text={TEXT} />
      </details>
    </>
  )
}

describe('components/common/copy-box/use-copy-or-show', () => {
  it('shows the text to copy by hand, focused and all selected, when the browser won’t copy it', async () => {
    const user = userEvent.setup()
    jest
      .spyOn(navigator.clipboard, 'writeText')
      .mockRejectedValue(new Error('Not allowed'))
    render(<CopyOrShow />)

    await user.click(screen.getByRole('button', { name: 'Copy' }))

    const box = screen.getByRole<HTMLTextAreaElement>('textbox', {
      name: 'Text to copy',
    })
    expect(box.closest('details')).toHaveAttribute('open')
    expect(box).toHaveFocus()
    expect([box.selectionStart, box.selectionEnd]).toEqual([0, TEXT.length])
  })
})
