# Owners connect their own AI (22 December 2026, shop helper plan step 10, approved by Julian)

An owner who already uses Claude or ChatGPT can connect it to their shop (`services/helper/ownAi.js`).

- **It looks and prepares, never changes.** `prepare_change` becomes an `appRequests` document (`helper.propose`) that the
  shop turns into a waiting change with the helper's own checks. Only a person signed in to the admin can say yes, under
  Helper › Activity. The 95% rule for our own models doesn't apply to it: we can't test someone else's AI, so a yes is always asked.
- **No customers, orders or messages.** It sees products, stock, and sales as numbers. That also keeps words written by a
  customer away from an AI that prepares changes.
- **Known apps only.** A sign-in code is sent to Claude's and ChatGPT's own addresses, or to this computer (Claude Code),
  and nowhere else (`KNOWN`). Another AI needs a line there first.
- **One key per connection**, for one shop, kept as a fingerprint. It ends when the owner disconnects it, when that person stops
  being an owner, or after 60 days unused. There are no refresh keys: the AI's app keeps one key and the owner can end it.
- **No cost to the shop.** The owner's own AI does the thinking, so nothing counts against the helper's monthly limit.
- **Shoppers' assistants need no connection.** They read the public shop: product pages with structured data, `llms.txt` and
  the product feed, under the Marketing › Search switch. They can't prepare or change anything.
