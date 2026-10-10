// Runs on other sites, so it's plain JavaScript, with every statement ending
// in a semicolon so it still works on one line. It gathers what the importer
// reads (the page's title, metadata and recipe markup, and its text for AI),
// zips it, and opens Feast Picker's /save page with it after the #, which
// browsers never send to a server. Its limits keep within PAGE_LIMITS. It
// ends in nothing (void), since a link that ends in a value can replace the
// page with it.
const SCRIPT = String.raw`
void (async () => {
  const app = __APP__;
  const d = document;
  const fail = why => alert('Save to Feast Picker: ' + why);
  if (!window.CompressionStream) {
    return fail('this browser is too old. Update it and try again.');
  }
  try {
    const html = [];
    const title = d.createElement('title');
    title.textContent = d.title.slice(0, 1000);
    html.push(title.outerHTML);
    const tags = [...d.querySelectorAll('meta[content], link[rel~="canonical" i][href]')];
    html.push(...tags.map(tag => tag.outerHTML).filter(tag => tag.length < 1000).slice(0, 100));
    let size = 0;
    for (const script of d.querySelectorAll('script[type*="ld+json" i]')) {
      const data = script.textContent;
      if (/recipe/i.test(data) && size + data.length < 600000) {
        size += data.length;
        html.push('<script type="application/ld+json">' + data.replace(/<\/script/gi, '<\\/script') + '</script>');
      }
    }
    const scope = [...d.querySelectorAll('[itemscope][itemtype]')].find(item => /schema\.org\/Recipe(\s|$)/i.test(item.getAttribute('itemtype')));
    if (scope) html.push(scope.outerHTML.slice(0, 200000));
    const textOf = element => (element && element.innerText) || '';
    const main = d.querySelector('main, article, [role="main"]');
    let text = textOf(textOf(main).trim().length > 500 ? main : d.body);
    if (text.length > 40000) text = text.slice(0, 10000) + '\n…\n' + text.slice(-30000);
    const page = JSON.stringify({ v: 1, url: location.href, html: html.join('\n'), text: text });
    const zipped = new Blob([page]).stream().pipeThrough(new CompressionStream('gzip'));
    const bytes = new Uint8Array(await new Response(zipped).arrayBuffer());
    let binary = '';
    for (let i = 0; i < bytes.length; i += 32768) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
    }
    const link = app + '/save#' + btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    if (link.length > 2000000) return fail('this page is too big to send.');
    if (!window.open(link, '_blank')) location.href = link;
  } catch (error) {
    fail("this page couldn't be read. " + error);
  }
})();
`

/**
 * The bookmarklet that saves the recipe page someone's looking at to Feast
 * Picker at `origin`, for sites that turn the server away. It's a
 * `javascript:` link for the bookmarks bar.
 */
export function bookmarkletFor(origin: string) {
  const code = SCRIPT.replace('__APP__', () => JSON.stringify(origin))
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .join(' ')
  return `javascript:${encodeURIComponent(code)}`
}
