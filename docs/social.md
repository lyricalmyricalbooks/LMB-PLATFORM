# Social media sales channels (code plan Phase 27)

Like Shopify's sales channels: a press connects Facebook & Instagram, Pinterest, TikTok, Snapchat and Reddit from its shop admin, sends
its products to their catalogs, and posts a product now or later. Product pages get share links. Google & YouTube stay
on the one Google sign-in in Settings › General.

## Who does what

| Part | Where | Job |
| --- | --- | --- |
| Social service | `services/social` (platform) | Holds the platform's app keys for every network and every press's sealed tokens. Signs in, finds Pages, Instagram accounts and boards, sends catalogs, publishes posts, disconnects. |
| Shop link | `apps/shop/functions/socialLink.js` | Passes the admin's steps on with the shop's service key. Keeps posts in `socialPosts` (server only) and posts what is due every 5 minutes (`socialPostSweep`). |
| Admin | `SalesChannels.tsx`, `SocialPosts.tsx`, `socialChannels.ts` | Channels (Marketing › Channels, with a page per place: `apps/shop/docs/agent-notes/admin/2026-12-24-channels-page.md`) and Social posts (Marketing). Each product row has Post to social. |
| Storefront | `features/site/ShareMenu.tsx`, `shareLinks.ts` | The product page's share button: the phone's share sheet on phones, a menu (Facebook, Pinterest, X, WhatsApp, email, Copy link) elsewhere. |

## Doors (social service)

| Door | Who knocks | What it checks |
| --- | --- | --- |
| `POST /shop` | the shop's server | `X-Shop-Id` plus `Authorization: Bearer <shop service key>`, like the other platform services |
| `GET /<network>/oauth` | a network sending the shop back | the one-use state (15 minutes); the return address must be one of the shop's own addresses |

Shop steps: `status`, `connect`, `disconnect`, `sendCatalog`, `publish`. The control room reads `controlRoom(shopId)`:
connections, catalogs and recent post failures, with no tokens.

## Rules

- **Off unless `SOCIAL_ENABLED=true`** and the network's app keys are set. While off, every place's page
  shows the by-hand steps with the shop's product link instead of a Connect button.
- Tokens are sealed with AES-256-GCM (`../payments/tokenSeal.js`, key `SOCIAL_TOKEN_KEY`), bound to shop and network.
- Never twice: one `sent` claim per shop, post and place (stale after 10 minutes). The shop claims a due post in a
  transaction (stale after 15 minutes) before asking the service.
- A refused token (Meta code 190, a 401, TikTok's invalid token) marks the connection lost; the page asks to connect again.
- Every product link carries `utm_source` (the place) so visits from posts and shares show in the visit sources.
- Catalogs read the shop's product file daily, so published changes follow on their own: `/product-list.xml` for Reddit,
  `/social-product-feed.csv` for the rest.
- **What each connection can do** is `NETWORK_CAN` in `endpoints.js`. TikTok is two: `tiktok` posts, `tiktokads` (TikTok for
  Business) takes products. Snapchat and Reddit take products only. Those three keep the catalog in a business account the
  owner picks when they have several; its `placeId` is saved with the catalog.
- A new catalog is saved before its feed is made, so trying again after a failure never makes a second one.
- Microsoft has no connection (`docs/decisions/2026-12-24-one-tap-places.md`).
- TikTok posts stay private (`SELF_ONLY`) until TikTok audits the platform's app.
- A post uses a **square picture** unless turned off (`functions/socialPicture.js`): the photo whole on a 1080 JPEG,
  bordered in its own main colour, saved as `social/<postId>.jpg` in the shop's bucket.
- A scheduled post a place refused emails the owner once ("A post didn't go out"), unless Settings › Notifications ›
  Shop alerts turns it off (`shopAlerts.socialPostFailed`).
- The Overview's **Social media that sells** groups visit sources per network (`socialPerformance`); share-menu links
  arrive as `copy_link`, `native_share` and `email_share`.

## Settings (platform)

`SOCIAL_ENABLED`, `SOCIAL_REDIRECT_BASE` (https), `SOCIAL_TOKEN_KEY`, `META_APP_ID`/`META_APP_SECRET`,
`PINTEREST_APP_ID`/`PINTEREST_APP_SECRET`, `TIKTOK_CLIENT_KEY`/`TIKTOK_CLIENT_SECRET`,
`TIKTOK_ADS_APP_ID`/`TIKTOK_ADS_APP_SECRET`, `SNAPCHAT_CLIENT_ID`/`SNAPCHAT_CLIENT_SECRET`,
`REDDIT_APP_ID`/`REDDIT_APP_SECRET`, optional `META_GRAPH_VERSION`
(default v27.0; Meta retires a version for ads after about a year, so move it forward each autumn). Each shop needs `platformSocialUrl` in its config. Approvals: `docs/start-real-accounts.md`.

**Hosted (12 November 2026).** The platform's server runs the service at `/api/social` (`services/social/hosted.js`,
routed in `server/world.js`), and every shared-system shop is given `PLATFORM_SOCIAL_URL="<platform>/api/social"`.
`SOCIAL_REDIRECT_BASE` defaults to `<PLATFORM_URL>/api/social`, so each network's app lists
`<platform>/api/social/meta/oauth`, `.../pinterest/oauth`, `.../tiktok/oauth`, `.../tiktokads/oauth`,
`.../snapchat/oauth` and `.../reddit/oauth`. The keys are Secret Manager secrets
`meta-app-id`, `meta-app-secret`, `pinterest-app-id`, `pinterest-app-secret`, `tiktok-client-key`,
`tiktok-client-secret`, `tiktok-ads-app-id`, `tiktok-ads-app-secret`, `snapchat-client-id`, `snapchat-client-secret`,
`reddit-app-id`, `reddit-app-secret` and `social-token-key` (all optional: the server starts without them). Records live in the
platform's database: `socialConnections/<shop>~<network>`, `socialStates/<state>` and `socialSent/<key>`. The control
room's Social channels card reads the same service.
