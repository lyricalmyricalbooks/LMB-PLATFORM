# Marketplaces service

Lists a shop's products on a marketplace, keeps stock and prices in step, reads its orders and sends tracking. Design, rules
and how to switch a place on: `docs/marketplaces.md`. Plain Node 22 ES modules with an injected `fetch`. **Off unless
`MARKETPLACE_PLACES` names a place.**

- `marketplaces.js`: `createMarketplacesService(...)`: status, ready, suggest, list, end, sync, orders, ship and the control room's view.
- `ebay.js`, `amazon.js`: the drivers. A new place is one file with the same shape, named in `config.js` `PLACES`.
- `connection.js`: borrows the sign-in from `services/social/`. `errors.js`: refusals in the marketplace's own words.
- `notices.js`: eBay's notice that a member closed their account.
- `config.js`: the settings. `http.js`: `POST /api/marketplaces/shop` and the notices. `hosted.js`: stores in the platform's database.
- `fakes.js`: pretend marketplaces. No test uses a real account.
