# Social media approvals: what Julian submits (code plan 27.9)

Each company has to know Colophon before a shop can connect in one tap. This page has everything ready to paste in, plus a
short screen recording for the three that ask for one. Your part is the sign-ins, the forms and the recording.

| Company | Wait after sending (their own pages, 24 December 2026) | Recording |
| --- | --- | --- |
| Reddit | None. Open to every developer | No |
| eBay | About 1 business day for the developer account | No |
| Snapchat | None said. The keys show as soon as the app is made | No |
| TikTok for Business (product list) | Up to 3 business days for the developer profile, then 2 to 3 for the app | No |
| Meta, Pinterest, TikTok (posting) | Days to weeks | Yes |

Start with Reddit and Snapchat: they can be switched on the same day. eBay is next.

Things every form asks for:

| Field | What to put |
| --- | --- |
| App name | Colophon |
| Contact email | your own Gmail (the one on the privacy page) |
| Website | https://lmb-platform-prod.web.app |
| Privacy policy | https://lmb-platform-prod.web.app/terms/#privacy |
| Terms of service | https://lmb-platform-prod.web.app/terms/#terms |
| Data deletion | "A press disconnects in Channels, which deletes its saved access at once. A press that leaves Colophon has all its data deleted within 90 days (privacy policy, Data section)." |
| Icon | The Colophon mark, 1024 × 1024 |
| Sign-in answer addresses | `<SOCIAL_REDIRECT_BASE>/meta/oauth`, `/pinterest/oauth`, `/tiktok/oauth`, `/tiktokads/oauth`, `/snapchat/oauth`, `/reddit/oauth`, `/ebay/oauth` (the social service's address once it is hosted) |

The app keys each network gives go into the social service's settings (names in `docs/social.md`), never anywhere else.

## Meta (Facebook & Instagram)

1. At developers.facebook.com, create a **Business** app named Colophon, attached to Lyricalmyrical Books' business
   account. Add the products **Facebook Login for Business**, **Instagram** (Instagram API with Facebook Login) and
   **Marketing API** (catalogs).
2. Complete **business verification**: company name Lyricalmyrical Books, 456 Montrose Ave, Toronto, M6G 3H1, plus a
   document showing that name and address.
3. Under app review, request each permission below, pasting its use in the box:

| Permission | How Colophon uses it |
| --- | --- |
| `pages_show_list` | Lists the Facebook Pages the shop owner manages, so they can pick which Page their posts go to. |
| `pages_read_engagement` | Reads the chosen Page's name and its linked Instagram account to show them on the Channels page. |
| `pages_manage_posts` | Publishes a photo post of one of the shop's products to the shop's own Page, now or at a time the owner picks. Only the owner starts a post. |
| `instagram_basic` | Reads the Instagram account linked to the Page (name and id) so the owner can choose it. |
| `instagram_content_publish` | Publishes a photo of one of the shop's products to the shop's own Instagram account, with the owner's words. |
| `business_management` | Finds the business that owns the Page, so the shop's product catalog can be made in that business. |
| `catalog_management` | Makes one product catalog for the shop and points it at the shop's product file, read daily, so posts can tag products. |

For ads made in Colophon (`docs/ads.md`), also ask for these two, in the same review or a later one:

| Permission | How Colophon uses it |
| --- | --- |
| `ads_management` | Makes an ad for the shop's own products in the shop owner's own ad account, when the owner presses Start the ad. The owner picks the products, words, a daily amount and a last day, and can pause or end it at any time. Reads what that ad spent, so the owner sees it. Meta charges the owner directly. |
| `pages_manage_ads` | Shows the ad as coming from the shop's own Facebook Page. |

4. Upload the screen recording (below) to each permission.

## Pinterest

1. At developers.pinterest.com, connect Lyricalmyrical Books' business account and create an app named Colophon.
2. Request **Standard access**. Use this description: "Colophon runs online shops for small presses and makers. A shop
   owner connects their Pinterest account, picks a board, and pins one of their products with a link to its page.
   Owners can also send their product file to a Pinterest catalog so products show as shoppable pins. Colophon only
   acts when the owner presses a button and never reads other people's pins."
3. Scopes asked for: boards (read, write), pins (read, write), catalogs (read, write), account (read). For ads made in
   Colophon, also ads (read, write) and billing (read): "The owner makes an ad for their own products in their own ad
   account, with a daily amount and a last day, and can pause it. Billing is read only to tell the owner when there is no
   card on their account. Pinterest charges the owner directly."
4. Attach the screen recording.

## TikTok

1. At developers.tiktok.com, create an app named Colophon (category: Business / shopping). Add **Login Kit** and the
   **Content Posting API** with Direct Post.
2. **Site check:** TikTok fetches each post's photo from an address it has checked. Add the shops' photo address
   (`firebasestorage.googleapis.com` is shared, so use the URL prefix check for each shop's photo folder, or the
   social service's own address if photos are passed through it later). This is the step most likely to bounce.
3. Scopes: `user.info.basic`, `video.publish`.
4. Submit the **audit** with the recording. Until it passes, posts are visible only to the posting account (the
   Social posts page says "private for now").

## TikTok for Business (product list)

A different place from the TikTok above: business-api.tiktok.com.

1. Press **Become a Developer**. TikTok only accepts **an email at the company's own web address and a website on an address
   the company owns**. A personal Gmail or a free hosted address is refused, so use Lyricalmyrical Books' own website and an
   email there, or wait until Colophon has its own web address.
2. User type: **Technology Company**. How the data is used: "Colophon is an online shop builder for small businesses. A shop
   owner connects their TikTok Business Center, and Colophon makes one product catalog there that reads the shop's
   product list every day, so prices and stock stay right. The owner can also make an ad for their own products from
   Colophon, choose its daily amount and last day, and pause it. TikTok charges the owner directly."
3. Once accepted, press **Create an App**. Name: Colophon. Description: "Intended uses: make one product catalog in the shop
   owner's Business Center and keep it up to date from the shop's product list. Access: shared with shops that use
   Colophon, each only after its owner agrees."
4. Advertiser redirect URL: the `/tiktokads/oauth` address. Permissions: **Business Center** (read) and **Catalog
   Management**. For ads made in Colophon, also: **Ad Account Management** (read), **Ads Management**, **Creative Management**
   (accounts that post, music and buttons), **Reporting**, and **Pixel Management** with event source binding. Nothing else.
   If they ask why: "The owner makes an ad for products in their own catalog, sees what it spent, and pauses or ends it."

## Snapchat

1. At business.snapchat.com, open **Business Details** (you must be an Organization Admin) and add an **OAuth app** named
   Colophon with the `/snapchat/oauth` address.
2. The secret shows **once**: copy it straight into the settings.
3. For ads, ask Snapchat's support to add the app to the **Public Profile API** list: "Colophon lets a shop owner advertise
   their own products from their own ad account. Every ad has to name the shop's Public Profile, so we need to read which
   profiles are shared with that ad account. We read nothing else about the profile." Ads work without it for shops that
   have already made one ad on Snapchat.

## Reddit

1. At ads.reddit.com, as a business admin with a verified account, open **Business**, then **Developer Portal**.
2. **Add Apps**, **Create an app**. Name: Colophon. Description: "Lets a shop owner send their product list to their own
   Reddit catalog, and make an ad for those products in their own ad account, with a daily amount and a last day." About URL: the website above. Redirect URL: the `/reddit/oauth` address. Primary contact: you.

## eBay

1. At developer.ebay.com, press **Join**. eBay asks for a business email address. Approval takes about 1 business day.
2. Open **Application Keys** and make a **Production** keyset. Application title: Colophon. It stays switched off until step 3.
3. Press **Notifications** beside the App ID and pick **Marketplace Account Deletion**. Email: your own. Notification endpoint:
   `https://lmb-platform-prod.web.app/api/marketplaces/ebay/closed-accounts`. Verification token: the one we put on the server
   first (`docs/marketplaces.md`). Save, then press **Send Test Notification**.
4. Press **User Tokens**, then **Get a Token from eBay via Your Application**, and add a redirect address. Display title: Colophon.
   Privacy policy: the address above. Auth accepted address: the `/ebay/oauth` one. Auth declined address: the same one.
5. Copy the App ID, the Cert ID and the redirect name eBay made (its **RuName**) into the settings.
6. If eBay asks what the app does: "Colophon is an online shop builder for small businesses. A shop owner connects their own eBay
   seller account, lists products from their shop, and packs the orders from the same place. Stock and prices stay the same in
   both. We only read orders for listings the owner made with Colophon."

## Screen recording (about 2 minutes, once, for Meta, Pinterest and TikTok posting)

On the test shop, with the social switch on and each network in its test mode:

1. Open the admin, then Marketing › Channels, and press **Add** beside Facebook & Instagram.
2. Press **Connect Facebook & Instagram**. Sign in, tick the Page and its Instagram account, allow. Back on
   Channels, open it and show "Connected as …" and the places.
3. Press **Send my products**; show the "Products sent" line.
4. Go to Orders › Social posts › **Create post**. Pick a product, keep **Square picture** on, tick the Facebook Page
   and Instagram, choose **Now**, press **Post now**. Show the post on Facebook and on Instagram, tapping the link
   to the product page.
5. Create a second post set for later and show it under Scheduled.
6. Back on Channels, press **Disconnect**, confirm, and show the card back to "Not connected".

For ads (Meta, Pinterest and TikTok for Business), add: open Marketing › Ads, press **New ad**, choose the place and two
products, set a daily amount and how long, press **Start the ad**, show the question that names the most it can cost, then
**Pause** and **End it**. Use the network's own test account so nothing is charged.

For Pinterest and TikTok (its **Post photos to TikTok** row), repeat steps 2, 4 and 6 with that network (Pinterest also step 3).

## After approval

Turn on `SOCIAL_ENABLED` for the social service, then run the test-shop checks on the real-accounts list
(`docs/start-real-accounts.md`, Social media channels).
