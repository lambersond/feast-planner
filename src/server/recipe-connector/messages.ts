import { MAX_NAMES, NAME_LENGTH } from './constants'
import { ASSISTANT_LINK } from '@/constants'
import type { Problem } from './types'

// Every line the recipe checker says to the assistant. They tell it what to
// ask the person, and never repeat the recipe's title, steps or description
// back, so text in a recipe can't turn into instructions

export const NO_TITLE = 'No title. Ask the user what the dish is called.'

export const NO_SERVINGS =
  'No servings. Ask the user how many people it serves.'

export const NO_INGREDIENTS =
  'No ingredients. Ask the user what goes into it, with an amount for each.'

export const NO_STEPS = "No steps. Ask the user how it's made, step by step."

/** What the card Claude shows says, above the link it opens. */
export const CARD_MESSAGE =
  'Open your recipe in Feast Planner to check it and save it.'

export const COMPLETE =
  "Complete: Feast Planner can take this recipe. If you wrote any amount, serving count, time or temperature the user didn't say, ask them about it now. Then call send_to_feast_planner with the same recipe."

export const OPENED =
  "The user chose to open the recipe in Feast Planner. Tell them in one short sentence to check it there and tap Save. If they say it didn't open, call send_to_feast_planner again."

const LINK_RULES =
  'Give it as one Markdown link with the text "Open in Feast Planner". Copy the address exactly, every character: the whole recipe is inside it, so one changed or missing character breaks it. Never shorten it, split it or retype it from memory.'

const TOO_LONG =
  'This recipe is too long to fit in a link. Write the whole recipe out in your reply as plain text: the title, servings, every ingredient with its amount, and the steps in order. Then tell the user to copy it and, in Feast Planner, choose Add a recipe, then Your AI assistant.'

export const NOT_SENT_TOO_LONG = `Not sent: ${TOO_LONG}`

const VOICE =
  "In a voice chat, don't read the link aloud; say it's in the chat."

const CARD_CLOSED =
  'The card closed before the user answered, so the recipe may already be open in Feast Planner.'

const fitsInText = (link: string) => link.length <= ASSISTANT_LINK.textMax

// A name as it's repeated to the assistant: on one line, without quotes,
// control characters or invisible ones (such as right-to-left marks), and
// cut short
function cleanName(name: string) {
  const clean = name
    .replaceAll(/[\p{Cc}\p{Cf}"\u201C\u201D]/gu, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim()
  const characters = [...clean]
  return characters.length > NAME_LENGTH
    ? `${characters.slice(0, NAME_LENGTH).join('').trimEnd()}…`
    : clean
}

/** Names in quotes, the first 10 and how many more. */
function namesList(names: string[]) {
  const quoted = names.slice(0, MAX_NAMES).map(name => `"${cleanName(name)}"`)
  const more = names.length - MAX_NAMES
  return more > 0 ? `${quoted.join(', ')}, and ${more} more` : quoted.join(', ')
}

export const unnamedLine = (count: number) =>
  count === 1
    ? '1 ingredient has an amount but no name. Ask the user what it is.'
    : `${count} ingredients have an amount but no name. Ask the user what they are.`

export const noAmountsLine = (names: string[]) =>
  `No amount for: ${namesList(names)}. Ask the user how much of each. Write "to taste" or "as needed" only if the user says so.`

const problemLines = (problems: Problem[]) =>
  problems.map(({ line }) => `- ${line}`).join('\n')

/** What check_recipe says of a recipe that isn't complete. */
export const incompleteText = (problems: Problem[]) =>
  `Not complete yet. Ask the user about each of these, a question or two at a time, then call check_recipe again with the whole recipe. Don't fill any in yourself.\n${problemLines(problems)}`

/** What send_to_feast_planner says of a recipe that isn't complete. */
export const notSentText = (problems: Problem[]) =>
  `Not sent: the recipe isn't complete. Ask the user about each of these, then call check_recipe again with the whole recipe. Don't fill any in yourself.\n${problemLines(problems)}`

/**
 * The link for the assistant to copy into its reply, or, when it's too long
 * to copy safely, how to hand the recipe over by pasting.
 */
export const linkText = (link: string) =>
  fitsInText(link)
    ? `Give the user this link. ${LINK_RULES}\n\n${link}\n\nThen tell them in one short sentence that it opens the recipe for them to check and save, and that they may be asked to sign in. ${VOICE} If they say it didn't work, call send_to_feast_planner again.`
    : TOO_LONG

/** What to do when the person chose not to open the card. */
export const declinedText = (link: string) =>
  `The user chose not to open the card.\n\n${linkText(link)}`

/**
 * What to do when the card closed without an answer: it closed, timed out or
 * failed to load, so the recipe may be open already.
 */
export const cancelledText = (link: string) =>
  fitsInText(link)
    ? `${CARD_CLOSED} Tell the user in one short sentence that if it didn't open, they can use this link. ${LINK_RULES}\n\n${link}\n\n${VOICE}`
    : `${CARD_CLOSED} ${TOO_LONG}`
