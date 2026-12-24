# Five things that looked broken, and a colour nobody asked for

- **A product row with no products shows shoppers nothing** (`EmptyProductRow`, SectionComponents.tsx). Test Press US wore the
  candle website and showed "All candles" over nothing. Studio keeps the heading and says what the row waits for. A row with
  a big photo beside its products still shows, because the photo is something to see.
- **A home page never opens without the shop's own products** (`withProductsOnHome`, merchandising.ts). Most of the
  websites have rows for their sample shop's categories ("Candles"), which the shop that chose one may not have. When no row on
  the home page finds a product, the first shows the newest ones under "New in the shop" until a category matches, and
  Studio says why. The saved row is untouched. Test Press US failed every update check without this.
- **The "Under construction" page fits any shop.** Its default words no longer mention printing. Words of ours a design
  already saved (`RETIRED` in sells.ts) read as today's. Its heading stays inside the panel in wide letters, and
  outside Riso Press it is drawn in the shop's own colours (nothing set `--accent-color` there, so the sticker was white on white).
- **The sample shops' bar sits in the corner** (`demoShop/main.ts`). Centred, it covered headlines.
- **"Open to shoppers" says "Open shop" on tablets** and is as tall as the buttons beside it.
- **A colour set stands alone** (`undoesTheSet` in helperEdits.ts). The website chat's prompt already said so and the model
  still sent a bright footer with "calmer", so a separate colour is dropped unless the owner's words name that place.
- **The coming-soon page, cookie notice and loading screen use the shop's words too.** `readCachedDesign` (useSiteData.ts) read
  the saved design as it was, past `withShopStartFor`, so Test Goods still said "Workshop is busy" after the words changed.
