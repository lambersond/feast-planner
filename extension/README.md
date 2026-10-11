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
3. Fill in the **Store listing** tab: a description, a category, the screenshots and the small promo tile in `store/`. The icon comes from the zip.
4. Fill in the **Privacy** tab:
   - Single purpose: saves the recipe on the page you're viewing to Feast Picker.
   - `activeTab` and `scripting`: read the page you're on, only when you click the button or menu item.
   - `contextMenus`: adds **Save recipe to Feast Picker** to the right-click menu.
   - Host permission: tells Feast Picker's own pages the extension is installed, so they stop offering it.
   - Remote code: none.
   - Data: website content, sent to Feast Picker when you click, only to read the recipe. Certify the Limited Use policy.
   - Privacy policy: Feast Picker's `/privacy` page, such as https://food-picker-preview.vercel.app/privacy.
5. To try it before everyone can, set visibility to **Private** on the **Distribution** tab and add testers in the dashboard's account settings. Or load `dist/unpacked` in `chrome://extensions` yourself.
6. Once it's public, set `NEXT_PUBLIC_CHROME_EXTENSION_URL` in Vercel to the listing's address and redeploy. Chrome users then get **Add to Chrome** from Feast Picker's save-from-anywhere button. Until then, the button offers the bookmarklet.

To update it, raise `version` in `manifest.json`, build again and upload the new zip.

If the extension starts reading or sending anything new, update the privacy policy (`src/components/privacy/privacy-policy.tsx`) and the **Privacy** tab with it.
