/** @jest-environment node */
import {
  cancelledText,
  COMPLETE,
  declinedText,
  incompleteText,
  linkText,
  NOT_SENT_TOO_LONG,
  notSentText,
  OPENED,
  unnamedLine,
} from './messages'
import type { Problem } from './types'

const PREFIX = 'https://www.feastplanner.app/from-assistant#r='
const LINK = `${PREFIX}${'A'.repeat(500)}`
const LONG_LINK = `${PREFIX}${'A'.repeat(3500)}`

// A link of exactly this many characters
const linkOf = (length: number) =>
  `${PREFIX}${'A'.repeat(length - PREFIX.length)}`

const LINK_RULES =
  'Give it as one Markdown link with the text "Open in Feast Planner". Copy the address exactly, every character: the whole recipe is inside it, so one changed or missing character breaks it. Never shorten it, split it or retype it from memory.'

const TOO_LONG =
  'This recipe is too long to fit in a link. Write the whole recipe out in your reply as plain text: the title, servings, every ingredient with its amount, and the steps in order. Then tell the user to copy it and, in Feast Planner, choose Add a recipe, then Your AI assistant.'

const TEXT_LINK = `Give the user this link. ${LINK_RULES}\n\n${LINK}\n\nThen tell them in one short sentence that it opens the recipe for them to check and save, and that they may be asked to sign in. In a voice chat, don't read the link aloud; say it's in the chat. If they say it didn't work, call send_to_feast_planner again.`

const problems: Problem[] = [
  { code: 'no-title', line: 'No title. Ask the user what the dish is called.' },
  {
    code: 'no-servings',
    line: 'No servings. Ask the user how many people it serves.',
  },
]

describe('server/recipe-connector/messages', () => {
  it.each([
    [1, '1 ingredient has an amount but no name. Ask the user what it is.'],
    [
      3,
      '3 ingredients have an amount but no name. Ask the user what they are.',
    ],
  ])('says how many ingredients have no name: %i', (count, line) => {
    expect(unnamedLine(count)).toBe(line)
  })

  it('lists what check_recipe found missing', () => {
    expect(incompleteText(problems)).toBe(
      "Not complete yet. Ask the user about each of these, a question or two at a time, then call check_recipe again with the whole recipe. Don't fill any in yourself.\n- No title. Ask the user what the dish is called.\n- No servings. Ask the user how many people it serves.",
    )
  })

  it('says when a recipe is complete', () => {
    expect(COMPLETE).toBe(
      "Complete: Feast Planner can take this recipe. If you wrote any amount, serving count, time or temperature the user didn't say, ask them about it now. Then call send_to_feast_planner with the same recipe.",
    )
  })

  it('lists what stopped a recipe being sent', () => {
    expect(notSentText(problems)).toBe(
      "Not sent: the recipe isn't complete. Ask the user about each of these, then call check_recipe again with the whole recipe. Don't fill any in yourself.\n- No title. Ask the user what the dish is called.\n- No servings. Ask the user how many people it serves.",
    )
  })

  it('refuses a recipe too long for any link', () => {
    expect(NOT_SENT_TOO_LONG).toBe(`Not sent: ${TOO_LONG}`)
  })

  it('gives a link to copy, or the paste steps when it’s too long', () => {
    expect(linkText(LINK)).toBe(TEXT_LINK)
    expect(linkText(LONG_LINK)).toBe(TOO_LONG)
  })

  it.each([
    [3500, true],
    [3501, false],
  ])('gives a link of %i characters to copy: %s', (length, copied) => {
    const link = linkOf(length)

    for (const text of [
      linkText(link),
      declinedText(link),
      cancelledText(link),
    ]) {
      expect(text.includes(link)).toBe(copied)
      expect(text.includes(TOO_LONG)).toBe(!copied)
    }
  })

  it('says the person chose to open the card', () => {
    expect(OPENED).toBe(
      "The user chose to open the recipe in Feast Planner. Tell them in one short sentence to check it there and tap Save. If they say it didn't open, call send_to_feast_planner again.",
    )
  })

  it('offers the link when the person declined the card', () => {
    expect(declinedText(LINK)).toBe(
      `The user chose not to open the card.\n\n${TEXT_LINK}`,
    )
    expect(declinedText(LONG_LINK)).toBe(
      `The user chose not to open the card.\n\n${TOO_LONG}`,
    )
  })

  it('offers the link in case the card closed unopened', () => {
    expect(cancelledText(LINK)).toBe(
      `The card closed before the user answered, so the recipe may already be open in Feast Planner. Tell the user in one short sentence that if it didn't open, they can use this link. ${LINK_RULES}\n\n${LINK}\n\nIn a voice chat, don't read the link aloud; say it's in the chat.`,
    )
    expect(cancelledText(LONG_LINK)).toBe(
      `The card closed before the user answered, so the recipe may already be open in Feast Planner. ${TOO_LONG}`,
    )
  })
})
