# The shop helper does everything (23 December 2026)

Julian, 23 December: "it has to absolutely do EVERYTHING in the apps, fully everything". Plan, 12 steps: https://claude.ai/artifact/QaAtfcUNetPYLEy3JqCMbE. Test shops only. He chose that his yes in the chat finishes refunds, sending, publishing and deleting, one at a time.

- **Every page (step 1).** `functions/shopDo/settings.js` `PLACES` lists every page of the admin by its menu address, and `page.open` opens it. `areas.test.js` "every page of the admin" fails when a page is added to the menus and not to `PLACES`: add its line, with what only that page does in the brackets. Pages only the owner may change stay in `PAGES` (`settings.open`).
- **"My latest order"** works wherever an order number does (`findOrder`). Practice orders don't count, and the card shows the number. Found in the live try-out on Test Goods.
