import { AI_DRAFTED_LABEL } from './constants'
import { SPLIT_WARNING } from '@/constants'
import { listOf } from '@/utils/list-of'
import { addTags } from '@/utils/tags'
import type { ImportedRecipe, ReadFrom } from '../types'
import type {
  MissingAmountsWords,
  NoticeWords,
  PasteNotice,
  PasteProblemCode,
  PasteWarning,
  PasteWarningCode,
  ProblemWords,
  RecipeReading,
} from './types'
import type { RecipePart } from '../../utils/types'

/** Said with "Copy recipe prompt", where a problem offers it. */
export const PROMPT_HINT =
  'If you didn’t start with our prompt, paste it into that chat first.'

// What a note to the assistant adds when its answer was in our format
const IN_FORMAT = ' in the Feast Planner format from my first message'

// Names shown in a sentence, past which the rest are counted
const MAX_NAMES = 5

type Problem = {
  title: string
  body: string
  /** The note, where `{F}` is replaced. */
  note?: string
  /** Whether "Copy recipe prompt" is offered, when the format wasn't used. */
  prompt: boolean
}

const PROBLEMS: Record<PasteProblemCode, Problem> = {
  'too-long': {
    title: 'That’s too much to read at once.',
    body: 'Copy just your assistant’s answer with the recipe in it, and paste it again.',
    prompt: false,
  },
  'chat-link': {
    title: 'That’s a link to the chat, not the recipe.',
    body: 'Open the chat, copy your assistant’s answer with the recipe in it, and paste that here.',
    prompt: false,
  },
  'still-asking': {
    title: 'Your assistant is still asking questions.',
    body: 'Answer them in your chat. When it has written the recipe out, copy that answer and paste it here.',
    prompt: true,
  },
  'pasted-prompt': {
    title: 'That’s the prompt, not a recipe yet.',
    body: 'Paste it into a chat with ChatGPT, Claude, Gemini or another assistant and answer its questions. Then copy its answer and paste it here.',
    prompt: false,
  },
  'line-too-long': {
    title: 'A step is too long to read.',
    body: 'Ask your assistant to write the method as numbered steps, one action each.',
    note: 'Please send the whole recipe again{F}, with the method as numbered steps, one action each.',
    prompt: false,
  },
  'no-recipe': {
    title: 'This doesn’t look like a recipe.',
    body: 'Copy your assistant’s answer that has the ingredients and steps. If it hasn’t written the recipe out yet, ask it to.',
    note: 'Please write out the whole recipe now{F}, with the ingredients and the steps.',
    prompt: true,
  },
  'no-ingredients': {
    title: 'No ingredients found.',
    body: 'Ask your assistant to list the ingredients, each with an amount.',
    note: 'Feast Planner couldn’t find the ingredients. Please send the whole recipe again{F}, with each ingredient and its amount on its own line under "Ingredients:".',
    prompt: true,
  },
  'no-steps': {
    title: 'No steps found.',
    body: 'Ask your assistant for the method.',
    note: 'Feast Planner couldn’t find the steps. Please send the whole recipe again{F}, with numbered steps under "Steps:".',
    prompt: true,
  },
  'too-many-ingredients': {
    title: 'That’s more than 200 ingredients.',
    body: 'Paste one recipe at a time.',
    prompt: false,
  },
  'too-many-steps': {
    title: 'That’s more than 100 steps.',
    body: 'Paste one recipe at a time.',
    prompt: false,
  },
}

const withFormat = (note: string, usedFormat: boolean) =>
  note.replace('{F}', usedFormat ? IN_FORMAT : '')

/**
 * What a hard problem says: its title and body, a note to copy for the
 * assistant, when one helps, and whether to offer the recipe prompt, which
 * only helps when the answer wasn't in our format (§4.2).
 */
export function problemWords(
  code: PasteProblemCode,
  usedFormat: boolean,
): ProblemWords {
  const { title, body, note, prompt } = PROBLEMS[code]
  return {
    title,
    body,
    note: note && withFormat(note, usedFormat),
    offersPrompt: prompt && !usedFormat,
  }
}

/** Names as a list, the first 5 and how many more: "salt, lime, and 3 more". */
export function namesList(names: string[]) {
  const shown =
    names.length > MAX_NAMES
      ? [...names.slice(0, MAX_NAMES), `${names.length - MAX_NAMES} more`]
      : names
  return listOf(shown)
}

/**
 * What the stop for missing amounts says, and the note for the assistant,
 * which names every ingredient (§4.3).
 */
export function missingAmountsWords(
  names: string[],
  usedFormat: boolean,
): MissingAmountsWords {
  const verb = names.length === 1 ? 'needs' : 'need'
  return {
    title: 'Some ingredients have no amount',
    body: `${namesList(names)} ${verb} an amount, like “1 tsp”, “a pinch” or “to taste”.`,
    note: withFormat(
      `Please add an amount for: ${names.join(', ')}. If there’s no set amount, write "to taste", "as needed" or "a pinch". Then send the whole recipe again{F}.`,
      usedFormat,
    ),
  }
}

const NOT_GIVEN: Record<string, string> = {
  servings: 'Your assistant didn’t say how many it serves.',
  times: 'Your assistant didn’t give any times.',
  'servings times': 'Your assistant didn’t give the servings or any times.',
}

/** What the review says about a warning (§4.4). */
export function warningText({ code, names = [], count, title }: PasteWarning) {
  switch (code) {
    case 'missing-amounts': {
      return `Add an amount for ${namesList(names)}. “To taste”, “a pinch” or “as needed” is fine.`
    }
    case 'several-versions': {
      return `What you pasted had ${count} versions of this recipe, so Feast Planner read the latest one.`
    }
    case 'other-units': {
      return 'What you pasted listed the ingredients twice, in different units, so Feast Planner read the first list.'
    }
    case 'guessed-title': {
      return `Feast Planner guessed the recipe’s name, “${title}”. Check it.`
    }
    case 'no-title': {
      return 'Feast Planner couldn’t find the recipe’s name. Add a title.'
    }
    case 'still-missing': {
      return `Your assistant noted these are still missing: ${listOf(names)}.`
    }
    case 'not-given': {
      return `${NOT_GIVEN[names.join(' ')]} Add them if you know them.`
    }
    case 'oven': {
      return 'The steps use the oven but don’t say how hot. Check the temperature before you save.'
    }
    case 'split-paragraph': {
      return SPLIT_WARNING
    }
    case 'one-long-step': {
      return 'The method came as one long step. Check it, or ask your assistant for numbered steps.'
    }
    case 'flat': {
      return 'What you pasted lost its line breaks, so Feast Planner split it up as best it could. Check the ingredients and steps.'
    }
    case 'notes-in-description': {
      return 'Your assistant’s notes were added to the description.'
    }
    case 'dropped-text': {
      return 'Some text after the steps was left out. Add anything you need to the description.'
    }
  }
}

// The part of the recipe each warning is about
const PASTE_WARNING_PART: Record<PasteWarningCode, RecipePart> = {
  'missing-amounts': 'ingredients',
  'other-units': 'ingredients',
  oven: 'steps',
  'split-paragraph': 'steps',
  'one-long-step': 'steps',
  'several-versions': 'details',
  'guessed-title': 'details',
  'no-title': 'details',
  'still-missing': 'details',
  'not-given': 'details',
  flat: 'details',
  'notes-in-description': 'details',
  'dropped-text': 'details',
}

/**
 * A recipe read from a paste, as the review opens it: its warnings in
 * words, with the part of the recipe each is about and the ingredients that
 * need an amount first, and what it was read from, so each needs one to be
 * saved. Only what the person's assistant wrote with our prompt, which an
 * answer in its format shows, is labelled "ai drafted" first.
 */
export function toImported(
  reading: RecipeReading,
  readFrom: ReadFrom = reading.usedFormat ? 'assistant' : 'text',
): ImportedRecipe {
  const missing: PasteWarning[] =
    reading.missingAmounts.length > 0
      ? [{ code: 'missing-amounts', names: reading.missingAmounts }]
      : []
  const { recipe } = reading
  return {
    recipe:
      readFrom === 'assistant'
        ? { ...recipe, tags: addTags([AI_DRAFTED_LABEL], recipe.tags) }
        : recipe,
    warnings: [...missing, ...reading.warnings].map(warning => ({
      part: PASTE_WARNING_PART[warning.code],
      text: warningText(warning),
    })),
    found: true,
    readFrom,
  }
}

/** What the choice between the recipes in a paste asks. */
export const choiceQuestion = (count: number) =>
  `What you pasted has ${count} recipes. Which one do you want?`

/** The choice that takes all the recipes in a paste as one. */
export const combinedChoiceLabel = (count: number) =>
  count === 2 ? 'Both, as one recipe' : `All ${count}, as one recipe`

/** The label of a choice whose recipe has no title. */
export const untitledChoiceLabel = (position: number) => `Recipe ${position}`

/** What the paste box says when the link field sent someone to it. */
export function noticeWords(notice: PasteNotice): NoticeWords {
  if (notice === 'chat-link') {
    const { title, body } = PROBLEMS['chat-link']
    return { title, body }
  }
  return {
    body: 'That looks like a recipe, not a link. Paste it in this box instead.',
  }
}
