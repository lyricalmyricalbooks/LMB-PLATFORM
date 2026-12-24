# Channels: every place a shop sells (ads and channels plan, stage 1)

Marketing › Channels (`SalesChannels.tsx`) lists the places; `#channels/<id>` opens one (`channels/PlacePage.tsx`). It
replaced the old list of connections and `SocialFeedDialog.tsx`.

- **Places** are `channels/placeIds.ts` (ids, small so the address reader can load it) and `channels/places.ts` (names,
  logos, the file each reads, where to add it, steps, smallest photo, visit sources). A new place needs both, an ad app in
  `apps/appIds.ts`, and a line in `control-room/shopFeatures.js` `CHANNEL_PLACES` (its test fails until it is there).
- **How a place gets "on"**: connected in one tap (social service, or Google's Merchant Center step), or the owner presses
  "I've added it", which saves the day in `settings/website.channelPlaces` (`adminApi.setChannelPlaces`, the only writer).
- **Refused products** (`checkPlace`): one row per product, its first trouble only: price, photo, small photo, then size and
  colour on clothes for Google in the United States. Photos saved without a size are measured in the background
  (`usePhotoSides.ts`, 80 a visit, 4 at once). An unmeasured photo counts as fine.
- **Sold from other places** (`channelSales.ts`): paid orders of the last four weeks less refunds, by where the shopper first
  came from (`acquisition`), else `referralSource`. A failure there never takes the page down.
- Two exports share the files: `product-list.xml` (Reddit, Microsoft, anything else) turns WebP photos into JPG through
  `functions/productPhoto.js`, because most places refuse WebP. Files are redrawn after a catalogue change.
- No "Make an ad" button and no marketplaces until stages 3 and 4 exist.

Limits come from each company's own help, read 24 December 2026:

| Place | Rule | Page |
| --- | --- | --- |
| Google | 500 × 500 from 31 January 2027 | support.google.com/merchants/answer/6324350 |
| Facebook & Instagram | 500 × 500, JPG or PNG, no downloads | developers.facebook.com/docs/commerce-platform/catalog/fields/ |
| Pinterest | nothing refused by size | help.pinterest.com/en/business/article/data-source-specification |
| TikTok, Reddit | 500 × 500 | their catalog help |
| Snapchat | 200 × 200 | its catalog help |
| Microsoft | 220 × 220 (250 for clothes), no CSV, no WebP | its Merchant Center help |

Fixture: `admin-fixture.html?busy=1&page=channels` (or `channels/google`); add `&channels=new` for a shop that added nothing.
