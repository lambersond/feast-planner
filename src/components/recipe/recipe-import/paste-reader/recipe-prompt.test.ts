import { createHash } from 'node:crypto'
import {
  COPY_LINE,
  EXAMPLE_INTRO,
  FORMAT_END,
  FORMAT_START,
  PROMPT_FIRST,
  PROMPT_LAST,
} from './constants'
import { readPastedRecipe } from './read-pasted-recipe'
import { RECIPE_PROMPT } from './recipe-prompt'
import { SOFT_BREAK_COPY } from './samples'
import { UNIT_WORDS } from '@/constants/units'

// The prompt's example of the format, as an assistant would answer with it
const exampleStart = RECIPE_PROMPT.indexOf(FORMAT_START)
const EXAMPLE = RECIPE_PROMPT.slice(
  exampleStart,
  RECIPE_PROMPT.indexOf(`\n${FORMAT_END}\n`, exampleStart) +
    FORMAT_END.length +
    1,
)

// The prompt's SHA-256 as it was before its marker lines and example were
// shared with the pantry's ideas prompt
const PROMPT_SHA256 =
  'a845c90e406eeb184e3646b5a166a63955e480f52df5e256091facc3342616ee'

describe('RECIPE_PROMPT', () => {
  it('stays the same, byte for byte, as people paste it into their assistant', () => {
    expect(createHash('sha256').update(RECIPE_PROMPT).digest('hex')).toBe(
      PROMPT_SHA256,
    )
  })

  it.each(Object.keys(UNIT_WORDS))('names the unit %p', unit => {
    expect(RECIPE_PROMPT).toMatch(new RegExp(`[ :]${unit}[,.]`))
  })

  it('starts and ends with its markers, and names the others', () => {
    expect(RECIPE_PROMPT.startsWith(`${PROMPT_FIRST}\n`)).toBe(true)
    expect(RECIPE_PROMPT.endsWith(`\n${PROMPT_LAST}`)).toBe(true)
    for (const marker of [EXAMPLE_INTRO, FORMAT_START, FORMAT_END, COPY_LINE]) {
      expect(RECIPE_PROMPT).toContain(marker)
    }
  })

  it('has an example that reads cleanly', () => {
    expect(readPastedRecipe(`${COPY_LINE}\n\n${EXAMPLE}`)).toMatchObject({
      kind: 'recipe',
      warnings: [],
      missingAmounts: [],
      usedFormat: true,
    })
  })

  it('has an example that reads the same once rendered and copied (A2)', () => {
    expect(readPastedRecipe(SOFT_BREAK_COPY)).toEqual(readPastedRecipe(EXAMPLE))
  })
})
