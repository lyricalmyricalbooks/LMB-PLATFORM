# The admin's frame, redrawn (23 December 2026)

Julian saw the live test shops at half a laptop's width with few records: big flat blocks, grey dashed empty pages and the
charts gone. The frame around every page was redrawn. It lives in `riso/frame.css`, loaded by `Dashboard.tsx`.

- **A page's picture and colour** come only from `riso/areas.ts` (`pageLook(id)`): title, side menu, page tabs, phone bar
  and More page. A new page gets its line there (`areas.test.ts` fails without one). Apricot orders, mint money and ways
  to sell, sky products and stock, lilac people.
- **Empty pages:** `EmptyState sketch="rows|cards|calendar"` draws a coloured panel showing the page filled in, with the
  shop's own photos when it has some. Without `sketch` it is the small icon version, for a filter that found nothing.
- **560 to 767px** (a browser beside another window) keeps the board's small tiles, two to a row. Below that, phones.
- A page's own sections (`Tabs variant="page"`) sit in one white track; page tabs are separate pills.
- `StatusBar quiet` hides the save bar while there is nothing to save.
- Trial and test shop notices: one strip with a ring (`PlanBanner.tsx`) and a flask in the top bar (`TestShopBar.tsx`).

**Judge a page four ways** before calling it done: full sample data, few records (no `&busy=1`), 719px wide, and dark.
