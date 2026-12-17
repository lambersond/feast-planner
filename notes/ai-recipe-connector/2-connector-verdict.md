# The recipe-checking connector (MCP): is it worth it?

_Research from 2026-12-16. Is a no-sign-in "recipe checking" MCP connector worth building after the paste MVP: the user journey and setup per AI app, who pays what, how the checked recipe reaches Feast Planner, a measured prototype, fact-check, verdict_

## Verdict

# The recipe-checking connector: is it worth it?

**Short answer:** It should not replace paste, and it is not worth building for ChatGPT yet. It is worth a 1 to 2 day test after the MVP ships, aimed at Claude users. Running it costs pennies. The real costs are about 6 to 8 days of build time, and the fact that ChatGPT, the app the requester uses, is the worst fit. If she is on free ChatGPT, she cannot add the connector at all.

## 1. The person's journey

**One-time setup**

|           | Steps                                                                                                                                                                                                                                                                                | Device                                                                                | Plan                                                                                                                                                                                                      |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Paste MVP | None                                                                                                                                                                                                                                                                                 | Any                                                                                   | Any, free included                                                                                                                                                                                        |
| Claude    | Feast Planner's "Add to Claude" button → Claude opens Add custom connector with the name and URL filled in (sign in first if needed) → Add → Connect if shown: **2 to 3 clicks**. By hand: Settings → Connectors → Add custom connector → name + URL → Add → Connect, about 6 [1][2] | Web or desktop. Adding it on a phone is in beta; after that it syncs to the phone [3] | Every plan. Free allows **one** custom connector, so the button fails if that slot is already used [1]                                                                                                    |
| ChatGPT   | chatgpt.com → Plugins → + → Add custom MCP server → name → URL → No authentication → tick "I understand and want to continue" → Create as a plugin → Install: **about 10 steps**, no prefilled link [4][5]                                                                           | Web only [4]                                                                          | **Not Free or Go.** The pricing page shows it on Plus and Pro [6]. The help article says Business/Enterprise/Edu only (admins only on Business). Plus users report that access varies [4][7]. _Uncertain_ |
| Gemini    | Settings → Connected Apps → Add a custom app → URL → Next → consent box → Connect: **about 6 to 7** [8]                                                                                                                                                                              | Added on the web, then works on the phone                                             | US, 18+, English, personal account [8]. Field reports say it needs a paid plan and that it works without sign-in [9]. _Uncertain_                                                                         |

**Each recipe**

|           | Steps                                                                                                                                                                                                      | Confirmations                                                             | Phone and voice                                                                                                                                     | Incomplete recipe                                                                                      |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Paste MVP | Copy prompt → open assistant → paste → answer questions → copy answer → paste into Feast Planner → review → save: **about 7, with two copy/pastes**                                                        | None                                                                      | Works everywhere, voice included                                                                                                                    | The prompt tells the AI to ask. Feast Planner flags gaps after the paste                               |
| Claude    | Ask for the recipe (turn the connector on in **+**, once) → answer questions → approve "Send to Feast Planner" → tap link → sign in if needed → Create draft → review and save: **about 6, no copy/paste** | Tools start at "Needs approval". One "Always allow" ends the prompts [10] | Works on the phone, but links ask before leaving the app [12]. Voice can use connected tools (beta) [11]; custom connectors in voice are _untested_ | `check_recipe` returns "No steps. Ask the user how it is made", and Claude asks **before** the handoff |
| ChatGPT   | Same, but **@-mention the plugin in each message** that needs it [4]                                                                                                                                       | The send step is confirmed in **every new conversation** [5]              | Phone use is undocumented. Live voice supports plugins, but custom ones are unconfirmed [13]. A link-safety prompt may appear [14]                  | Same, where it works                                                                                   |
| Gemini    | Same, but **@ the app in each prompt**; it does not work in Temporary Chat [8]                                                                                                                             | Writes are always confirmed [8]                                           | Works on the phone; voice is undocumented                                                                                                           | Same                                                                                                   |

The server can require every field, but it cannot tell when the AI made one up. "Never guess" stays an instruction to the AI, not something the server enforces.

## 2. Who pays

|                                       | The person                                                                                                                                                                                                                                      | Feast Planner                                                                                                                                                                                                                             |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AI                                    | Their own plan pays every token and uses up their usage limits: about 516 tokens of tool definitions per conversation, plus 150 to 1,560 per check, 2 to 3 checks per recipe. ChatGPT Free or Go users must upgrade, and even Plus is uncertain | **$0.** The server never calls a model                                                                                                                                                                                                    |
| Hosting (Vercel Pro, iad1 rates [15]) | Nothing                                                                                                                                                                                                                                         | 100 recipes a month **$0.001**; 1,000 **$0.01**; 10,000 **$0.11** ($0.52 in the pessimistic case with tracing on). The stash is about 3 MB, about $0.001. This comes out of Pro's $20 monthly credit, which the rest of the app also uses |
| Build and upkeep                      | Nothing                                                                                                                                                                                                                                         | About 6 to 8 days (an estimate), then 1 to 2 hours a month plus a half-day re-test in the AI apps each quarter                                                                                                                            |

**Worst case from abuse** (the endpoint is open, with no sign-in):

- 1M junk calls cost about $1.54; 10M cost about $33.
- 1M calls with 4 MiB bodies (the SDK's default limit) cost about **$240**, or about $5 with the limit lowered to 64 KiB.
- _Caveat:_ Vercel passes bodies up to 4.5 MB to the function [16] and does not say whether it bills the bytes of a body the app rejects. The 64 KiB limit may not stop that charge.
- Guards: the 64 KiB limit; a Vercel firewall limit of about 120 requests a minute per IP (Claude and ChatGPT users share their app's IP addresses, so it can't be much lower) [17]; a global cap of about 300 sends an hour; and a spend-management pause.
- One IP held to 60 requests a minute for a whole month costs about $19.
- Every public route already carries the large-body risk. The connector adds one more public endpoint.

## 3. What it takes

Reused from the MVP: the format and prompt (served by `get_recipe_format`), the completeness check and its messages, `saveDraft`, the review form and the landing page.

New work:

| Piece                            | Effort        |
| -------------------------------- | ------------- |
| `/api/mcp` route and tools       | 1 to 1.5 days |
| Short-lived stash and claim page | 2 to 3 days   |
| Limits                           | 0.5 day       |
| "Connect your AI" section        | 0.5 day       |
| Privacy policy                   | 0.25 day      |
| Tests in the real AI apps        | 1 to 2 days   |

**Recommended handoff:** two tools.

- `check_recipe` only checks and changes nothing, so the AI can call it as often as needed without confirmation prompts.
- `send_to_feast_planner` saves data on the server, and is labeled that way (`readOnlyHint: false, destructiveHint: false`). It re-checks the recipe, stores it for 24 hours under a hashed token (like `share-token.ts`), and returns a short 43-character `/r/<token>` link.
- The link works once, and only after sign-in. The draft is created on a button press, not when the page loads, because link previewers open links. The recipe becomes a private draft, and the daily cron job cleans up expired entries.
- Do not pack the recipe into the link. That is 513 to 3,081 characters for the AI to copy exactly, and one wrong character breaks it about 99% of the time.

A working prototype is in `/tmp/claude-0/s/299327219852/scratchpad/connector-proto/`: SDK 2.5.0, both MCP protocol versions, about 2 ms of CPU per check.

## 4. Verdict

**Worth a cheap test, not a commitment.** What it really adds: it makes the AI ask what was missed before the handoff, and it removes two copy/pastes. That pays off for Claude users, most of all when they dictate by voice.

**Clearly worth it if:**

- Claude voice on a phone runs the whole flow;
- a real share of users are on Claude; or
- ChatGPT approves a directory listing. The pricing page suggests listed plugins reach Free and Go [6], but this is _uncertain_. A listing needs identity verification and a review with no time limit, and the plugin must offer more than a link to our site [18].

**Not worth it if** paste already produces complete recipes, most users are on ChatGPT Free or Go, or Plus cannot add it.

**Test plan (1 to 2 days, after the MVP):**

- **Setup:** run the prototype in production behind a flag, because Claude and ChatGPT cannot reach password-protected preview deployments. Use the 64 KiB limit and the recipe-in-the-link mode, so no database is needed. This also shows whether the AI copies long links correctly; if it does, we can skip building the stash.
- **Accounts:** Claude Free and Pro (web, iOS, Android, voice); ChatGPT Free and Plus (web, phone, Live voice); Gemini if possible. 10 recipes each, half of them deliberately vague.
- **Measure:** setup steps; whether the AI checks the recipe and asks instead of inventing; whether the link and phone sign-in work; voice; and whether Claude Free runs out of usage.
- **Meanwhile:** record how often pasted MVP recipes are incomplete, and ask users which AI they use.

**Go** (build the stash version, Claude first) if all of these hold:

- on Claude, at least 8 of 10 recipes arrive complete with no invented amounts;
- setup takes 3 clicks or fewer;
- the handoff works on a phone;
- either voice works or at least 20% of active users use Claude.

Add ChatGPT only if a personal Plus account works on web and phone. Otherwise, no-go: keep paste.

**Sources:**

1. https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp
2. https://claude.com/docs/connectors/building/directory-vs-custom
3. https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities
4. https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt
5. https://developers.openai.com/api/docs/guides/developer-mode.md
6. https://chatgpt.com/pricing
7. https://community.openai.com/t/custom-mcp-on-plus-can-we-clarify-what-s-supported/1433533
8. https://support.google.com/gemini/answer/17209137
9. https://stas.run/en/guides/gemini-custom-mcp-connector and https://note.com/uobnnisiuk/n/n07fc4aa18a94
10. https://claude.com/docs/connectors/getting-started.md
11. https://claude.com/changelog/voice-mode-models-tools-languages
12. https://claude.com/changelog/cards-come-to-iphone-and-android
13. https://help.openai.com/en/articles/6825453-chatgpt-release-notes
14. https://help.openai.com/en/articles/10984597-chatgpt-generated-links
15. https://vercel.com/docs/pricing/regional-pricing/iad1
16. https://vercel.com/docs/functions/limitations
17. https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting
18. https://developers.openai.com/plugins/plugin-guidelines

## User journey and setup per AI app

# How people would set up and use the recipe-checking connector, by AI app (as of 2026-12-16)

Scope: a no-sign-in remote MCP server at https://www.feastplanner.app/api/mcp with `get_recipe_format` and `check_recipe`, which hands a finished recipe to Feast Planner. I re-checked the earlier research against official docs, help centers, changelogs and recent reports. Most help pages show only "updated N days ago", so the dates below are access dates (2026-12-16) unless a dated entry is given.

## Bottom line for the person

- **Claude is the only app where this is easy for an ordinary household.** Every plan can add it, including Free, but Free allows only one custom connector. A Feast Planner "Add to Claude" button can open Claude's Add custom connector dialog with the name and URL already filled in. Setup is then about 2 clicks on web or desktop, and the connector syncs to the phone apps.
- **ChatGPT is the worst fit, and it is the app the request mentions** (the requester dictates to ChatGPT).
  - OpenAI's help article says custom MCP is for Business and Enterprise/Edu, and on Business only admins can create it.
  - The live pricing data shows "Developer mode (beta)" on Plus and Pro, not on Free or Go. Forum reports from Sep to Dec 2026 show Plus and Pro access is uneven.
  - Setup is web-only and about 10 steps, behind a risk checkbox.
  - The person has to @-mention the plugin in each message.
  - A tool not marked read-only triggers a confirmation in every new conversation.
  - Nothing confirms that a custom plugin works in Voice.
- **Gemini:** limited to the US, 18 and over, English, personal accounts, with History on. Setup is web-only. Google names no plan, but field reports suggest a paid plan may be needed in practice. No-sign-in works in one field test.
- **Le Chat:** easy (no-sign-in allowed, Free included), but few households use it.
- **Who pays:** the person's own AI plan pays for every token, including the interview and the tool calls, which count against their usage limits. Feast Planner pays only for hosting the endpoint (an ordinary Vercel function with no per-token cost), plus the upkeep of any directory listing.
- **Compared with the paste MVP:** the connector adds the most where people already use Claude. It does not reach most ChatGPT households, which on Free or Go cannot use a custom connector, and it is unconfirmed in exactly the phone-plus-voice workflow the request describes. The paste MVP works on every plan, device and voice mode.

## Per-app table

|                           | Claude                                                                                                                                                                                                                                                                                                                   | ChatGPT                                                                                                                                                                                                                                                                | Gemini app                                                                                                                                                                    | Mistral Le Chat                                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **No sign-in allowed?**   | Yes. "No sign-in" is a documented choice, and the dialog auto-detects it ("Detected").                                                                                                                                                                                                                                   | Yes. "No authentication" is a documented option.                                                                                                                                                                                                                       | Not documented. One field test (2026-12-06, Japan, AI Pro) connected an authless server with no OAuth.                                                                        | Yes. "No authentication" is documented.                                                              |
| **Warnings and gates**    | The docs warn that custom connectors connect to unverified services. Personal plans need no admin. On Team and Enterprise, an Owner must add it.                                                                                                                                                                         | Risk warning plus an "I understand and want to continue" checkbox, labeled "Elevated risk". On Business, only admins and owners can create it. On Enterprise/Edu, admins can grant it by role.                                                                         | Risk explanation plus a consent checkbox. Google says it does not review custom apps.                                                                                         | Admin-only, but on Free and Pro the account owner is the admin.                                      |
| **Plans that can add it** | Free (one custom connector), Pro, Max, Ultra. Team and Enterprise through an Owner.                                                                                                                                                                                                                                      | Official: Business, Enterprise/Edu. Pricing data: Developer mode on Plus, Pro, Business, Enterprise; not on Free or Go. Plus and Pro access varies by account.                                                                                                         | Google names no plan. One guide says AI Pro/Ultra is required, and one tester's free account lacked the option. Requirements: US, 18+, English, personal account, History on. | Free, Pro, Team, Enterprise (pricing table).                                                         |
| **One-time setup**        | Web or desktop. Adding on mobile is in beta. With the prefilled link: click, sign in if needed, review, Add (about 2 clicks). Manually: Connectors, Add, Add custom connector, URL and name, Continue, Add (about 6 steps).                                                                                              | Web only ("No - web only"). Plugins, +, Add custom MCP server, name, URL, No authentication, tick the risk box, Create as a plugin, review tools, Install (about 10 steps). No prefill link found.                                                                     | Web only. Settings, Connected Apps (or Personal Intelligence first), Add a custom app, URL, Next, risk/consent screen, Connect (about 6 to 7 steps).                          | Web. Connectors, + Add Connector, Custom MCP tab, name (no spaces) and URL, Connect (about 5 steps). |
| **Each use**              | The connector stays connected. Check its toggle in the **+** menu once. No @ needed.                                                                                                                                                                                                                                     | **@-mention the plugin per message.** The selection does not carry over, so follow-ups that need the tool need it again.                                                                                                                                               | **@ the app per prompt.** Does not work in Temporary Chat.                                                                                                                    | Turn the connector on in the chat toolbar.                                                           |
| **Phone**                 | Yes. Connectors added on web or desktop appear in iOS and Android at next login. Interactive connectors render on iOS and Android.                                                                                                                                                                                       | Adding is web only. Plugins work on iOS and Android, but use of a custom plugin on mobile is undocumented. 2025 reports of write tools failing on mobile; Aug 2026 iOS UI-render bugs.                                                                                 | Yes, once connected on web.                                                                                                                                                   | Not documented.                                                                                      |
| **Voice**                 | Connected tools work in voice (beta, 2026-07-23). Free gets one connected tool and Haiku. Custom connectors are not explicitly named.                                                                                                                                                                                    | "Live now supports plugins" (2026-09-23). Approvals are on screen only ("spoken approval is not supported"). Custom MCP in voice is unconfirmed.                                                                                                                       | Not documented.                                                                                                                                                               | Not documented.                                                                                      |
| **Tool confirmations**    | Each tool starts at **Needs approval**: "Allow once" or "Always allow", so one click stops future prompts. In Auto permission mode (can be the default on paid plans), Claude can skip the prompt unless a safety check flags the call. Read-only tools _can_ run without a prompt.                                      | Any tool without `readOnlyHint` is a write action and needs confirmation. The approval can be remembered for that conversation, but **every new conversation asks again**.                                                                                             | Write actions always need manual confirmation. Read tools may ask on first use.                                                                                               | A permission prompt per function unless "Always allow".                                              |
| **Directory path**        | Submit at claude.ai/directory/manage from any paid Claude plan. No-auth is allowed for public data. Needs `title` and readOnly/destructive hints on every tool, docs URL, privacy policy, support contact, icon, and 7 acknowledgments. An automated scan lists it as **Community** by default; human review times vary. | OpenAI Platform **identity verification** (individual or business). Also: privacy policy, correct hints, a public domain, no "trial or demo" plugins, standalone value not inferior to the website. No review SLA, no expediting. EU-residency projects cannot submit. | Google Connected Apps Platform, public preview since 2026-10-28. US developers, waitlist, domain-verification file, Terms of Service and privacy URLs.                        | No public submission; partner-managed according to unofficial sources.                               |

**Other consumer apps:**

- **Perplexity:** Plugins, Add custom, Add MCP connector, Remote, name and URL, auth set to None, acknowledgment checkbox, Add as plugin. Auth options are None, API key or OAuth. Third parties say it needs Pro, Max or Enterprise.
- **Grok:** grok.com/connectors, New Connector, Custom, URL ("Bring Your Own MCP", launched 2026-05-06; mobile was "soon" at launch). Auth options and plans are not documented.
- **Microsoft Copilot:** no route for personal accounts. MCP is admin-only, through M365 and Copilot Studio.

## 1. Is "no sign-in" allowed, and what warns or blocks?

- **Claude:** yes ("No sign-in: anyone with access to the server URL can use the connector"). The add dialog shows a warning, and the prefilled link adds a notice that the values came from an external link. When a custom connector shows an app, Claude can label it **Unverified**.
- **ChatGPT:** yes. There is a risk checkbox and an "Elevated risk" label. The bigger blocker is plan and role gating, not auth.
- **Gemini:** undocumented but works per one test. There is a risk/consent screen.
- **Le Chat:** yes.

## 2. Plans, countries and limits

- **Claude Free:** only one custom connector, so the prefill link fails if a Free user already has one. A directory listing would not use up that slot.
- **ChatGPT:** Free and Go cannot add custom MCP servers. Live pricing data shows "Developer mode (beta)" as Dash for Free and Go and Checkmark for Plus, Pro, Business and Enterprise. Plus and Pro are in an unclear rollout. Business restricts creation to admins.
- **Gemini:** US, 18+, English, personal account, History on.
- **Le Chat:** available on all plans.

## 3. Setup, devices and one-click links

- Only Claude has a documented prefilled link: `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Feast%20Planner&connectorUrl=<encoded>`. The user still reviews and clicks Add, and a signed-out user signs in first.
- I found no documented equivalent for ChatGPT or Gemini.
- Directory listings are the only way to get search-and-click discovery:
  - Claude: Community listing after an automated scan.
  - ChatGPT: verified identity and human review, no SLA.
  - Gemini: preview, US developers, waitlist.

## 4. Friction on each use

- **Claude:** lowest. The toggle persists, and one "Always allow" click removes later prompts.
- **ChatGPT:** an @-mention every message, plus a confirmation in every new conversation unless the tool is honestly marked `readOnlyHint`.
- **Gemini:** @ per prompt; write actions are always confirmed.
- **A `check_recipe` tool that stores the recipe for handoff is not read-only.** OpenAI defines read-only as "only retrieves or computes information and changes nothing outside the conversation". To earn `readOnlyHint` honestly, keep `check_recipe` pure (validate and return) and do the handoff separately. One option is a link that carries the recipe itself; another is a separate tool that is plainly a write.

## 5. How the result reaches the person

- **Plain link in the assistant's reply:** the model must copy the URL, which is fragile for long or opaque tokens.
  - ChatGPT may ask the user to approve links. Its "Check this link is safe" dialog ("The link isn't verified... may include information from your conversation") is tied to URLs not seen by OpenAI's public web index, which a per-draft URL never is (OpenAI post, 2026-01-28). Developers report this dialog on links from ChatGPT apps.
  - On Claude mobile, link cards ask for confirmation before opening outside the app (2026-11-24).
  - Whether claude.ai web renders plain links without a prompt is undocumented.
  - Mitigation: a short code plus a typed fallback such as feastplanner.app/r/CODE.
- **Rich UI that does not rely on the model copying a URL:**
  - **Claude MCP Apps:** work for custom connectors on web, desktop, iOS and Android. A button calls `ui/open-link`, and Claude shows an "Open external link" modal with the URL. Custom connectors cannot allowlist destinations; directory listings can. Claude may first ask permission to display the app, and the app is labeled "Unverified".
  - **Claude URL elicitation:** Claude itself shows the link, on web, desktop and mobile chat. It needs protocol 2026-07-28, allows about 90 seconds to answer, and links must be 8 KiB or less.
  - **ChatGPT plugin UI:** `window.openai.openExternal` with `redirect_domains` in `openai/widgetCSP`. Widgets render on web and mobile, though iOS render bugs were reported in Aug 2026.
  - **Gemini and Le Chat:** no consumer rich UI documented.

## 6. Cost to the person

- **Usage:** everything counts against the person's plan. Claude's help says tools and connectors are token-intensive. Google support told a tester that custom-app tool calls count toward Gemini usage.
- **Claude Free:** it can run the connector. Free has "limited usage every 5 hours and every week" with no published number. One interview plus a check is probably fine for occasional recipes, but this is not documented.
- **ChatGPT:** a Free or Go user would effectively have to upgrade to Plus or Pro (and even then access is uncertain), or use a Business workspace, unless Feast Planner gets a directory listing. Pricing shows "Discover & use Plugins" on Free, but a help page says "plugin extensions are not available" on Free and Go.
- **Gemini:** may need a paid plan in practice.
- **Le Chat:** Free works.

## Who pays what

| Who               | Pays for                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **The person**    | Their AI subscription and usage limits: the interview, the drafting and the tool calls. For ChatGPT, possibly an upgrade from Free/Go. For Claude Free, their single custom-connector slot.                                                                                                                                                                                                                                            |
| **Feast Planner** | Hosting the MCP route as a normal Vercel function (no tokens), and storing drafts if handoff uses server storage. Because the endpoint is public with no sign-in, also rate-limiting and abuse protection. If listing: a paid Claude seat to submit, OpenAI identity verification and review effort, Google waitlist and domain verification, plus keeping a privacy policy and support contact current. No directory fees were found. |

## Is it worth pursuing over the paste MVP? (person's-journey view)

- **Worth a small Claude-first experiment** once the paste MVP's format and parser exist, since the connector can reuse the same validator. Offer an "Add to Claude" button on Feast Planner's web pages, aimed at people who already use Claude. Expect one-time setup, about 2 clicks.
- **Not worth building for ChatGPT yet.** On personal plans, access, write tools, mobile use and Voice all conflict or are unconfirmed. A directory listing is the only route to Free and Go users, and it carries identity verification and a review with no SLA. A plugin whose output is mostly a link to your own site risks the standalone-value rules.
- **Keep paste as the universal path.** It is the only flow that works for Free ChatGPT and in voice on a phone, which is how the requester's household actually works.

## Needs a hands-on test before committing

1. A personal ChatGPT Plus and a Pro account: does "Add custom MCP server" appear, can it use no-auth, and does it work on iOS, Android and in Live voice?
2. Claude voice and mobile with a _custom_ connector.
3. Whether claude.ai web shows plain links without a prompt.
4. Gemini on a free account.
5. Whether ChatGPT's link dialog fires for a feastplanner.app short link.
6. Claude Free usage headroom for one full recipe interview.

I downloaded two pages as evidence: /tmp/claude-0/s/299327219852/scratchpad/dl_pricing/pricing.html (ChatGPT plan data) and /tmp/claude-0/s/299327219852/scratchpad/dl_mistral/pricing.html (Mistral plan table). I did not change the repository and left no processes running.

## Engineering, costs and the prototype

# The recipe-checking connector (MCP): engineering and cost

I left the repository untouched. Everything I built and measured is in `/tmp/claude-0/s/299327219852/scratchpad/connector-proto/`. I started the prototype servers myself and stopped them all, and no node processes are left running.

## Bottom line

- **Who pays.** Feast Planner pays no AI cost: the server never calls a model. Hosting costs about **$0.01 per 1,000 recipes**, or $0.05 if every pessimistic assumption holds. At 10,000 recipes a month that is $0.11 to $0.52, well inside Vercel Pro's $20 monthly credit. The person pays only through their own AI plan's usage. The real costs are build time (about 6 to 8 working days for the version I recommend), upkeep (1 to 2 hours a month) and the limit on who can use it.
- **Who can use it.** Claude allows a custom connector on every plan, including Free, which gets one. ChatGPT documents custom MCP servers only for Business, Enterprise and Edu; Plus and Pro are unclear. Gemini custom apps are limited to adults in the US, in English. So the connector cannot replace the paste MVP. the requester uses ChatGPT, and the connector only helps her if her plan allows custom MCP servers.
- **Handoff recommendation.** Use **(b) a short-lived stash with a short link**, sent by a separate `send_to_feast_planner` tool that is honestly marked as not read-only. Do not rely on (a), the recipe packed into the link. Measured, that link is 513 to 3,081 characters, which is 340 to 2,100 tokens the assistant must retype exactly. In my test, one wrong character lost the whole recipe in 99.6 to 100% of cases.
- **Prototype.** A working server on SDK 2.5.0 serves both protocol versions, 2026-07-28 and 2025-11-25. An incomplete recipe comes back as an error carrying actionable messages. A check costs about 2 ms of server CPU.
- **Worth it?** Yes, as a short follow-up after the MVP, mainly for Claude users and for dictating by voice. It reuses the MVP's format and completeness check, so the extra work is the route, the stash and the landing page. First spend 1 to 2 days testing in real Claude and ChatGPT accounts, because most of the open questions are on their side.

## 1. Getting the checked recipe into Feast Planner without sign-in to the connector

### (a) The recipe in the link (gzip + base64url after `#`)

Measured in `link-lengths.mjs`. Token counts use `o200k_base` as a stand-in, since Claude's tokenizer isn't public.

| Recipe                          | Ingredients / steps | Recipe JSON | Link length | Link tokens | Tokens for the recipe as plain JSON |
| ------------------------------- | ------------------- | ----------- | ----------- | ----------- | ----------------------------------- |
| Small (garlic toast)            | 4 / 3               | 594 B       | 513 chars   | 339         | 149                                 |
| Typical (chicken and dumplings) | 15 / 8              | 2,459 B     | 1,165 chars | 754         | 578                                 |
| Long (Thanksgiving turkey)      | 35 / 25             | 6,438 B     | 2,730 chars | 1,832       | 1,556                               |
| Very long (padded)              | 60 / 40             | 10,413 B    | 3,081 chars | 2,088       | 2,504                               |
| Stash link (b), for comparison  | –                   | –           | 43 chars    | 18          | –                                   |

- **Tokens.** Base64 tokenizes at about 1.5 characters per token. For the small, typical and long samples the link costs more output tokens than the recipe itself. The padded "very long" sample is an exception only because its duplicated rows compress unusually well.
- **Copy fidelity.** I made 2,000 random one-character substitutions and 2,000 deletions in the typical and long links (`mutate.mjs`).
  - Substitutions: 99.6 to 99.7% made the link undecodable. The few that survived hit gzip header bytes.
  - Deletions: 100% undecodable, and cutting the last 10 characters also fails.
  - None decoded to the wrong recipe, because gzip's checksum catches it. The page can say the link is damaged, but it cannot recover the recipe.
  - I could not test a real model's copying here. Retyping 750 to 1,850 tokens of random-looking text takes roughly 10 to 40 seconds. Models also sometimes shorten long strings or break them with "…", so I would not trust it for typical and long recipes.
- **Strengths.** Nothing is stored, so there is no table, cleanup job or privacy retention. The tool stays read-only, so ChatGPT asks for no confirmation. Abuse needs no server state; a crafted link is the same risk as the existing `/save` bookmarklet link.

### (b) A short-lived anonymous stash (recommended)

- **The tool.** `send_to_feast_planner` checks the recipe again, stores it and returns `https://www.feastplanner.app/r/<12-char token>`. The token is 72 random bits. In the prototype, a successful response shrinks from 2,822 B to 578 B.
- **Storage.** A new `RecipeHandoff` table holds the token hash, the recipe JSON, `createdAt` and `expiresAt`, indexed on `expiresAt`.
  - Store only the SHA-256 of the token, as `RecipeShare` already does with `share-token.ts`, so a database leak exposes no live links.
  - It expires after 24 h and is single-use: claiming it moves the recipe into the person's `RecipeDraft` and deletes the row.
  - Cleanup goes into the existing daily `/api/cron/photos` job, so no new cron is needed.
  - At 10,000 recipes a month there are about 334 live rows, roughly 3 MB.
- **Limits.** Real recipes are 0.6 to 10 KB as JSON, so:
  - cap the stored recipe at 32 KB;
  - lower the SDK's request limit from its 4 MiB default to 64 KiB;
  - add a global brake, such as refusing new stashes past 300 in the last hour, with an actionable error.
- **The claim page.** `/r/[token]` works signed out. It sends the person to sign in with the token in the return address, then a button press (a POST) creates the draft and opens `/my-recipes?draft=ID`. Don't claim on GET, because chat apps and link previewers fetch links.
- **What an abuser could do, and the guard for each:**

| Abuse                                           | Guard                                                                                                                                   |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Use it as a 24 h dead drop                      | Only readable by a signed-in Google user, and only as their own private draft                                                           |
| Fill the database                               | Worst case under the caps is about 300/h × 24 h × 32 KB ≈ 230 MB, which is pennies in storage but may hit a small database plan's quota |
| Phishing with a crafted recipe                  | Same risk as (a); the person always reviews it, and nothing is saved automatically                                                      |
| Guess tokens                                    | Not feasible at 72 bits, and claiming requires signing in                                                                               |
| Someone who sees the chat claims it within 24 h | Single-use claim                                                                                                                        |
| Image URLs that make the server fetch or track  | Don't accept `imageUrl` or `sourceUrl` from the tool; `next.config` lets images load from any https host                                |

- **Read-only or not.** The MCP schema says "readOnlyHint: If true, the tool does not modify its environment. Default: false", and `destructiveHint` defaults to true. A stash writes server state, so the honest annotation is `readOnlyHint: false, destructiveHint: false, openWorldHint: false`.
  - **ChatGPT** treats such a tool as a write action and asks for confirmation once per conversation.
  - **Claude** files it under write tools, which the person can set to Always allow, Always ask or Blocked.
  - Splitting the work into `check_recipe` (read-only, loops with the person) and `send_to_feast_planner` (write) puts the one confirmation where it makes sense: "Send this recipe to Feast Planner?".

### (c) Client-side buttons and links

- **URL elicitation** in the 2026-07-28 protocol uses `inputRequired.elicitUrl`. I built and ran it (`elicit-test.mjs`). The 1,165-character link went to the client in a `url`-mode elicitation request, so the model never copied it. The retry returned "The user opened the recipe…". When the call didn't declare the capability, it fell back to a text link.
  - Claude shows these requests in chat on web, desktop and mobile, but only on 2026-07-28. Limits: links up to 8 KiB, about 90 seconds to answer, and the URL is shown before the person opens it.
  - ChatGPT documents no elicitation support.
  - So this is a nice extra on Claude, not a baseline.
- **MCP Apps** are an HTML widget with an "Open in Feast Planner" button, supported by Claude and ChatGPT. Custom connectors in Claude always show an "Open external link" confirmation. This adds a UI resource and its security settings, which is not worth it for v1.

**Recommendation.** Go with (b), split into two tools, with the short link as plain text. Elicitation or a widget can come later if testing shows people miss the link.

## 2. Prototype and measurements

**Versions.** Node 22.23.5, `@modelcontextprotocol/server` 2.5.0 (with core 2.5.0), `@modelcontextprotocol/client` 2.5.0, `@modelcontextprotocol/node` 2.1.2, `mcp-handler` 2.6.0 (published 2026-12-16 18:28 UTC), zod 4.6.7, js-tiktoken 1.0.21.

**Files**, all in `/tmp/claude-0/s/299327219852/scratchpad/connector-proto/`:

- `server.mjs`: the SDK's own `createMcpHandler(factory)` behind `toNodeHandler`.
- `recipe-format.mjs`: the input schema, the check and both kinds of link.
- `samples.mjs`, `client.mjs`, `bench.mjs`, `quirks.mjs`, `custom-error-test.mjs`, `elicit-test.mjs`, `mcp-handler-variant.mjs`, `cost-model.mjs`.
- Results: `run-*.json`, `bench.json`, `link-lengths.out`, `cost-model.out`.

| Call (2026-07-28 protocol, link-in-URL mode)    | Request size | Response size                     | Server time                 |
| ----------------------------------------------- | ------------ | --------------------------------- | --------------------------- |
| `server/discover`                               | 278 B        | 287 B                             | 12 ms, first in the process |
| `tools/list`                                    | 249 B        | 2,863 B                           | 7.6 ms                      |
| `get_recipe_format`                             | 291 B        | 1,064 B                           | 4.8 ms                      |
| `check_recipe`, small, complete                 | 861 B        | 1,498 B                           | 4.4 ms                      |
| `check_recipe`, typical, complete               | 2,726 B      | 2,822 B (578 B with the stash)    | 3.9 ms                      |
| `check_recipe`, incomplete, rejected            | 532 B        | 867 B                             | 2.8 ms                      |
| `check_recipe`, 1,000 ingredients and 300 steps | 1.53 MB      | 375 B                             | 21 ms                       |
| A 5 MiB body                                    | 5.2 MB       | 413 response, "Payload Too Large" | –                           |

- **Warm cost.** Over 1,000 calls each, a complete check (including building the gzip link) took **1.96 ms of CPU per call**, and a rejected one 1.19 ms. Mean round trip was 2.2 and 1.4 ms.
- **Cold start.** In bare Node, from process start to ready took 156 to 209 ms. The first call then took 39 to 86 ms and the second 10 to 13 ms.
- **The 2025 protocol** (`initialize`, plus a GET that gets 405) works from the same handler. Times are similar, and responses come as SSE.
- **Rejections carry the actionable messages.** The incomplete recipe got `isError: true` with "No servings. Ask the user how many people it serves. / No amount for: butter, powdered sugar, lemons. Ask the user how much of each (or "to taste"). / No steps. Ask the user how it is made, step by step." The long sample was caught missing the amount for its pan drippings.
- **Quirks found:**
  - Schema validation runs before the tool's own code. A missing `steps` key, servings sent as `"6"`, or ingredients sent as plain strings come back as generic messages such as "steps: Invalid input: expected array, received undefined".
  - Fix: give the zod schema custom error messages. I verified they pass through, e.g. "steps: No steps. Ask the user how it is made, step by step."
  - My "ingredient not mentioned in any step" warning flagged false positives (crusty bread, chicken thighs). Keep soft warnings on the draft and don't send them to the model, or it will nag the person.
  - The server can force every field to be present, but it cannot tell whether a value was made up. "Never guess" is only an instruction.
- **What it costs the person's AI plan:** tool definitions about 516 tokens in each conversation where the connector is on, the format text 217 tokens, and a rejection 75 tokens.
- **mcp-handler 2.6.0** worked without Next installed (`next` is an optional peer) when called as `handler(Request)`. It served both protocol versions in my run.

**What would differ inside the Next.js app on Vercel:**

- **Route.** `src/app/api/mcp/route.ts` with `export const POST = (req: Request) => handler.fetch(req)`, or `export { handler as GET, handler as POST }` with mcp-handler. The repo has no `proxy.ts` or middleware, so nothing intercepts the route. Use no `withUser` wrapper here.
- **Stateless.** No Redis is needed, and any Fluid instance can serve any call.
- **Cold start is longer** than my bare-Node numbers, because the Next server starts too. Claude wants `server/discover` answered "within a second or two", otherwise it uses `initialize`. The 2025-protocol fallback covers that case.
- **Previews.** Preview deployments behind Vercel Authentication can't be reached by Claude or ChatGPT, which connect from their own cloud. Test on production behind a flag, or on an unprotected preview.
- **Body limit.** Set `maxRequestBodySize: 64 * 1024`.
- **Dependencies.** `@modelcontextprotocol/server` 2.5.0 is about 8.7 MB on disk with core. It is server-only, and the repo's zod ^4.6.5 meets its ^4.2 requirement.
- **Optional monitoring.** Vercel's MCP observability needs mcp-handler 2.4 or later plus `registerMcpOTel()` in `instrumentation.ts`.

## 3. Who pays

**The person** pays only through their own AI plan. Nothing is billed by Feast Planner.

- **Plan limits.**
  - Claude: Free holds one custom connector; every paid plan can add them.
  - ChatGPT: documented for Business, Enterprise and Edu (admins create them). Plus and Pro are unclear, and setup is web-only.
  - Gemini: US, 18+, English, personal accounts.
- **Usage it adds to their plan:**
  - about 516 tokens of tool definitions per conversation;
  - the recipe written as JSON in each check, 150 to 1,560 tokens, two or three times per recipe;
  - with (a), another 340 to 2,100 output tokens for the link; with (b), 18.

**Feast Planner** pays for hosting only. The project is on Pro: `vercel.json` runs an hourly cron, and Hobby refuses to deploy anything more often than daily. Hobby is also "personal or non-commercial use" only under Vercel's Terms §4.

Pro rates (iad1, fetched 2026-12-16):

| Item                                      | Rate                                                                |
| ----------------------------------------- | ------------------------------------------------------------------- |
| Platform fee                              | $20/month, including $20 of usage credit                            |
| Invocations                               | $0.60 per million                                                   |
| Active CPU                                | $0.128 per hour (billed only while code runs)                       |
| Provisioned memory                        | $0.0106 per GB-hour; default 2 GB / 1 vCPU                          |
| Fast Origin Transfer                      | $0.06 per GB, counting request and response bytes                   |
| CDN                                       | 1M requests and 1 TB transfer a month included (Flat Rate CDN tier) |
| WAF rate limiting                         | $0.50 per million allowed requests                                  |
| Tracing (only if turned on for the route) | $0.50 per million span units                                        |
| Postgres storage (Neon Launch, for scale) | $0.35 per GB-month; the repo doesn't name its provider              |

**Cost model** (`cost-model.mjs`). The base assumption is 7 requests per recipe: discover or initialize, tools/list, 1 format call and 2 to 3 checks. It also assumes 10 ms of CPU and 50 to 65 ms of wall time per request, 5 KB transferred, and no sharing of instances. The pessimistic case assumes 12 requests, 25 ms of CPU, 150 ms of wall time, tracing on every call and a WAF rule.

| Recipes a month   | Base, link in URL | Base, with stash | Pessimistic, with stash and tracing |
| ----------------- | ----------------- | ---------------- | ----------------------------------- |
| 100               | $0.001            | $0.001           | $0.005                              |
| 1,000             | $0.01             | $0.01            | $0.05                               |
| 10,000            | $0.11             | $0.11            | $0.52                               |
| Per 1,000 recipes | $0.01             | $0.01            | $0.05                               |

Stash storage stays under 4 MB, about $0.001 a month. The landing page and sign-in are ordinary page requests, which the paste MVP has too.

**Abuse: someone calling the open endpoint directly**

| Scenario                                              | Cost                                                                                                    |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 1M small calls in a month                             | about $1.54                                                                                             |
| 10M small calls (about 4 per second)                  | about $15, plus CDN overage: $18 on-demand, or the next tier at $20/month                               |
| 1M calls with 4 MiB bodies (the SDK default)          | **about $240**: 3.9 TB of origin transfer, plus going past the 1 TB transfer in Pro's included CDN tier |
| Same, with the body cap at 64 KiB                     | about $5                                                                                                |
| One IP held to 60/min by a WAF rule for a whole month | about $14 plus $3 of CDN                                                                                |

How the limits cap this:

- **Body cap** first: it removes the expensive case.
- **WAF per-IP limit.** Hobby allows one rule, Pro 40. Claude and ChatGPT call from shared Anthropic and OpenAI IP ranges, so the limit must leave room for all their users together; 10,000 recipes a month is only about 1.6 requests a minute, so something like 120/min is safe. Someone calling directly uses their own IP.
- **Global stash brake**, as in section 1.
- **Vercel spend management.** It notifies at $200 by default. Set a pause threshold.
- **Abuse through Claude or ChatGPT themselves** is slow, and the abuser pays for the tokens.

## 4. Build and upkeep for Feast Planner

**Reused from the MVP:** the format rules and prompt text (returned by `get_recipe_format`), the completeness check with actionable messages (an extracted `problemsOf`), `RECIPE_LIMITS`, `saveDraft` and the draft review form, and the MVP's "create with your AI" landing page.

**New pieces**, assuming the MVP is done:

| Piece                                                                                                                                                                                      | Effort                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------- |
| `src/app/api/mcp/route.ts` and the tool definitions (zod input schema with custom messages, annotations), with tests that call `handler.fetch(new Request(...))` on both protocol versions | 1 to 1.5 days                 |
| Stash: Prisma model, migration, repository, `/r/[token]` page with sign-in round trip, claim action and single-use, cleanup in the daily cron, tests                                       | 2 to 3 days                   |
| Body cap, global brake, WAF rule (set in the dashboard)                                                                                                                                    | 0.5 day                       |
| "Connect your AI" section: Claude's prefilled add-connector link and ChatGPT steps                                                                                                         | 0.5 day                       |
| Privacy policy: the AI provider is the person's own; the connector receives recipe text and IP addresses; stash kept up to 24 h with no account attached                                   | 0.25 day                      |
| Testing in real clients on a public deployment (Claude web, desktop, iOS, Android; ChatGPT; Gemini if available)                                                                           | 1 to 2 days                   |
| **Total**                                                                                                                                                                                  | **about 6 to 8 working days** |

Option (a) alone would take about 3 to 4 days, but with the unreliable handoff described above.

**Upkeep:**

- **Releases.** The SDK has shipped 7 stable releases since 2026-07-27, and mcp-handler 7 since 2026-09-18. Budget 1 to 2 hours a month for updates, plus a client re-test each quarter of about half a day.
- **Protocol versions.** Keep serving both 2026-07-28 and 2025-11-25. Claude still sometimes uses `initialize`, and ChatGPT's docs cite only the 2025 specs.
- **Client quirks.** ChatGPT caches tool definitions, so after a schema change each person must Refresh the connector, which argues for backward-compatible tool changes. Mobile setup is beta in Claude and absent in ChatGPT.
- **Directories are optional.** Claude's needs a title and readOnlyHint or destructiveHint on every tool, plus a privacy policy and docs. OpenAI's needs identity verification and accurate annotations.

## 5. Complexity for the person

|                        | One-time setup                                                                                                                                   | Each recipe                                                                                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Paste MVP**          | None                                                                                                                                             | Copy the prompt, paste it into the assistant, answer its questions, copy the result, paste it into Feast Planner, review, save: two app switches and two copy/pastes |
| **Connector, Claude**  | Prefilled "Add custom connector" link from Feast Planner, review, Add: about 3 clicks on web or desktop; mobile setup is beta; Free has one slot | Ask for the recipe, answer questions, maybe approve the send tool once, tap the short link, sign in if that browser isn't signed in, review, save                    |
| **Connector, ChatGPT** | Web only, about 7 steps: Plugins, +, Add custom MCP server, name and URL, no auth, acknowledge the risk, create; only on plans that allow it     | Same as Claude, with one confirmation per conversation for the write tool                                                                                            |

The connector enforces "ask what's missed" in the loop, because a rejected check tells the assistant what to ask. The MVP can only report what's missing after the paste.

One risk to test: on a phone, a link from the Claude or ChatGPT app opens in an in-app or system browser, not the installed Feast Planner app, so people may land signed out. Google sign-in should work there, but I did not test it.

## 6. Is it worth pursuing over the paste MVP?

Not instead of it, but as a follow-up. Running cost is negligible on either side, so cost doesn't decide it.

**For:** it enforces completeness before the handoff, the short link removes two copy/pastes, and dictating by voice in Claude is a natural fit.

**Against:** limited reach (ChatGPT Free and Go, and Gemini outside the US), 6 to 8 days to build, ongoing upkeep, and a new open endpoint to rate-limit.

Suggested next step after the MVP ships: a 1 to 2 day spike on production behind a flag, tested in real Claude and ChatGPT Plus accounts. Check:

- whether the person can add the connector on their plan;
- whether the assistant calls the check and asks the follow-up questions;
- how the link shows up;
- sign-in on mobile.

Build the stash version only if those pass.

## Not verified

- Whether real models copy a 750 to 1,850 token link correctly. I measured only what a corruption does.
- ChatGPT's support for elicitation and for the 2026-07-28 protocol, and whether Plus and Pro can use write tools.
- Claude's default approval setting for custom connector tools.
- Cold start inside Next.js on Vercel.
- Which Postgres provider and plan the app uses.
- Mobile sign-in from links opened inside the AI apps.

## Fact-check

- **claim:** Claude lets anyone add a remote MCP server by URL as a custom connector on Free (one only), Pro, Max and Ultra; on Team and Enterprise an Owner adds it and members connect. 'No sign-in' is a documented authentication choice.
  **verdict:** confirmed
  **sources:** https://claude.com/docs/connectors/custom/add-unlisted.md, https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp
  **correction:** Exact text: 'No sign-in: anyone with access to the server URL can use the connector'. On Free 'you can add one custom connector'. On Enterprise, members whose custom role can manage libraries can also add one. The server must be reachable on port 443 from Anthropic's infrastructure.

- **claim:** Claude supports a prefilled install link (claude.ai/customize/connectors?modal=add-custom-connector&connectorName=NAME&connectorUrl=ENCODED_URL) with an external-link notice and user confirmation, and a signed-out user signs in first. A no-sign-in connector connects as soon as it is added, with no page to visit.
  **verdict:** corrected
  **sources:** https://claude.com/docs/connectors/building/directory-vs-custom, https://claude.com/docs/connectors/getting-started.md, https://claude.com/docs/connectors/custom/add-unlisted.md
  **correction:** The link format, the notice, the confirmation and the sign-in-first behavior are confirmed verbatim. The sentence 'connects as soon as you select the button, with no page to visit' comes from the directory flow. The custom-connector steps end with '6. Connect: If the connector shows Connect, click it', so a no-sign-in custom connector may need one more click. It still needs no page visit.

- **claim:** Claude custom connectors are added mainly on web and desktop; mobile install is beta; connectors added on web/desktop are available on iOS/Android at next login; interactive connectors work on iOS and Android.
  **verdict:** confirmed
  **sources:** https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities, https://claude.com/docs/connectors/interactive.md, https://claude.com/docs/connectors/getting-started.md
  **correction:** Help text: 'Installing connectors on mobile is currently in beta—Claude Desktop and web remain the primary path for custom connectors.' getting-started also lists 'Claude mobile app: remote connectors'.

- **claim:** Claude: connector toggled per conversation from + menu (no @-mention); tools start at 'Needs approval' with Allow once / Always allow; in Auto mode (can be default on Pro, Max, Ultra, Team) Claude can use a Needs-approval tool without asking unless a safety check flags it.
  **verdict:** confirmed
  **sources:** https://claude.com/docs/connectors/getting-started.md, https://claude.com/docs/connectors/interactive.md, https://claude.com/docs/cowork/overview
  **correction:** Nuances: 'A tool starts at Needs approval, unless its connector comes with that tool already allowed.' Manual is the default on Enterprise. If the message box shows Chat and Cowork, a Chat conversation has no Permission mode and follows the connector's Tool permissions.

- **claim:** Claude review criteria: read-only tools 'can run without per-call confirmation', destructive tools can require it, depending on user, org and conversation settings.
  **verdict:** confirmed
  **sources:** https://claude.com/docs/connectors/building/review-criteria

- **claim:** Claude voice mode (beta, 2026-07-23) can use connected tools on mobile, desktop and web; Free gets Haiku and one connected tool; neither source says custom connectors work in voice.
  **verdict:** confirmed
  **sources:** https://claude.com/changelog/voice-mode-models-tools-languages, https://support.claude.com/en/articles/11101966-use-voice-mode
  **correction:** The help article also says 'Connected tools work the same way in voice mode as they do in text chat' and 'Voice conversations count toward your regular usage limits'. Neither source says anything specific about custom connectors or approvals in voice.

- **claim:** Claude MCP Apps from custom connectors render and can be marked 'Unverified'; ui/open-link shows an 'Open external link' modal with the URL; only directory connectors can allowlist destinations.
  **verdict:** confirmed
  **sources:** https://claude.com/docs/connectors/interactive.md, https://claude.com/docs/connectors/building/mcp-apps/external-links.md, https://claude.com/docs/connectors/building/directory-vs-custom
  **correction:** Even a directory allowlist bypasses the modal only when the request follows a real user gesture.

- **claim:** Claude URL-mode elicitation shows the link to the person in claude.ai web, desktop and mobile chat, only on MCP 2026-07-28; plan for ~90 s, links <= 8 KiB, no links to Anthropic sites.
  **verdict:** confirmed
  **sources:** https://claude.com/docs/connectors/building/elicitation.md
  **correction:** Also documented: Claude may use the older initialize handshake, which gets no forms or links. When the person continues, Claude re-sends the tool call, so the server should return isError if the page work isn't done. When Claude refuses a link, the person can decline but not continue. It is not shown in Cowork when Cowork is separate from chat.

- **claim:** On Claude iPhone/Android apps, link cards (GA 2026-11-24 on Free, Pro, Max, Team) ask for confirmation before opening a link outside the app; plain-link behavior on web is undocumented.
  **verdict:** corrected
  **sources:** https://claude.com/changelog/cards-come-to-iphone-and-android
  **correction:** The date and plans are confirmed. On iPhone, 'Tapping a link card asks before it opens the link outside the app.' On Android, the person can choose to remember a site, and that site then opens without a prompt.

- **claim:** Claude directory submission: any paid plan at claude.ai/directory/manage; no auth OK for public data; every tool needs title and readOnlyHint/destructiveHint, plus docs URL, privacy policy, support contact, icon, seven compliance acknowledgments; automated scan lists as Community by default; review times vary; only directory connectors are discoverable/suggested.
  **verdict:** confirmed
  **sources:** https://claude.com/docs/connectors/building/submission.md, https://claude.com/docs/connectors/building/review-criteria, https://claude.com/docs/connectors/building/directory-vs-custom
  **correction:** Exact text: 'OAuth 2.0 if your tools act on a user's account, or no authentication for public data'. An 'Allowed link URIs' list is optional and suppresses the open-link prompt for your own origins.

- **claim:** Claude help says tools and connectors are token-intensive and count toward the same usage limits; Free has limited usage every 5 hours and every week with no published numbers.
  **verdict:** corrected
  **sources:** https://support.claude.com/en/articles/11647753-understanding-usage-and-length-limits, https://claude.com/pricing, https://support.claude.com/en/articles/11101966-use-voice-mode
  **correction:** The help article says 'Tools and connectors are token-intensive' and that managing them helps both context and usage limits. Its 'counts towards the same usage limit' sentence is about usage across Claude surfaces, not specifically about tools. The pricing page confirms Free has 'Limited usage every 5 hours and every week', with no numbers. Pro costs $20/month billed monthly.

- **claim:** ChatGPT custom MCP servers support No authentication, OAuth, or mixed; setup at chatgpt.com/plugins: +, Add custom MCP server, name, URL, auth, risk warning checkbox 'I understand and want to continue', Create as a plugin, install; 'Elevated risk' label.
  **verdict:** confirmed
  **sources:** https://developers.openai.com/api/docs/guides/developer-mode.md, https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt
  **correction:** The 'Elevated risk' label appears on the developer doc page, not in the help article. The help article says Developer Mode no longer needs to be turned on first.

- **claim:** OpenAI help center: custom MCP connections for Business and Enterprise/Edu on web; Business only admins/owners create them. chatgpt.com/pricing marks 'Developer mode (beta)' unavailable on Free/Go, available on Plus/Pro/Business/Enterprise; forum reports show inconsistent Plus/Pro access.
  **verdict:** confirmed
  **sources:** https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt, https://chatgpt.com/pricing, https://community.openai.com/t/custom-mcp-on-plus-can-we-clarify-what-s-supported/1433533
  **correction:** I re-fetched the embedded pricing JSON on 2026-12-16. 'Developer mode (beta)' shows Dash for free and go, and Checkmark for plus, pro, business and enterprise. A Plus user posted on 2026-12-16 that ChatGPT says custom MCP is Business/Enterprise/Edu only, yet their tools work. No staff reply.

- **claim:** ChatGPT custom MCP servers cannot be connected on mobile ('No - web only'); the person @-mentions the plugin and selection applies only to that message.
  **verdict:** confirmed
  **sources:** https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt
  **correction:** FAQ verbatim: 'Can I connect custom MCP servers on mobile? No - web only.' Also: 'App selection applies to the message where you use it... @mention the app again when a follow-up needs new data or another app action.'

- **claim:** ChatGPT treats any tool without readOnlyHint as a write requiring confirmation; approval can be remembered for the rest of a conversation, but new and refreshed conversations ask again.
  **verdict:** confirmed
  **sources:** https://developers.openai.com/api/docs/guides/developer-mode.md
  **correction:** Verbatim: 'New conversations will prompt for confirmation again. Refreshing the same conversation will also prompt for confirmation again on subsequent turns.'

- **claim:** ChatGPT Live voice supports plugins on web, iOS and Android (2026-09-23); approvals on screen, 'spoken approval is not supported'; no source confirms custom MCP plugins in voice.
  **verdict:** confirmed
  **sources:** https://help.openai.com/en/articles/6825453-chatgpt-release-notes, https://help.openai.com/en/articles/20001274-chatgpt-voice
  **correction:** The release note adds: 'Free and Go users can use Voice in Chat with the plugins their plan supports' and 'Existing app connections, permissions, and usage limits apply.'

- **claim:** ChatGPT may ask users to approve links; OpenAI flags URLs not seen by an independent public web index with 'The link isn't verified'; developers report 'Check this link is safe' on app links; a unique per-draft URL would likely trigger it.
  **verdict:** corrected
  **sources:** https://help.openai.com/en/articles/10984597-chatgpt-generated-links, https://openai.com/index/ai-agent-link-safety, https://community.openai.com/t/apps-sdk-check-this-link-is-safe-dialog/1365507
  **correction:** The independent-index check (post of 2026-01-28) is described for URLs an agent fetches automatically. The help article only says ChatGPT 'will ask you to approve certain links' and does not mention the index. The developer reports (Nov 2025 to Feb 2026) concern widget links, and several were fixed by declaring the destination in the widget CSP (connect_domains/resource_domains, under _meta). Whether a plain link in a model message triggers the dialog is not documented. 'Likely' is an inference, not a documented fact.

- **claim:** ChatGPT plugin UIs open links with window.openai.openExternal; trusted destinations need redirect_domains in _meta['openai/widgetCSP']; widgets render on iOS, with a staff-acknowledged rendering issue in Aug 2026.
  **verdict:** confirmed
  **sources:** https://developers.openai.com/plugins/reference, https://community.openai.com/t/plugin-mcp-tool-call-ui-rendering-issue-on-the-chatgpt-ios-app/1389774
  **correction:** Reference text: '_meta.ui.csp does not support redirect_domains ... you must still set _meta["openai/widgetCSP"].redirect_domains'. The iOS issue was posted on 2026-08-10. OpenAI_Support replied the same day with workarounds, and no fix is confirmed.

- **claim:** ChatGPT directory publishing requires OpenAI Platform identity verification, privacy policy, accurate readOnly/destructive/openWorld hints, public domain; demo account only if auth required; no SLA, no expedited review, EU-residency projects cannot submit; guidelines reject trial/demo plugins and require standalone value no worse than the publisher's website.
  **verdict:** confirmed
  **sources:** https://developers.openai.com/plugins/deploy/app-review.md, https://developers.openai.com/plugins/plugin-guidelines
  **correction:** Submitting needs the api.apps.write permission, which org owners have by default. The guidelines (6.3) say readOnlyHint false for 'persisting artifacts'.

- **claim:** ChatGPT pricing lists 'Discover & use Plugins' on Free and Go, but a help article says 'plugin extensions are not available to these plans', so whether a directory listing serves Free users is ambiguous.
  **verdict:** corrected
  **sources:** https://chatgpt.com/pricing, https://help.openai.com/en/articles/20001497-troubleshooting-plugins-and-apps-in-chatgpt, https://help.openai.com/en/articles/6825453-chatgpt-release-notes
  **correction:** The help sentence sits under 'A plugin view or event-triggered task is unavailable'. 'Plugin extensions' means views/panels and event-triggered tasks, the extension features added 2026-09-29, not basic plugin use. The pricing JSON marks 'Discover & use Plugins' on Free and Go. The 2026-09-23 release note says Free and Go use 'the plugins their plan supports'. So a directory listing would likely reach Free/Go for plain tool calls, but rich views may not. Custom MCP (Developer mode) remains unavailable on Free/Go.

- **claim:** Gemini app custom apps: added only on web (Settings > Connected Apps > Add a custom app > URL > Next), then work on web and mobile; 18+, US, personal account, English, History on; @ to invoke; write actions always need manual confirmation; no plan named; no-auth not stated.
  **verdict:** confirmed
  **sources:** https://support.google.com/gemini/answer/17209137?hl=en&co=GENIE.Platform%3DDesktop
  **correction:** If 'Connected Apps' is missing, the page says to look under Personal Intelligence > Connected Apps. Credentials go under Advanced features only 'If the server doesn't support Dynamic Client Registration'. The page names no plan.

- **claim:** A tester (2026-12-06, Japan, Google AI Pro) connected an authless MCP server to Gemini without OAuth credentials; a read tool ran without confirmation; Google support said custom-app tool calls count toward Gemini usage; another guide's free account lacked the custom-app option while a paid one had it.
  **verdict:** confirmed
  **sources:** https://note.com/uobnnisiuk/n/n07fc4aa18a94?hl=en, https://stas.run/en/guides/gemini-custom-mcp-connector
  **correction:** These are anecdotes only. The stas.run guide (tested 2026-12-09/11) found no custom option on a free account but did find one on Ultra, including outside the US. It also reports that Gemini may ask before read tools on first use, which differs from the note.com result.

- **claim:** Google Connected Apps Platform opened as public preview 2026-10-28 for US developers via waitlist; requires domain-verification file, ToS and privacy URLs, icon, >=3 capabilities and >=3 example prompts.
  **verdict:** confirmed
  **sources:** https://techcrunch.com/2026/10/28/as-ai-agents-reshape-the-web-google-opens-gemini-and-search-to-more-apps/, https://developers.google.com/connected-apps/gpc/prerequisites
  **correction:** Details: a 512x512 icon of 1 MB or less, and a JSON challenge token served with HTTP 200 and no redirects. The prerequisites page itself doesn't mention the waitlist or a US-only limit; TechCrunch does.

- **claim:** Mistral Le Chat lets account owners on Free and Pro (admins by default) add a custom MCP connector with no auth, bearer/basic, or OAuth 2.1 with DCR; each function asks unless 'Always allow'; pricing shows 'Custom MCP connectors (beta)' on Free, Pro, Team, Enterprise.
  **verdict:** confirmed
  **sources:** https://docs.mistral.ai/le-chat/knowledge-integrations/connectors/mcp-connectors, https://mistral.ai/pricing
  **correction:** Naming: Mistral's docs and pricing now call the product 'Vibe' (with 'Work' mode). The page no longer uses 'Le Chat'. I parsed the pricing table and found the same checkmark icon in all four plan columns. Mobile isn't mentioned.

- **claim:** Perplexity adds remote MCP connectors from Plugins with None/API Key/OAuth plus acknowledgment (third parties say Pro/Max/Enterprise required); Grok has 'Bring Your Own MCP' at grok.com/connectors; consumer Microsoft Copilot has no documented way to add an arbitrary MCP server.
  **verdict:** corrected
  **sources:** https://www.perplexity.ai/help-center/en/articles/13915507-adding-custom-remote-connectors.md, https://docs.grok.com/grok/connectors.md
  **correction:** Perplexity's auth options and checkbox are confirmed. The official page names no plan, so the plan requirement is unverified. Grok's page doesn't use the phrase 'Bring Your Own MCP'. It says 'bring your own Model Context Protocol (MCP) server' via grok.com/connectors > New Connector > Custom, 'available to all Grok users', and doesn't say whether no-auth is allowed. I did not re-check the Copilot point.

- **claim:** In every app the person's own AI plan pays for model tokens including tool calls; Feast Planner's direct cost is hosting the MCP endpoint, which Vercel bills as a normal function, with no per-token AI cost.
  **verdict:** confirmed
  **sources:** https://vercel.com/docs/mcp/deploy-mcp-servers-to-vercel, https://help.openai.com/en/articles/20001497-troubleshooting-plugins-and-apps-in-chatgpt, https://support.claude.com/en/articles/11101966-use-voice-mode
  **correction:** Vercel: 'Your MCP route uses standard Vercel Functions pricing.' OpenAI: 'App use may count toward your ChatGPT plan limits.' The Gemini point rests on one user's report of a Google support answer.

- **claim:** A check_recipe tool that stores the recipe server-side cannot honestly carry readOnlyHint; OpenAI defines read-only as only retrieving/computing and changing nothing outside the conversation; ChatGPT treats tools without the hint as writes needing confirmation.
  **verdict:** confirmed
  **sources:** https://developers.openai.com/plugins/reference, https://developers.openai.com/plugins/plugin-guidelines, https://developers.openai.com/api/docs/guides/developer-mode.md
  **correction:** Guidelines 6.3 explicitly say to use readOnlyHint false for 'persisting artifacts'.

- **claim:** check_recipe cost 1.96 ms server CPU complete / 1.19 ms rejecting over 1,000 warm calls; mean round trips 2.19 / 1.41 ms; cold start 156-209 ms then 39-86 ms first call.
  **verdict:** confirmed
  **sources:** /tmp/claude-0/s/299327219852/scratchpad/connector-proto/bench.json
  **correction:** The figures match bench.json. I did not re-run the benchmark. These are local bare-Node numbers, not Vercel measurements.

- **claim:** One createMcpHandler serves 2026-07-28 (server/discover, JSON) and 2025-11-25 (initialize, SSE, GET 405); sizes: tools/list 2,863 B, get_recipe_format 1,064 B, complete check 2,822 B (fragment) / 578 B (stash), rejected 867 B.
  **verdict:** confirmed
  **sources:** /tmp/claude-0/s/299327219852/scratchpad/connector-proto/run-modern-fragment.json, /tmp/claude-0/s/299327219852/scratchpad/connector-proto/run-legacy-fragment.json, /tmp/claude-0/s/299327219852/scratchpad/connector-proto/run-modern-stash.json
  **correction:** The saved runs show negotiated 2026-07-28 via server/discover, legacy 2025-11-25 with a 405 on GET, and the byte sizes stated. The saved output doesn't show the SSE content type itself. The prototype's fragment mode annotates check_recipe readOnlyHint:true, which suits fragment mode only.

- **claim:** Incomplete recipe returns isError:true with actionable messages; missing/mistyped fields are caught first by SDK zod validation and get generic text unless the schema has custom messages, which pass through.
  **verdict:** confirmed
  **sources:** /tmp/claude-0/s/299327219852/scratchpad/connector-proto/custom-error-test.mjs, /tmp/claude-0/s/299327219852/scratchpad/connector-proto/run-modern-fragment.json
  **correction:** I re-ran custom-error-test.mjs and the custom messages came through, prefixed by 'Input validation error: Invalid arguments for tool check_recipe:'.

- **claim:** SDK createMcpHandler refuses bodies over 4 MiB with 413 by default (maxRequestBodySize 4,194,304); a 64 KiB cap is safe for 0.6-10 KB recipes.
  **verdict:** confirmed
  **sources:** /tmp/claude-0/s/299327219852/scratchpad/connector-proto/node_modules/@modelcontextprotocol/server/dist/createMcpHandler-lAOIDVWM.d.mts, https://vercel.com/docs/functions/limitations.md
  **correction:** Separately, Vercel Functions accept request bodies up to 4.5 MB by default and return 413 FUNCTION_PAYLOAD_TOO_LARGE above that.

- **claim:** Packed links are 513/1,165/2,730/3,081 chars = 339/754/1,832/2,088 o200k tokens, more than plain JSON for small/typical/long; stash link 43 chars, 18 tokens.
  **verdict:** confirmed
  **sources:** /tmp/claude-0/s/299327219852/scratchpad/connector-proto/link-lengths.mjs, /tmp/claude-0/s/299327219852/scratchpad/connector-proto/link-lengths.out
  **correction:** I re-ran the script and got identical numbers. JSON tokens were 149/578/1,556/2,504.

- **claim:** A single wrong character makes the packed link undecodable in 99.6-100% of cases (1,992/2,000 substitutions, 2,000/2,000 deletions); none decoded to a wrong recipe.
  **verdict:** corrected
  **sources:** /tmp/claude-0/s/299327219852/scratchpad/connector-proto/mutate.mjs
  **correction:** The mutations are random, so the rate varies from run to run. My re-run gave 1,983/2,000 substitutions failing (99.15%), 17 decoding to the identical recipe (harmless), and 2,000/2,000 deletions failing, with no wrong recipe. The long link gave 1,995/2,000. So the conclusion holds: about 99-100% fail detectably, and none decode wrong.

- **claim:** URL-mode elicitation (2026-07-28 input_required with elicitUrl) gives the client the link so the model never copies it; the SDK falls back cleanly when the capability isn't declared; in Claude it works in chat on web/desktop/mobile only on 2026-07-28, links <= 8 KiB, ~90 s.
  **verdict:** confirmed
  **sources:** /tmp/claude-0/s/299327219852/scratchpad/connector-proto/elicit-test.mjs, https://claude.com/docs/connectors/building/elicitation.md
  **correction:** In my re-run, the declared case showed a url elicitation with 1,165 chars, and the undeclared case returned the plain 'Give the user this link' text.

- **claim:** ChatGPT's documentation does not say it supports MCP elicitation; its plugin reference links only the 2025-06-18 and 2025-11-25 specs.
  **verdict:** confirmed
  **sources:** https://developers.openai.com/plugins/reference, https://developers.openai.com/api/docs/guides/custom-mcp-server.md
  **correction:** A grep of the reference finds no 'elicitation' and no '2026-07-28'. The custom MCP page lists 'SSE and streaming HTTP' only.

- **claim:** MCP ToolAnnotations: readOnlyHint = 'does not modify its environment' (default false); destructiveHint default true; a stash tool should declare readOnlyHint false, destructiveHint false.
  **verdict:** confirmed
  **sources:** https://raw.githubusercontent.com/modelcontextprotocol/modelcontextprotocol/main/schema/2026-07-28/schema.ts
  **correction:** destructiveHint is 'meaningful only when readOnlyHint == false'; false means 'performs only additive updates'.

- **claim:** For a no-sign-in server, the MCP spec says a state handle is necessarily a bearer token needing sufficient entropy and bounded lifetime; servers MUST rate limit tool invocations.
  **verdict:** confirmed
  **sources:** https://modelcontextprotocol.io/specification/2026-07-28/server/tools
  **correction:** The spec also says the retention policy should be stated in the creating tool's description (e.g. 'expire after 24 hours'), and that expired or unknown handles should return a tool execution error.

- **claim:** Claude lets people set each tool or group (read-only, write/delete) to Always allow, Always ask or Blocked; the default for custom connectors couldn't be confirmed.
  **verdict:** corrected
  **sources:** https://claude.com/docs/connectors/interactive.md, https://claude.com/docs/connectors/getting-started.md, https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities
  **correction:** The default is documented: 'A tool starts at Needs approval, unless its connector comes with that tool already allowed.' Personal choices are Always allow, Needs approval and Blocked. 'Always ask (previously Needs approval)' is the Team/Enterprise owner label, and some accounts also offer a separate 'Always ask'. Whether a readOnlyHint tool on a custom connector starts pre-allowed in chat is not documented.

- **claim:** Vercel Pro iad1: Active CPU $0.128/h, memory $0.0106/GB-h, invocations $0.60/M, Fast Origin Transfer $0.06/GB (request and response bytes), WAF rate-limit $0.50/M allowed; Pro $20/month with $20 credit; Flat Rate CDN tier 1M CDN requests and 1 TB; default 2 GB / 1 vCPU.
  **verdict:** confirmed
  **sources:** https://vercel.com/docs/pricing/regional-pricing/iad1, https://vercel.com/docs/functions/usage-and-pricing, https://vercel.com/docs/plans/pro-plan, https://vercel.com/docs/pricing/flat-rate-cdn, https://vercel.com/docs/manage-cdn-usage, https://vercel.com/docs/functions/configuring-functions/memory
  **correction:** The Flat Rate CDN capacity covers CDN requests and Fast Data Transfer. Fast Origin Transfer, the function traffic, is billed separately. The $20 credit is shared with all of the app's other usage, and extra deploying seats cost $20/month each.

- **claim:** Hobby includes 1M invocations, 4 CPU-hours, 360 GB-hours a month, pauses a team that exceeds them, and is limited to 'personal or non-commercial use' (Terms §4).
  **verdict:** confirmed
  **sources:** https://vercel.com/docs/plans/hobby, https://vercel.com/docs/functions/usage-and-pricing, https://vercel.com/legal/terms
  **correction:** Hobby also includes 10 GB of Fast Origin Transfer. A paused Hobby team doesn't resume on its own.

- **claim:** Feast Planner's Vercel project is on Pro or higher: vercel.json schedules /api/cron/reminders hourly, and Hobby fails deployment for crons more often than daily.
  **verdict:** confirmed
  **sources:** /home/user/food-picker/vercel.json, https://vercel.com/docs/cron-jobs/usage-and-pricing
  **correction:** vercel.json has '0 * * * *' for /api/cron/reminders. The docs say Hobby crons that run more than once a day 'will fail deployment'. This is an inference about the plan, not seen on the account.

- **claim:** MCP spans count as tracing usage only when tracing has a sampling rule for the route: $0.50 per million span units on Pro, 1M included on Hobby; mcp-handler 2.4+ emits one SERVER span per MCP message without tool arguments or results.
  **verdict:** confirmed
  **sources:** https://vercel.com/docs/observability/mcp, https://vercel.com/docs/tracing.md
  **correction:** Tracing 'with no rules ... collects nothing'. Tracing is on by default only for new projects on Next.js 16.5+, and the repo is on 16.3.8. A span unit is up to 2 KiB. 'telemetry: false' on createMcpHandler stops MCP spans.

- **claim:** Estimated hosting cost ~$0.01 per 1,000 recipes ($0.05 pessimistic): $0.11-0.52/month at 10,000 recipes, inside Pro's $20 credit; stash storage under 4 MB.
  **verdict:** confirmed
  **sources:** /tmp/claude-0/s/299327219852/scratchpad/connector-proto/cost-model.out, https://vercel.com/docs/pricing/regional-pricing/iad1
  **correction:** The model's inputs match the verified iad1 rates, and the arithmetic is consistent. Note that the $20 credit is shared with the rest of the app, so this is marginal cost, not free.

- **claim:** Abuse cost is driven by body size: 1M calls with 4 MiB bodies ~ $240 in origin transfer vs ~ $5 with a 64 KiB cap; 1M small calls ~ $1.50; one IP held to 60/min for a month ~ $17.
  **verdict:** corrected
  **sources:** /tmp/claude-0/s/299327219852/scratchpad/connector-proto/cost-model.out, https://vercel.com/docs/manage-cdn-usage, https://vercel.com/docs/functions/limitations.md
  **correction:** The arithmetic is right, but the $5 figure assumes oversize bodies aren't billed. Vercel counts the request 'Headers & Body' as incoming Fast Origin Transfer, forwards bodies up to 4.5 MB, and doesn't document whether bytes of a body the app rejects early are billed. An attacker can send big bodies whatever the app cap is. The 60/min scenario also omits the WAF charge of $0.50/M allowed requests (~$1.30), and it assumes Pro's 1M included CDN requests are used only by the attack.

- **claim:** Vercel WAF rate limiting is on all plans, fixed window, keyed by IP or JA4: 1 rule on Hobby (1M allowed included), 40 on Pro (usage-based). Claude connects from Anthropic's IP ranges, so per-IP limits are shared across a client's users.
  **verdict:** confirmed
  **sources:** https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting, https://claude.com/docs/connectors/custom/add-unlisted.md
  **correction:** Rate-limit counters are tracked per region. Token bucket requires Enterprise. That per-IP limits are shared across a client's users follows from 'Claude connects to the server from Anthropic's infrastructure'.

- **claim:** Package versions: @modelcontextprotocol/server 2.5.0 (2026-12-08; seven stable v2 releases since 2026-07-27), client 2.5.0, node 2.1.2, mcp-handler 2.6.0 (published 2026-12-16); mcp-handler needs server ^2 and zod ^4.2; next is an optional peer.
  **verdict:** corrected
  **sources:** https://www.npmjs.com/package/mcp-handler, https://www.npmjs.com/package/@modelcontextprotocol/server
  **correction:** Versions and dates are confirmed on npm: mcp-handler 2.6.0 on 2026-12-16T18:28Z, and server stable releases 2.0.0, 2.1.0, 2.2.0, 2.3.0, 2.3.1, 2.4.0 and 2.5.0. mcp-handler's only required peer is @modelcontextprotocol/server ^2.0.0. next, @vercel/otel and @opentelemetry/api are optional peers. zod ^4.2.0 is a dependency of @modelcontextprotocol/server, not of mcp-handler directly. mcp-handler needs Node 20 or later.

- **claim:** In Claude, an MCP App's ui/open-link from a custom connector always shows an 'Open external link' confirmation; only directory connectors can allowlist; ChatGPT supports MCP Apps (_meta.ui.resourceUri) and opens links through window.openai.openExternal.
  **verdict:** confirmed
  **sources:** https://claude.com/docs/connectors/building/mcp-apps/external-links.md, https://developers.openai.com/plugins/reference

- **claim:** The connector adds ~516 tokens of tool definitions per conversation where it's on, plus 217 for the format text and 75 per rejected check, charged to the person's plan; Feast Planner calls no model.
  **verdict:** confirmed
  **sources:** /tmp/claude-0/s/299327219852/scratchpad/connector-proto/toolslist-tokens.mjs, /tmp/claude-0/s/299327219852/scratchpad/connector-proto/tokens.mjs, https://claude.com/docs/connectors/getting-started.md
  **correction:** I re-ran against the local prototype and got 516 / 217 / 75. These counts use o200k_base, OpenAI's tokenizer, so Claude and Gemini counts will differ. Claude's 'Only when a chat needs them' setting can defer loading tool definitions.

- **claim:** Who can add a connector: Claude every plan (Free one); ChatGPT documents custom MCP for Business/Enterprise/Edu with Plus/Pro unclear, web only; Gemini US-only, 18+, English, web. So the paste MVP remains necessary.
  **verdict:** confirmed
  **sources:** https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp, https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt, https://chatgpt.com/pricing, https://support.google.com/gemini/answer/17209137
  **correction:** Two additions. ChatGPT's own pricing data marks Developer mode on Plus and Pro, but not on Free or Go. Mistral (Vibe) offers custom MCP on its Free plan.

- **claim:** The repo already has hashed-token links (RecipeShare / share-token.ts), per-user drafts (RecipeDraft, saveDraft), a daily cleanup cron (/api/cron/photos), no proxy.ts or middleware; no per-IP rate limiter; next.config allows remote images from any https host.
  **verdict:** confirmed
  **sources:** /home/user/food-picker/prisma/schema.prisma, /home/user/food-picker/src/server/recipe-share/share-token.ts, /home/user/food-picker/src/server/recipe-draft/draft-service.ts, /home/user/food-picker/next.config.mjs, /home/user/food-picker/vercel.json
  **correction:** share-token.ts hashes tokens with SHA-256 (hashOf). next.config has remotePatterns { protocol: 'https', hostname: '**' }. No proxy.ts or middleware.ts exists at the root or under src.

- **claim:** Building the recommended version is about 6-8 working days once the paste MVP exists, plus 1-2 hours a month of upkeep.
  **verdict:** unverified
  **sources:** /tmp/claude-0/s/299327219852/scratchpad/connector-proto/server.mjs, /home/user/food-picker/src/server/recipe-draft/quick-add.ts
  **correction:** This is an effort estimate, and no source can confirm it.
