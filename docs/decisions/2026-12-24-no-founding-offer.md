# No founding offer (24 December 2026)

**Decision.** Julian dropped the founding offer (25% off the platform fee for the first 25 paying shops). Every shop pays the same
fee plus its running cost. The offer, its places, the counter and "give a place back" are gone from billing, sign-up, the public
website, the control room and the shop admin, along with the code behind them.

**Nobody held it.** On the live platform no place had ever been given and no shop had the discount. The control room had it at
0% and 0 places since 8 December.

**Saved settings.** The live settings record may still hold the three old `foundingOffer.*` values. `withoutRetired` in
`services/settings.js` ignores them when read and the next save drops them. Without that, an unknown saved setting is refused
and the live settings would stop loading. A setting removed later goes on the same list.

**Terms.** The terms of service still have their founding clause. Changing the terms emails every shop on the older words
(`terms/notice.js`), so the clause goes out with the next terms change, and before any real shop can sign up
(`docs/launch-readiness.md`, step 3). The coordinator picked this; Julian can change it.

Older plans and decisions that mention the offer stay as they are: they are the record of that time.
