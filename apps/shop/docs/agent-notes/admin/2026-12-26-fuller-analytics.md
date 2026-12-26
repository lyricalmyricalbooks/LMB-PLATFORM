# Fuller analytics (26 December 2026)

Julian: "beef up the analytics page, more features, designed well, make visuals better". Control room switch `insights`
(Dashboard passes `simple`): off hides the Sales and Customers tabs and the why, worth doing and busy tiles.

- `analytics/salesModel.ts` works out every figure (pure, tested); `worthDoing.ts` picks the nudges; `charts.tsx` + `charts.css`
  draw; one file per tab. Colours are the tile's `--rp-chart`, never a name.
- Overview's four figures are tabs: the picked one is the lid of the chart under it and gives it its colour. The pick, the
  dates and the comparison stay in this browser only.
- "Why sales moved" splits the change into visitors × share who bought × order size by logarithms, so the parts add up to
  the change. When the counter saw fewer visitors than orders it uses orders × size. No sales to compare with: no reason given.
- `salesSteps` must keep adding up to the sales total. Tax already inside the price is not a step.
- A week or month still filling up is drawn dotted. Today is drawn by the hour; visitors have no hours, and the page says so.
- Best time to buy needs 12 orders with 3 in one block; order sizes need 5; a pair needs 2 orders.
- The square maps exist for Canada and the US (`SQUARES`); any other country gets the list alone.
- No new counters: it reads `checkout`, `vitals`, `unbuyableViews` and `wishlistAdds`, which the shop already kept.
