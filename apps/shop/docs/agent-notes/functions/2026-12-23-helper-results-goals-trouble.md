# Did it work, goals, and spotting trouble

Overnight round, steps 4, 5 and 7 (approved by Julian, 23 December 2026). Reads and sums only: nothing here changes a shop.

- **Did it work?** `functions/shopResults.js` compares two weeks after an accepted sale, code or price change with the two
  weeks before it. Undone changes are left out, and small numbers are called small. Shown in the morning list for two
  weeks, then only when asked (the `results` look-up).
- **Goals.** `functions/shopGoals.js`. A goal is a `helperJobs` record with a `goal`: its steps are the plan, and the yes
  makes it active. Every week it reports, and when it is behind it offers a next step as an ordinary request the owner still
  says yes to. The sums are the server's; the AI only names what to measure.
- One product holds one sale at a time. In a job with two sales for a product, each waits for its own day (`readAnswer`),
  or the second would overwrite the first at the yes.
- **Trouble.** `trouble()` in `functions/shopNotices.js`: a quiet week, a jump in refunds, a product selling below its cost.
  Each stays silent under a smallest number of orders, so a tiny shop isn't warned about chance.
- Results, goals and costs are each read on their own: when one can't be read, the rest of the morning list still shows.
