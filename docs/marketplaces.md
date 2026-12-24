# Marketplaces (eBay and Amazon)

A shop owner lists products on a marketplace in Marketing › Channels › eBay or Amazon. The sale, the payment and refunds happen there;
the order arrives in Orders, and stock goes down in both places. Approved in the ads and channels plan (24 December 2026,
stage 4). Colophon takes nothing from these sales and no money passes through it.

## How it works

1. The admin asks its own server (`apps/shop/functions/marketplaceLink.js`), which works out the title, photos, choices, prices
   and copies from the product, and calls the platform's marketplaces service (`services/marketplaces/`) with the shop's key.
2. The service borrows the connection made in Channels (`services/social/`) and makes the listing with that company's driver
   (`ebay.js`, `amazon.js`). The browser never sees a sign-in, and the shop never sees the company's own ids.
3. The shop's existing sweep asks for new orders and sends changed stock, prices and tracking. There is no new scheduled job.

## Rules

- **One sale, one order.** The order's id comes from the marketplace's, so reading it twice changes nothing.
- **Only our listings come over.** Things the owner listed there by hand stay theirs alone.
- **The marketplace's money is settled there.** Colophon records the total and the fee. It never refunds, adds items to or
  changes the address of such an order; the order page links to the marketplace.
- Tax the marketplace collects and pays itself is kept apart (`collectedTax`) and never counted as the shop's.
- A buyer's email isn't given to us. When eBay says a member closed their account, their name and address go from the
  shop's orders on its next look (`notices.js`).
- Shops in Canada and the United States only, each on its own country's eBay or Amazon.
- No test or job may use a real account. Tests use `services/marketplaces/fakes.js`.

## Switching eBay on

Until this is done, eBay doesn't show in any shop. The words to paste are in `docs/social-approvals.md`.

1. Put the notice token (32 to 80 letters, digits, `_` or `-`) in the secret `ebay-notice-token` and deploy the platform server.
   It has to be there first: eBay checks the address the moment it is saved, and the keys don't work until it passes.
2. On eBay's developer page, save the notice address and the same token, then add the sign-in address.
3. Put the App ID and Cert ID in the secrets `ebay-app-id` and `ebay-cert-id`, and set `EBAY_RUNAME` and
   `MARKETPLACE_PLACES=ebay`.
4. On a test shop, with a real eBay seller account: list one cheap product, change its price, buy it from a second account, ship
   it, and take the listing down.

## Amazon is different

- **One page per product, shared by everyone who sells it.** The owner says which page each choice is; a barcode finds it. We only
  add an offer (price, copies, condition) to a page. A product with no page is added on Amazon by the owner first.
- **Its answers come late.** Amazon takes an offer first and may refuse it afterwards, so a listing is looked at again every hour
  on its first day, then daily. Fees show up a day or two after the sale; until then the fee is unknown, never 0.
- **Buyer details are kept 30 days.** Name and address are removed from the order 30 days after it is sent (Amazon's rule).
- **A tracking number is needed** to tell Amazon an order was sent. The owner is told when it is missing.

## Switching Amazon on

The words to paste are in `docs/social-approvals.md`.

1. Put the client id and client secret in the secrets `amazon-client-id` and `amazon-client-secret`, and set `AMAZON_APP_ID` (it
   starts with `amzn1.`). While Amazon still calls the app a draft, set `AMAZON_APP_DRAFT` too.
2. Set `MARKETPLACE_PLACES=ebay,amazon`, or `amazon` alone.
3. On a test shop, with a real seller account on the Professional plan: list one cheap product, change its price, buy it, ship it
   with a tracking number, and take it off.

## When it goes wrong

The control room's page for the shop (Apps and features › Social channels) shows how many products are listed, when orders were last
read, what eBay refused and why.

- **Orders not arriving:** the owner changed their eBay name or password, which ends the connection. They press Connect again
  in Channels › eBay; sales made meanwhile are read then.
- **Refused:** eBay's own words are shown to the owner beside the product, with Fix it.
- **Too many changes today:** eBay takes 250 changes a day to one listing. The rest go the next day.
