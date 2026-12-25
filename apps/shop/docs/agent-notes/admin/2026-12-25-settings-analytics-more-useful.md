# Settings and Analytics, more useful (25 December 2026)

Julian asked for every admin page to answer the next question. Last of the groups; nothing was taken away.

**Settings**
- `priceCheck.ts` + `PriceChecker.tsx`: "What would they pay?", from Shipping's overview and Sales tax. It uses checkout's
  own shared shipping and tax rules on what is saved; it never prices an order. A new shipping or tax rule must go in the
  shared rules, never here.
- `questions/questionAnswers.ts` + `AnswersDrawer.tsx`: the answers paid orders carried, counted per question.
- `TeamPerson.tsx`: one person's role, what they can and can't do (`ROLE_CAN`; keep it true when a role changes).
- `accessPeople.ts` + `AccessCheck.tsx`: Security › Who can get in. Quiet after 90 days, an unused invite after 14.
- `EmailPerson.tsx`: every recent email to one address, with what to do about a bounce.
- `activityLog.ts` + `ActivityLogDialog.tsx`: the activity log by day, in plain words, each line opening its page.

**Analytics**
- `analytics/storyFigures.ts` (pure) + `FigureStory.tsx`: the drawer a source, campaign, product, report row, empty search
  or the profit tile opens on. Sources open only on the shop's own counts: Google's channels can't be matched to orders.
- `AnalyticsModel.paid` and `viewsOf` are the same orders and days the tiles count; `ordersBehind` shares `split` with
  `answerReport`, so a row's drawer always holds the orders its figure counts.
- `productTips` only names what is really missing. `againstOthers` stays silent under 20 views.
- A saved note shows what the shop took under its form.

Left as they were: Help, Apps, Google, Rules, Refer, Close, Move, Shipping profiles, Payments, Customer accounts.
