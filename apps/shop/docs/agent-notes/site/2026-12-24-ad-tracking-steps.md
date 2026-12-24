# Ad tracking: seven companies, four steps (24 December 2026, ads and channels, stage 1)

`lib/adPixels.ts` decides, `lib/adVendors.ts` (loaded only when needed) talks to Meta, Pinterest, TikTok, Google Ads, Snapchat,
Reddit and Microsoft. Codes are public and sit one field each in `settings/website.analytics` (`AD_FIELDS`).

- **Steps:** page view, product seen (`BookDetail`), added to cart (`CartContext`), checkout started (`Checkout`, once for the
  same bag) and bought (`commerce.ts` trackPurchase, once per order). Each carries value, currency and product ids.
- **One product id everywhere.** `lib/feedItemId.mjs` makes the id for both the product files (`merchantFeed.mjs`) and the ad
  steps. If they ever differ, "show people the product they looked at" ads stop working, so never build an id by hand.
- **Never sent:** names, emails, addresses, what is typed, gift card lines, the admin, account and tracking pages. The
  companies' own automatic collecting is off (Meta autoConfig, Reddit matching, Microsoft page watching).
- **Consent:** nothing loads before a yes to marketing. The product on screen when the shopper says yes is then counted once.
  A later no tells each company and stops every step.
- **Google Ads** takes the id with an optional label (`AW-123/Label`): with a label a sale is also sent as that conversion.
- **Where it is set:** each company is a page in Settings › Apps (`AD_APPS` in `admin/apps/appIds.ts`); Settings › Google › Ad
  tracking lists them. `apps/pasted.ts` finds the code inside a whole pasted snippet.
- Tried 24 December in a real browser with made-up codes: all seven scripts loaded without errors, and the requests from Pinterest,
  Reddit and Microsoft carried our steps and ids. Not yet tried with a real ad account, so the new four stay Beta.
