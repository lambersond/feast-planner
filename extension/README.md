# Save to Feast Picker

A Chrome extension that saves the recipe you're looking at to Feast Picker, from any site, including sites that turn Feast Picker's server away.

## How it works

- Click its toolbar button, or right-click a page and choose **Save recipe to Feast Picker**.
- It reads the page in your browser: its title, metadata, recipe markup and text. It then opens Feast Picker's `/save` page with the page after the `#`, which browsers never send to a server. You check the recipe there and save it.
- The bookmarklet does the same with the same code (`capture.js`), so both read pages alike.
- On Feast Picker's own pages, `feast-picker.js` tells the page the extension is installed, so the app stops offering it.

It asks for:

- `activeTab` and `scripting`, to read the page you're on, only when you click its button or menu item.
- `contextMenus`, for the right-click item.
- Feast Picker's own site, to tell its pages the extension is installed.

## Try it

1. Build it: `npm run extension`. For a local Feast Picker, use `npm run extension -- --url http://localhost:3000`.
2. In Chrome, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose `extension/dist/unpacked`.

Loading `extension/` itself also works, saving to the Feast Picker in `config.js`.

## Publish it

1. Sign up as a Chrome Web Store developer at https://chrome.google.com/webstore/devconsole.
2. Run `npm run extension` and upload `extension/dist/feast-picker-<version>.zip` as a new item.
3. Fill in the listing:
   - a description and screenshots, with `icons/icon-128.png` as the icon
   - on the **Privacy** tab, its single purpose (saving recipes to Feast Picker) and why it needs each permission
   - that it sends the page's content to Feast Picker when you click it, with a link to a privacy policy
4. Once it's approved, set `NEXT_PUBLIC_CHROME_EXTENSION_URL` in Vercel to the listing's address and redeploy. Chrome users then get **Add to Chrome** from Feast Picker's save-from-anywhere button. Until then, the button offers the bookmarklet.

To update it, raise `version` in `manifest.json`, build again and upload the new zip.
