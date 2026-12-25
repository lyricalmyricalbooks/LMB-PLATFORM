# Ads service

Makes, pauses and ends ads in a shop owner's own ad accounts. Design, money rules and how to switch a place on:
`docs/ads.md`. Plain Node 22 ES modules with an injected `fetch`. **Off unless `ADS_PLACES` names a place.**

- `ads.js`: `createAdsService(...)`: status, ready, start, pause, resume, end, change, the hourly job and the control room's view.
- `google.js`, `meta.js`, `pinterest.js`, `tiktok.js`, `snapchat.js`, `reddit.js`: one driver a company (`social.js` is what the ones behind Channels share). A driver has `ready`, `start`, `setRunning`, `change` and `figures`, and never decides money rules.
- `money.js`, `stock.js`, `countries.js`: amounts per account currency, what is sold out, where ads may run.
- `config.js`: the setting. `http.js`: `POST /api/ads/shop`. `hosted.js`: stores in the platform's database (server/world.js).
- `fakes.js`: pretend companies. No test uses a real account.
