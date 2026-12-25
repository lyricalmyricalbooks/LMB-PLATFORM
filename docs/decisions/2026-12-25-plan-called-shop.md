# The plan is called Shop

Julian, 25 December 2026: rename the plan from "Shop and stockroom" to "Shop". Only the name changed: what the plan
includes, its price and its id (`both`) stay the same. In French it is "Boutique".

The two older plans (`shop`, `stockroom`) can't be chosen any more, but an old row can still show one, so they now read
"Website only" and "Stockroom only". The name shows from `PLAN_NAMES` in `services/settings.js`; the control room, the
account page and the shop admin each keep a copy. The plan's product in Stripe takes the new name by itself the next time
the plan's price is used, and invoices already sent keep the old one.
