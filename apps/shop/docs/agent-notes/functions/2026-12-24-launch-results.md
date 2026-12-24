# How a launch went (24 December 2026, step 4 of launch waitlists)

- **Counting:** `functions/launchResults.js` is pure. `resultsOf` works out money, pieces, orders, who bought (early access, the list, everyone else) and orders per hour from paid orders; nothing is written on an order.
- **Each buyer counts once:** early access first, then the list, then everyone else, by the address on the order.
- **The first day** is 24 hours from the launch, plus any early access before it. Once it is over, `launches/{id}.firstDay` keeps the total so the list page doesn't read old orders again. `recordRelease` clears it when a product launches again.
- **Write to them:** newsletter audience `"launch"` with `group: {id: product, name}`. The server works out who is still waiting (joined, not bought, not unsubscribed) at sending, never the browser.
- **Control room:** What shops get › Features counts shops that have used early access, and a shop's page says how many products launched. `control-room/shopFeatures.js` › `launchHistory`: counts only, never a name or an address.
- **Screens:** `src/app/admin/launches/AfterLaunch.tsx`, with its words in `resultWords.ts`. Made-up data: `/admin-fixture.html?page=launches&busy=1`, and `&launches=quiet` for a launch with no orders.
