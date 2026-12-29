/** @jest-environment node */
import { pantryIdeasPrompt } from '@/components/pantry/utils'
import { toImported } from '@/components/recipe/recipe-import/paste-reader/messages'
import { readPastedRecipe } from '@/components/recipe/recipe-import/paste-reader/read-pasted-recipe'
import { COPY_LINE } from '@/constants/assistant-format'
import type { PantryItem } from '@/schemas/types'

// The pantry's ideas prompt, through the person's own AI, back to the paste
// reader: a whole chat pasted back, the prompt and all, reads as the recipe
// the AI wrote in the format, labelled "ai drafted", as an answer to the
// recipe prompt is

// Monday, December 28, 2026
const TODAY = '2026-12-28'

const stored = (name: string, more: Partial<PantryItem> = {}): PantryItem => ({
  id: name.length,
  name,
  key: name.toLowerCase(),
  match: name.toLowerCase(),
  seenOn: '2026-12-01',
  ...more,
})

const PANTRY = [
  stored('Butter', { always: true }),
  stored('Eggs'),
  stored('Feta', { expiresOn: '2026-12-31' }),
  stored('Salt', { always: true }),
  stored('Spinach', { expiresOn: '2026-12-27' }),
]

// What the AI writes once the person picks an idea and says how many
const ANSWER = `${COPY_LINE}

Feast Planner recipe v1
Title: Spinach and Feta Frittata
Description: Eggs, spinach and feta baked in one pan.
Servings: 2
Prep time: 10 minutes
Cook time: 15 minutes
Labels: dinner

Ingredients:
- 4 large eggs
- 1 cup spinach, chopped
- 1/4 cup feta, crumbled
- 1 tbsp butter
- salt, to taste

Steps:
1. Heat the oven to 400°F.
2. Melt the butter in an 8-inch ovenproof skillet over medium heat and cook the spinach until wilted, about 2 minutes.
3. Beat the eggs with the salt, pour them over the spinach and scatter the feta on top.
4. Bake for 12 minutes, until set.

End of recipe`

// The whole chat, copied from the assistant's page
const CHAT = `You said:
${pantryIdeasPrompt(PANTRY, TODAY)}

ChatGPT said:
Here are a few ideas:

1. Spinach and Feta Frittata: eggs, spinach and feta baked in one pan. You'd need nothing more.
2. Feta Scrambled Eggs: soft eggs with feta and spinach. You'd need nothing more.
3. Spanakopita Hand Pies: spinach and feta in flaky pastry. You'd need phyllo dough.

Which one would you like?

You said:
The frittata, for 2

ChatGPT said:
${ANSWER}`

describe('pasting back what the pantry’s ideas prompt led to', () => {
  it('reads a whole chat as the recipe the AI wrote, leaving the prompt out, labelled ai drafted', () => {
    const reading = readPastedRecipe(CHAT)

    expect(reading).toEqual(readPastedRecipe(ANSWER))
    if (reading.kind !== 'recipe') throw new Error(`Read ${reading.kind}`)
    expect(reading).toMatchObject({
      usedFormat: true,
      warnings: [],
      missingAmounts: [],
      recipe: { title: 'Spinach and Feta Frittata', servings: 2 },
    })
    expect(toImported(reading)).toMatchObject({
      recipe: { tags: ['ai drafted', 'dinner'] },
      readFrom: 'assistant',
    })
  })
})
