# AI recipe notes (temporary)

These are the research notes behind the "With your AI assistant" feature (PR #54) and the possible recipe-checking connector (MCP). They're kept here only so they survive container restarts. The connector test was planned on 2026-12-21 (`5-connector-test-spec.md`). **Delete this folder in the connector PR, or now if the test is dropped.**

Files 1 to 4 were written on 2026-12-16; file 5 on 2026-12-21. AI apps change their plans and connector support often, so recheck the facts in the fact-check sections before relying on them.

Names of the people in the original user request have been replaced with "the requester" and "the person they share with".

## What's here

| File                                                 | What it is                                                                                                                                                                                                                                                  |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [1-feasibility.md](1-feasibility.md)                 | Can recipes be written with the user's own AI at no AI cost to Feast Planner? Options, concerns, limits, a codebase map, and fact-checked claims about ChatGPT, Claude and Gemini plans.                                                                    |
| [2-connector-verdict.md](2-connector-verdict.md)     | Is a no-sign-in recipe-checking connector worth building after paste? The user journey and setup per AI app, who pays what, the engineering, the prototype's measurements and a fact-check. Verdict: a 1–2 day test aimed at Claude users, not ChatGPT.     |
| [3-phase-1-spec.md](3-phase-1-spec.md)               | The approved spec for the paste feature, now built and merged in PR #54. The connector would reuse its recipe format and checks.                                                                                                                            |
| [4-prototype.md](4-prototype.md)                     | The throwaway connector prototype's code and its measured outputs, kept as text so the app's lint and build ignore it.                                                                                                                                      |
| [5-connector-test-spec.md](5-connector-test-spec.md) | The connector test spec, with the facts rechecked on 2026-12-21, the owner's 21 decisions, the build plan, the owner's test script and the go/no-go gates. Waiting for the owner's approval. Its `/tmp/...` paths point at scratch files that weren't kept. |

## The prototype

`4-prototype.md` holds each file of the prototype under its own heading. To run it again, copy them out into a folder, then `npm install`, `node server.mjs` (the MCP server) and `node client.mjs` (calls it as an AI app would).

- `bench.mjs`, `tokens.mjs`, `toolslist-tokens.mjs`: speed and token measurements.
- `cost-model.mjs`: hosting and token cost model; its output is `cost-model.out`.
- `link-lengths.mjs`: how long a recipe handoff link gets; its output is `link-lengths.out`.
- `elicit-test.mjs`, `custom-error-test.mjs`, `quirks.mjs`, `mutate.mjs`: behaviour checks.
- `recipe-format.mjs`, `samples.mjs`: the recipe format and sample recipes used.
- `mcp-handler-variant.mjs`: the same server on `mcp-handler`, as it would run on Vercel.

Left out: the downloaded MCP schema and pricing pages (the fact-check sections list their sources), the lock file, and run logs.
