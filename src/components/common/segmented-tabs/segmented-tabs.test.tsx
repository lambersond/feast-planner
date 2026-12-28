import { createRef, useState } from 'react'
import { act, fireEvent, render, screen, useUser } from '@test-utils'
import { SegmentedTabs } from './segmented-tabs'
import type { SegmentedTabsHandle, SegmentedTabsProps } from './types'

const PARTS = ['details', 'ingredients', 'steps']
const LABELS = {
  details: 'Details',
  ingredients: 'Ingredients',
  steps: 'Steps',
}

// Tabs that choose as they're told to, as a page's do
function Parts(props: Readonly<Partial<SegmentedTabsProps<string>>>) {
  const [chosen, setChosen] = useState('details')
  return (
    <SegmentedTabs
      label='Parts of the recipe'
      id='parts'
      tabs={PARTS}
      labels={LABELS}
      {...props}
      chosen={chosen}
      onChoose={setChosen}
    />
  )
}

const tab = (name: string | RegExp) => screen.getByRole('tab', { name })

// The tab is chosen, focused and the only stop for Tab
function expectChosenAndFocused(name: string) {
  expect(tab(name)).toHaveFocus()
  expect(screen.getAllByRole('tab', { selected: true })).toEqual([tab(name)])
  const stops = screen.getAllByRole('tab').filter(each => each.tabIndex === 0)
  expect(stops).toEqual([tab(name)])
}

describe('components/common/segmented-tabs', () => {
  it('names the bar, and has each tab control its panel', () => {
    render(<Parts />)

    expect(
      screen.getByRole('tablist', { name: 'Parts of the recipe' }),
    ).toBeInTheDocument()
    expect(tab('Steps')).toHaveAttribute('id', 'parts-steps-tab')
    expect(tab('Steps')).toHaveAttribute('aria-controls', 'parts-steps')
    expect(tab('Steps')).not.toHaveAttribute('aria-describedby')
  })

  it('gives each tab an equal share of one row, however many there are', () => {
    render(<Parts />)

    // A column for each, not a set number, so three fit as well as two
    expect(screen.getByRole('tablist')).toHaveClass(
      'grid-flow-col',
      'auto-cols-fr',
    )
  })

  it('has only the chosen tab in the tab order', async () => {
    const { user } = useUser(<Parts />)

    expect(tab('Details')).toHaveAttribute('tabindex', '0')
    expect(tab('Ingredients')).toHaveAttribute('tabindex', '-1')
    expect(tab('Steps')).toHaveAttribute('tabindex', '-1')

    await user.tab()
    expect(tab('Details')).toHaveFocus()
    await user.tab()
    expect(document.body).toHaveFocus()
  })

  it('chooses and focuses a tab with the arrow keys, Home and End', async () => {
    const { user } = useUser(<Parts />)
    await user.tab()

    await user.keyboard('{ArrowRight}')
    expectChosenAndFocused('Ingredients')
    // Round from the start; tab-keys.test.ts has every move
    await user.keyboard('{ArrowLeft}{ArrowLeft}')
    expectChosenAndFocused('Steps')
    await user.keyboard('{Home}')
    expectChosenAndFocused('Details')

    // A key it moves with doesn't scroll the page too; other keys still act
    expect(fireEvent.keyDown(tab('Details'), { key: 'Enter' })).toBe(true)
    expect(fireEvent.keyDown(tab('Details'), { key: 'End' })).toBe(false)
    expectChosenAndFocused('Steps')
  })

  it('reads a label with more than text, and what describes every tab', () => {
    render(
      <>
        <p id='check'>Check the Steps tab.</p>
        <Parts
          labels={{
            ...LABELS,
            steps: (
              <>
                Steps<span aria-hidden>•</span>
                <span className='sr-only'>, check this</span>
              </>
            ),
          }}
          describedBy='check'
        />
      </>,
    )

    // Named by its words, not the dot; jsdom puts a space between the parts
    const steps = tab(/^Steps ?, check this$/)
    expect(steps).toHaveTextContent('Steps•, check this')
    expect(steps).toHaveAccessibleDescription('Check the Steps tab.')
    expect(tab('Details')).toHaveAccessibleDescription('Check the Steps tab.')
  })

  it('lets the caller focus the chosen tab', async () => {
    const tabs = createRef<SegmentedTabsHandle>()
    const { user } = useUser(<Parts ref={tabs} />)

    act(() => tabs.current?.focus())
    expect(tab('Details')).toHaveFocus()

    // Once another's chosen, and the focus has gone on
    await user.click(tab('Steps'))
    await user.tab()
    act(() => tabs.current?.focus())
    expect(tab('Steps')).toHaveFocus()
  })
})
