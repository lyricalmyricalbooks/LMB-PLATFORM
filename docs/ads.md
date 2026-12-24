# Ads made in Colophon

A shop owner makes an ad for their products in Marketing › Ads. The ad lives in **the owner's own ad account** at the
company, which charges the owner's card. No money passes through Colophon. Approved in the ads and channels plan
(24 December 2026, stage 3).

## How it works

1. The shop's admin asks its own server (`apps/shop/functions/adsLink.js`), which checks the owner, works out the products'
   item ids, the country and the links, and calls the platform's ads service (`services/ads/`) with the shop's key.
2. The ads service borrows the connection the shop already made in Channels (Google through `google/`, the others through
   `services/social/`), and makes the ad with that company's driver. The browser never sees a sign-in or an ad account's keys.
3. An hourly job reads what each ad spent, pauses one whose products are all sold out, starts it again when something is back,
   and ends it on its last day.

## Rules that protect the owner's money

- Every ad has a last day (90 days at most) and a total the company itself enforces. Colophon never starts one without it.
- One press makes one ad: the form sends the same id every time it is retried.
- The most an ad can cost is named in the question before it starts, and in the Change it box.
- Pausing first tells the company. If the company doesn't answer, the page says **Still running** until it does.
- Disconnecting a place, closing a shop or erasing it pauses its ads first.
- No test or job may make an ad with a real account. Tests use `services/ads/fakes.js`.

## Switching a place on

Off everywhere until `ADS_PLACES` names the place, on top of that place's own connection. While it is empty, Ads stays out of
the shop menu.

| Place | What Colophon needs from the company |
| --- | --- |
| Google | The sign-in screen approved for the `adwords` permission, then an access level (below) |
| Facebook and Instagram | Two more permissions in Meta's review (`docs/social-approvals.md`) |
| Pinterest | Standard access with the ads permissions (`docs/social-approvals.md`) |
| TikTok, Snapchat, Reddit | Added with each driver |

A shop that connected before its place was named here has to connect once more, because the first yes didn't cover ads. New ad
says so.

### Google

Google ended developer tokens on 9 September 2026, so there is no token to copy. In the platform's Google Cloud project, open
the Google Ads API page and ask for **Basic** access. Words for the form:

- **What the tool does:** "Colophon is an online shop builder for small businesses. A shop owner connects their own Google Ads
  account and makes a Shopping campaign for products they already list in Merchant Center. They choose the products, a daily
  amount and an end date, and can pause or end it at any time. Colophon shows them what it spent and what it sold."
- **Who uses it:** "Shop owners who use Colophon, each with their own Google Ads account."
- **Campaign types:** Shopping. **What it does:** makes and changes campaigns, and reads reports.
- **Who pays Google:** "The shop owner, directly. Colophon doesn't handle ad spending or add a fee."

Then set `GOOGLE_ADS_ACCESS` to the level given, and `ADS_PLACES=google`.

### Facebook and Instagram

- One campaign, one ad set, one ad, from the shop's own Page. The total is the ad set's lifetime budget, which Meta doesn't
  pass, and it wants at least two days.
- "People who visited but didn't buy" needs the shop's Meta code (Settings › Apps). Without it the form says so.
- Meta retires each version for ads after about a year. `META_VERSION` in `services/social/endpoints.js` moves forward every autumn.

### Pinterest

- The total is the ad group's lifetime budget. Pinterest keeps the budget somewhere else unless `is_campaign_budget_optimization`
  is sent as false, so it always is.
- Showing an ad to people who visited isn't offered: Pinterest needs a visitors list built from its tag first.

## What is counted as sold

An ad's link carries its own campaign name (`ad-<id>`). An order counts when that shopper said yes to visit cookies, so the
sold figure is a floor, and the page says so.

The control room shows each shop's ads in its record, and every running ad under What shops get › Features › In use.
