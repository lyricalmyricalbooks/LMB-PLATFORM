# Faster fixing (29 December 2026, plan https://claude.ai/artifact/TsLUuRBrvTYVJEGGxRphKq, part 3)

Marketing › SEO, control room switch `searchtable` (needs `onesearch`): the table, "Also worth a look" and the monthly email.

- **Edit as a table** (`SearchTable.tsx`): products, pages and posts, the kinds that keep their own Google words (`googleWords.ts`).
  `SearchPage.tsx` saves one page at a time, so a page that fails stays green in the table and the rest are kept. "Undo the last
  save" lives as long as the page is open. The order never changes while saving.
- **Also worth a look** (`AlsoLook.tsx`, `worthALook.ts`): each line only repeats an answer another page owns and opens that page.
  A post idea leaves out searches the shop already comes up for on Google's first page. With the Helper on it opens the
  Helper's own ideas, else Studio's pages.
- **Last month on Google** (`functions/monthlySearch.js`, alert `monthlySearch`): the 4th, because Google counts late; the 5th to
  8th only while Google can't answer. Marked in `helperSearch/month` right before sending, so a slow Google leaves the next morning to try again. Sends nothing in a month nobody saw the shop.
  "Send me last month's now" is under Settings, Emails, To you.
- Fixture: `admin-fixture.html?page=search-check&look=fine|none`.
