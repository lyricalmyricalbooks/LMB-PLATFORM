# Tests that ask a real AI (24 December 2026)

42 runs of the Helper's repeat test since 22 December made up most of that month's Google bill. They started by themselves after
merges, and signed in to Google directly, so none of the Helper's own limits (shop, trial, all shops) saw them.

- **Not on GitHub any more.** Both workflows are gone, and `paid-ai.test.js` (repo root) fails if a workflow names the
  tests, an AI address or an AI key, or if a file not on its list can reach a paid AI.
- **A stop inside the tests:** `scripts/aiTestPurse.mjs`. No `AI_TEST_MAX_USD`, no question. The most each call could cost
  is held before it goes out, and US$1 is the most any run may be given. A full `ask-test.mjs` (about US$5) doesn't fit: use
  `ASK_ONLY` and `ASK_RUNS`.
- **The test project has no use for Google's AI:** shops ask through the platform's project, so `setup/steps.js` no longer
  switches it on in a shop's project.
- The figures count every word at full price; Google charges about a tenth for repeated text, so the real cost is lower.

## Hard stops at Google (Julian's yes, 24 December 2026)

- Google's AI is switched off in the test shop's project. Only the tests used it there; the test shops' helpers run in the
  platform's project. A paid test needs it switched on first, with the owner's yes.
- A Google spend cap pauses the AI for the rest of the month at CA$10 in the platform's project. It counts with a delay, so it
  can run a little over. The ceiling for all shops (`DEFAULT_CEILING_CENTS`) is the same CA$10 and stops at once.
- Raising either needs the owner's yes. Before real shops use the helper, raise both: CA$10 is for test shops.
