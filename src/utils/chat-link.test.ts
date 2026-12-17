import { isAssistantChatLink } from './chat-link'

describe('utils/chat-link', () => {
  it.each([
    'https://chatgpt.com/share/abc',
    'https://chat.openai.com/share/abc',
    'https://claude.ai/share/abc',
    'https://gemini.google.com/share/abc',
    'https://g.co/gemini/share/abc',
    'https://copilot.microsoft.com/shares/abc',
    'https://perplexity.ai/search/abc',
    'https://www.perplexity.ai/search/abc',
    'https://chat.mistral.ai/chat/abc',
    'https://meta.ai/c/abc',
    'https://www.meta.ai/c/abc',
    'https://grok.com/share/abc',
    'https://CHATGPT.com/c/abc',
    'chatgpt.com/share/abc',
  ])('knows %s is a chat', link => {
    expect(isAssistantChatLink(link)).toBe(true)
  })

  it.each([
    'https://www.allrecipes.com/recipe/123/chili/',
    'https://cooking.nytimes.com/recipes/1015819',
    'https://g.co/kgs/abc',
    'https://notchatgpt.com/share/abc',
    'https://claude.ai.example.com/share/abc',
    'not a link',
    '',
  ])('knows %p is not a chat', link => {
    expect(isAssistantChatLink(link)).toBe(false)
  })
})
