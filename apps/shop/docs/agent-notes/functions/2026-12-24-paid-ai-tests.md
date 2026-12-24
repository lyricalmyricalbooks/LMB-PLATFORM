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
