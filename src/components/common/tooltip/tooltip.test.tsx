import { act, render, useUser } from '@test-utils'
import { Tooltip } from './tooltip'

describe('components/common/tooltip', () => {
  it('should match the snapshot', () => {
    expect(
      render(<Tooltip title='title'>Hover</Tooltip>).asFragment(),
    ).toMatchSnapshot()
  })

  it('should show the title on hover - asChild component', async () => {
    const { user, getByText, findByRole, queryByRole } = useUser(
      <Tooltip title='title' asChild>
        <p>Hover</p>
      </Tooltip>,
    )

    // asChild uses the child as the trigger instead of wrapping it in a button
    expect(queryByRole('button')).toBeNull()

    await user.hover(getByText('Hover'))

    // The tooltip opens after a hover delay, so wait for it
    expect(await findByRole('tooltip')).toHaveTextContent('title')
  })

  it('should show the title on hover - text child', async () => {
    const { user, getByRole, findByRole } = useUser(
      <Tooltip title='title'>Hover</Tooltip>,
    )

    await user.hover(getByRole('button', { name: 'Hover' }))

    // The tooltip opens after a hover delay, so wait for it
    expect(await findByRole('tooltip')).toHaveTextContent('title')
  })

  // Printed while it's open, the page prints without it over it
  it('stays off paper', async () => {
    const { user, getByRole, findByRole } = useUser(
      <Tooltip title='title'>Hover</Tooltip>,
    )

    await user.hover(getByRole('button', { name: 'Hover' }))

    expect(await findByRole('tooltip')).toHaveClass('print:hidden')
  })
})

describe('components/common/tooltip, opened on click', () => {
  const toggletip = () =>
    useUser(
      <>
        <Tooltip title='Why' openOnClick asChild>
          <button type='button'>Lock</button>
        </Tooltip>
        <p>Elsewhere</p>
      </>,
    )

  it('opens on a click, and closes on another or one elsewhere', async () => {
    const { user, getByRole, getByText, queryByRole } = toggletip()
    const button = getByRole('button', { name: 'Lock' })

    await user.click(button)
    expect(getByRole('tooltip')).toHaveTextContent('Why')
    expect(button).toHaveAccessibleDescription('Why')

    await user.click(button)
    expect(queryByRole('tooltip')).toBeNull()

    await user.click(button)
    await user.click(getByText('Elsewhere'))
    expect(queryByRole('tooltip')).toBeNull()
  })

  it('opens on a tap, and closes on another', async () => {
    const { user, getByRole, queryByRole } = toggletip()
    const button = getByRole('button', { name: 'Lock' })

    await user.pointer({ keys: '[TouchA]', target: button })
    expect(getByRole('tooltip')).toHaveTextContent('Why')
    // A while later, past the hover delay, as a tap hovers too
    await act(() => new Promise(resolve => setTimeout(resolve, 300)))

    await user.pointer({ keys: '[TouchA]', target: button })
    expect(queryByRole('tooltip')).toBeNull()
  })

  it('opens on Enter or Space, not on focus alone, and closes on Escape', async () => {
    const { user, getByRole, queryByRole } = toggletip()

    await user.tab()
    expect(getByRole('button', { name: 'Lock' })).toHaveFocus()
    expect(queryByRole('tooltip')).toBeNull()

    await user.keyboard('{Enter}')
    expect(getByRole('tooltip')).toHaveTextContent('Why')
    await user.keyboard(' ')
    expect(queryByRole('tooltip')).toBeNull()

    await user.keyboard(' ')
    expect(getByRole('tooltip')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(queryByRole('tooltip')).toBeNull()
  })

  it('takes Escape before anything else on the page, such as the modal it’s in', async () => {
    // Listening on the document, as a modal does
    const onKeyDown = jest.fn()
    document.addEventListener('keydown', onKeyDown)
    const { user, getByRole, queryByRole } = toggletip()
    const button = getByRole('button', { name: 'Lock' })

    await user.click(button)
    // Where focus is after a click in Safari, which doesn't focus buttons
    act(() => button.blur())
    await user.keyboard('{Escape}')

    expect(queryByRole('tooltip')).toBeNull()
    expect(onKeyDown).not.toHaveBeenCalled()
    document.removeEventListener('keydown', onKeyDown)
  })
})
