# Repeated text counts at Google's lower price (24 December 2026)

**Julian:** "optimize ai costs on each app please."

**What changed.** Google charges a tenth for the start of a request it was just asked (the helper's rules are the same
every time): DeepSeek V4.1 Flash US$0.03 a million tokens instead of 0.30, Gemini 3.1 Flash-Lite 0.025 instead of 0.25.
`services/helper` counted all of it in full, so a shop was shown, limited and billed for more than Google charged, though
the helper is sold at cost. It now counts what Google says was repeated (`cachedContentTokenCount`) at the lower price.

**What stays.** What is held back before a call is still the full price, so no limit got looser. A price typed in by hand
(`HELPER_IN_MICROS_USD`) or a model with no listed price counts in full. Nothing the AI is told changed, and Google's own
bill doesn't change. Months already counted are left as they are.

**Left for the next paid test, not worth one of their own.** These save a fraction of a cent an answer but change what the
AI reads, so they need the repeat test (about US$5) first:

- `toChat` puts the answer's shape after the question, where it is never repeated text. Moved behind the rules, about
  1,000 tokens a question would cost a tenth.
- A second opinion is given every part of the shop (`using = null` in `shopAsk.js`), about four times an ordinary question.

Keep words that never change at the start of a request, and the date, the shop's facts and the question at the end.
