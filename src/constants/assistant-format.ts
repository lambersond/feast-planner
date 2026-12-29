// The lines that mark out a prompt for the person's own AI assistant, and
// the recipe format it answers in, with the format's example. The recipe
// prompt and the pantry's ideas prompt are made from them, and the paste
// reader finds them, so all three always agree. A later format is "v2":
// what v1 means never changes, as people reuse old chats.

/** A prompt's first line. It isn't a start line. */
export const PROMPT_FIRST = 'Recipe helper for Feast Planner'
/** A prompt's last line. */
export const PROMPT_LAST = 'End of Feast Planner instructions'
/** The line before a prompt's example of the format. */
export const EXAMPLE_INTRO =
  "Here is an example of the format. It isn't my recipe:"
/** The line a recipe in the format starts with. */
export const FORMAT_START = 'Feast Planner recipe v1'
/** The line a recipe in the format ends with. */
export const FORMAT_END = 'End of recipe'
/** What the assistant says before the recipe, which is a chat line. */
export const COPY_LINE = 'Copy this whole message into Feast Planner.'

/**
 * A recipe in the format, from its start line to its end line, which a
 * prompt shows after EXAMPLE_INTRO for the assistant to follow.
 */
export const FORMAT_EXAMPLE = `${FORMAT_START}
Title: Tomato Soup
Description: A quick, creamy soup for cold nights.
Servings: 4
Prep time: 10 minutes
Cook time: 25 minutes
Total time: 35 minutes
Labels: dinner

Ingredients:

For the soup:
- 2 tbsp olive oil
- 1 onion, chopped
- 1 (28 oz) can crushed tomatoes
- salt, to taste

For serving:
- 1/4 cup cream

Steps:

For the soup:
1. Heat the oil in a large pot over medium heat.
2. Add the onion and cook until soft, about 8 minutes.
3. Add the tomatoes, cover and simmer for 15 minutes.
4. Blend until smooth, and season with salt.

For serving:
5. Ladle into bowls and swirl in the cream.

${FORMAT_END}`
