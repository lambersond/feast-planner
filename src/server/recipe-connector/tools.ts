import {
  inputRequired,
  inputResponse,
  type CallToolResult,
  type InputRequiredResult,
  type ProtocolEra,
} from '@modelcontextprotocol/server'
import { callerOf } from './caller'
import { problemsOf, tidyRecipe } from './check-recipe'
import { CARD_KEY, CHECK_RECIPE, SEND_RECIPE } from './constants'
import { logCall, metaKeysOf } from './log'
import {
  CARD_MESSAGE,
  COMPLETE,
  NOT_SENT_TOO_LONG,
  OPENED,
  cancelledText,
  declinedText,
  incompleteText,
  linkText,
  notSentText,
} from './messages'
import { recipeLinkFor } from './recipe-link'
import { ASSISTANT_LINK } from '@/constants'
import type { CallLog, SendAnswer, ToolRequest } from './types'
import type { AssistantRecipe } from '@/schemas/assistant-recipe-schema'

// An answer that worked is never marked as an error, even when it says the
// recipe isn't complete: an error badge would look broken to the person
const answer = (text: string, isError = false): CallToolResult => ({
  content: [{ type: 'text', text }],
  isError,
})

// What every log line of a tool call says, whatever its outcome
function callFacts(
  tool: string,
  recipe: AssistantRecipe,
  era: ProtocolEra,
  mcpReq: ToolRequest,
): Omit<CallLog, 'outcome' | 'codes'> {
  return {
    tool,
    era,
    client: callerOf(mcpReq.envelope).client,
    ingredients: recipe.ingredients?.length ?? 0,
    steps: recipe.steps?.length ?? 0,
    metaKeys: metaKeysOf(mcpReq._meta),
  }
}

/** check_recipe: whether the recipe is complete, or what to ask for. */
export function checkRecipeResult(
  input: AssistantRecipe,
  era: ProtocolEra,
  mcpReq: ToolRequest,
): CallToolResult {
  const recipe = tidyRecipe(input)
  const problems = problemsOf(recipe)
  logCall({
    ...callFacts(CHECK_RECIPE, recipe, era, mcpReq),
    outcome: problems.length > 0 ? 'incomplete' : 'complete',
    codes: problems.map(({ code }) => code),
  })
  return answer(problems.length > 0 ? incompleteText(problems) : COMPLETE)
}

// How the person answered the card, when this call is the retry that
// carries the answer
function cardAnswered(
  action: 'accept' | 'decline' | 'cancel',
  link: string,
): SendAnswer {
  switch (action) {
    case 'accept': {
      return { outcome: 'opened', result: answer(OPENED) }
    }
    case 'decline': {
      return { outcome: 'declined', result: answer(declinedText(link)) }
    }
    case 'cancel': {
      return { outcome: 'cancelled', result: answer(cancelledText(link)) }
    }
  }
}

// How a complete recipe's link reaches the person. Claude on the 2026-07-28
// protocol shows a card that opens it; anywhere else, or once the card has
// had its answer, the assistant copies it into its reply. The card is never
// shown twice in one call
function linkAnswer(
  link: string,
  era: ProtocolEra,
  mcpReq: ToolRequest,
): SendAnswer {
  if (link.length > ASSISTANT_LINK.cardMax) {
    return { outcome: 'too-long', result: answer(NOT_SENT_TOO_LONG, true) }
  }
  const card = inputResponse(mcpReq.inputResponses, CARD_KEY)
  if (card.kind === 'elicit') return cardAnswered(card.action, link)
  // An answer in a shape the SDK doesn't read: one it dropped, such as one
  // wrapped in {method, result}, or one it kept but can't read as the card's
  if (
    mcpReq.inputResponses?.[CARD_KEY] !== undefined ||
    mcpReq.droppedInputResponseKeys?.includes(CARD_KEY)
  ) {
    return { outcome: 'dropped', result: answer(linkText(link)) }
  }
  if (era === 'modern' && callerOf(mcpReq.envelope).canOpenLinks) {
    const open = inputRequired.elicitUrl({ message: CARD_MESSAGE, url: link })
    return {
      outcome: 'card',
      result: inputRequired({ inputRequests: { [CARD_KEY]: open } }),
    }
  }
  return {
    outcome: link.length > ASSISTANT_LINK.textMax ? 'too-long' : 'text',
    result: answer(linkText(link)),
  }
}

/**
 * send_to_feast_planner: checks the recipe again, then hands the person a
 * link that opens it in Feast Planner, with the recipe inside.
 */
export async function sendRecipeResult(
  input: AssistantRecipe,
  era: ProtocolEra,
  mcpReq: ToolRequest,
): Promise<CallToolResult | InputRequiredResult> {
  const recipe = tidyRecipe(input)
  const facts = callFacts(SEND_RECIPE, recipe, era, mcpReq)
  const problems = problemsOf(recipe)
  if (problems.length > 0) {
    logCall({
      ...facts,
      outcome: 'incomplete',
      codes: problems.map(({ code }) => code),
    })
    return answer(notSentText(problems), true)
  }

  const link = await recipeLinkFor(recipe)
  const { outcome, result } = linkAnswer(link, era, mcpReq)
  logCall({ ...facts, outcome, codes: [], linkChars: link.length })
  return result
}
