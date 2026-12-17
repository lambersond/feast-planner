// The sites people chat with an AI assistant on, none of which serve recipe
// pages: a link to one is a link to a chat, not to a recipe
const CHAT_HOSTS = new Set([
  'chatgpt.com',
  'chat.openai.com',
  'claude.ai',
  'gemini.google.com',
  'copilot.microsoft.com',
  'perplexity.ai',
  'chat.mistral.ai',
  'meta.ai',
  'grok.com',
])

// Google's short links to Gemini, as in g.co/gemini/share/…
const SHORT_HOST = 'g.co'
const SHORT_PATH = /^\/gemini(?:\/|$)/i

/**
 * Whether a link goes to a chat with an AI assistant, such as a ChatGPT,
 * Claude or Gemini share link, which has no recipe to read: the recipe is
 * in the assistant's answer, to copy. A link written without its
 * "https://" counts too.
 */
export function isAssistantChatLink(link: string) {
  const text = link.trim()
  const href = /^https?:\/\//i.test(text) ? text : `https://${text}`
  if (!URL.canParse(href)) return false

  const url = new URL(href)
  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  return (
    CHAT_HOSTS.has(host) ||
    (host === SHORT_HOST && SHORT_PATH.test(url.pathname))
  )
}
