# Save to Feast Planner

A Chrome extension that adds the recipe you're looking at to Feast Planner, from any site, including sites that turn Feast Planner's server away, without leaving the page.

## How it works

- Click its toolbar button, or right-click a page and choose **Add recipe to Feast Planner**. Either opens its popup (`popup.html`) under the button.
- It reads the page in your browser: its title, metadata, recipe markup and text (`capture.js`). The popup sends it to Feast Planner's `/api/recipe/import/quick` with your Feast Planner sign-in (`quick-add.js`), and says what happened:
  - **Added to Feast Planner**: the recipe had a title, ingredients and steps, so it's saved as a private recipe. **View recipe** opens it.
  - **Uh oh, there's an issue importing**: the recipe has a title and ingredients or steps, but is missing something. It's kept as a draft at the top of My recipes, and **Review recipe** opens it there to finish.
  - **No recipe found on this page**: nothing is kept.
  - **Already in Feast Planner**, for a recipe saved from the same page before.
  - Signed out, it offers **Sign in to Feast Planner**.
- In Chrome before 127, which can't open the popup from the menu, the right-click item opens Feast Planner's `/save` page instead, with the page after the `#`, as the bookmarklet does.
- The bookmarklet reads pages with the same code (`capture.js`), so both read pages alike.
- On Feast Planner's own pages, `feast-planner.js` tells the page the extension is installed, so the app stops offering it.

It asks for:

- `activeTab` and `scripting`, to read the page you're on, only when you click its button or menu item.
- `contextMenus`, for the right-click item.
- Feast Planner's own site, to send it the page with your sign-in, and to tell its pages the extension is installed.

## Try it

1. Build it: `npm run extension`, which saves to https://www.feastplanner.app. For a local Feast Planner, use `npm run extension -- --url http://localhost:3000`.
2. In Chrome, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose `extension/dist/unpacked`.

Loading `extension/` itself also works, saving to the Feast Planner in `config.js`.

## Publish it

1. Sign up as a Chrome Web Store developer at https://chrome.google.com/webstore/devconsole.
2. Run `npm run extension` and upload `extension/dist/feast-planner-<version>.zip` as a new item.
3. Fill in the **Store listing** tab: a description, a category, the screenshots and the small promo tile in `store/`. The icon comes from the zip.
4. Fill in the **Privacy** tab:
   - Single purpose: adds the recipe on the page you're viewing to Feast Planner.
   - `activeTab` and `scripting`: read the page you're on, only when you click the button or menu item.
   - `contextMenus`: adds **Add recipe to Feast Planner** to the right-click menu.
   - Host permission: sends the page to Feast Planner, signed in as you, to add its recipe; and tells Feast Planner's own pages the extension is installed, so they stop offering it.
   - Remote code: none.
   - Data: website content, sent to Feast Planner when you click, only to read and add the recipe. Certify the Limited Use policy.
   - Privacy policy: Feast Planner's `/privacy` page, https://www.feastplanner.app/privacy.
5. To try it before everyone can, set visibility to **Private** on the **Distribution** tab and add testers in the dashboard's account settings. Or load `dist/unpacked` in `chrome://extensions` yourself.
6. Click **Submit for review**.
7. Once it's public, set `NEXT_PUBLIC_CHROME_EXTENSION_URL` in Vercel to the listing's address and redeploy. Chrome users then get **Add to Chrome** from Feast Planner's save-from-anywhere button. Until then, the button offers the bookmarklet.

To update it, raise `version` in `manifest.json`, build again, upload the new zip and submit it for review.

If the extension starts reading or sending anything new, update the privacy policy (`src/components/privacy/privacy-policy.tsx`) and the **Privacy** tab with it.

## Moving to Feast Planner

Version 1.1.0 renames the extension from Save to Feast Picker to Save to Feast Planner, and saves to https://www.feastplanner.app instead of https://food-picker-preview.vercel.app. It's also the first version in the store with the popup: 1.0.0, the version there now, opens the old address's `/save` page in a new tab instead. 1.1.0 sends pages only to https://www.feastplanner.app and can't follow a redirect to another address, so signing in has to work there before 1.1.0 goes out. 1.0.0's tab follows a redirect, as the bookmarklet does, so 1.0.0 keeps saving recipes once the old address redirects to the new one. Once the renamed site is deployed (step 4 below), though, it can't tell 1.0.0 is installed: 1.0.0 says so under the old name, and only on the old address. So until people have 1.1.0, the site offers them the extension, or the bookmarklet, as if they didn't have it.

Before publishing it:

1. In Vercel, on the project's **Settings > Domains**, add `www.feastplanner.app` as the production domain and `feastplanner.app` redirecting (308) to it, and point the domain's DNS at Vercel as that page says. Not the other way round: the site's links use www (`SITE_URL`), and the extension can't follow a redirect to the bare domain.
2. In Google Cloud, on **Google Auth Platform > Clients**, open the site's OAuth client and add these, keeping the old entries for now. Without them, **Sign in with Google** on the new address stops at Google's "Error 400: redirect_uri_mismatch".
   - Authorized JavaScript origin: `https://www.feastplanner.app`
   - Authorized redirect URI: `https://www.feastplanner.app/api/auth/callback/google`

   On **Branding**, set the app name to Feast Planner, the home page to https://www.feastplanner.app and the privacy policy to https://www.feastplanner.app/privacy, and add `feastplanner.app` to the authorized domains. If the app's branding was verified, submit it for verification again. Google can take a few hours to apply these.

3. In Vercel, on **Settings > Environment Variables**, delete `NEXTAUTH_URL` if it's set. Unset, each address signs people in on itself. If it named the new address, signing in on the old one would fail while it still serves the site.
4. Merge and deploy. Check that **Sign in with Google** works on https://www.feastplanner.app, and still works on the old address.
5. On **Settings > Domains**, set `food-picker-preview.vercel.app` to redirect (308) to `www.feastplanner.app`, keeping the path, so old links, bookmarklets and 1.0.0 open the same page there. Check that 1.0.0 still saves a recipe: its tab should end up on https://www.feastplanner.app/save. The old entries in the Google OAuth client can go after that.

Then publish it:

1. Run `npm run extension` and upload `extension/dist/feast-planner-1.1.0.zip` to the same Chrome Web Store item, as an update rather than a new item, so it keeps its ID and the people who already have it.
2. Rename the listing. Its name and summary come from the new manifest; on the **Store listing** tab, change the description to say Feast Planner and that it adds the recipe without leaving the page, and replace the screenshots and promo tile with the ones in `store/`.
3. On the **Privacy** tab, change the answers to the ones above. Besides the new name, and "adds" where 1.0.0's said "saves", the host permission answer is new: 1.0.0 used it only to tell the site it was installed, and 1.1.0 also sends the page to Feast Planner with your sign-in, to add its recipe. Set the privacy policy to https://www.feastplanner.app/privacy.
4. Click **Submit for review**. 1.1.0 goes out once it's approved, or when you publish it, if you chose to publish it yourself.

Because its host permission changes to the new site, Chrome disables the extension for people who already have it when it updates, until they accept its new site access.

Everyone signs in again on the new address, because sign-in cookies are kept per address. Their recipes, plans and lists are all there; only what the browser keeps starts afresh, such as a plan not yet saved.
