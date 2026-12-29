import { createRef } from 'react'
import { render, screen } from '@testing-library/react'
import { WhatYouCanMake } from './what-you-can-make'
import { useModals } from '@/hooks/use-modals'
import type { SuggestionsState } from './types'

jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))

beforeEach(() => {
  jest
    .mocked(useModals)
    .mockReturnValue({ openModal: jest.fn(), closeModal: jest.fn() })
})

// Its recipes, with new ideas under them, are tested with the pantry page
describe('components/pantry/what-you-can-make', () => {
  it.each<[SuggestionsState, boolean]>([
    ['none', true],
    ['empty', false],
    ['loading', false],
    ['offline', false],
    ['error', false],
    ['no-recipes', false],
  ])(
    'in the %p state, offers new ideas from the person’s own AI: %p',
    (state, offered) => {
      render(
        <WhatYouCanMake
          state={state}
          groups={[]}
          notes={[]}
          ideas={{
            prompt: 'Recipe helper for Feast Planner',
            onSaved: jest.fn(),
          }}
          household={false}
          headingRef={createRef()}
          onRetry={jest.fn()}
          onHaveIt={jest.fn()}
          onSay={jest.fn()}
        />,
      )

      expect(
        screen.queryByRole('region', { name: 'Want new ideas?' }) !== null,
      ).toBe(offered)
    },
  )
})
