import {
  capturePage,
  linkFor,
  MAX_LINK,
} from '../../../../extension/capture.js'

// Runs on other sites, so it's plain JavaScript. It reads the page and makes
// the link to Feast Planner's /save page with the extension's own code, then
// opens it. It ends in nothing (void), since a link that ends in a value can
// replace the page with it.
const scriptFor = (origin: string) => `void (async () => {
  const fail = why => alert('Save to Feast Planner: ' + why);
  if (!window.CompressionStream) {
    return fail('this browser is too old. Update it and try again.');
  }
  try {
    const page = (${capturePage.toString()})();
    const link = await (${linkFor.toString()})(${JSON.stringify(origin)}, page);
    if (link.length > ${MAX_LINK}) return fail('this page is too big to send.');
    if (!window.open(link, '_blank')) location.href = link;
  } catch (error) {
    fail("this page couldn't be read. " + error);
  }
})();`

/**
 * The bookmarklet that saves the recipe page someone's looking at to Feast
 * Planner at `origin`, for sites that turn the server away. It's a
 * `javascript:` link for the bookmarks bar.
 */
export function bookmarkletFor(origin: string) {
  return `javascript:${encodeURIComponent(scriptFor(origin))}`
}
