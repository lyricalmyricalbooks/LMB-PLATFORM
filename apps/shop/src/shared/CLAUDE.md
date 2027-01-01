# Shared rules (one copy for the shop and the server)

A rule the browser and the Functions must agree on lives here once, in TypeScript. What each file covers, and why: the note at its top, and `docs/agent-notes/functions/2027-01-01-shared-rules.md`.

- After changing a file here, run `pnpm run build:shared` and commit both copies. Never edit `functions/shared/` by hand (`scripts/sharedRules.test.ts` fails on a stale copy).
- A shared file is pure (no Firebase, page or network) and imports only files in this folder (`./name`).
- Moving a rule here: merge both copies with the same behaviour, point both sides at it, delete the old server file, and keep the old parity test's cases running against the generated copy.
- `features/site/merchantFeed.mjs` keeps its own small copy of the pre-order date check, because plain Node scripts can't import TypeScript (`merchantFeed.test.ts` guards it).

## The shop's own money, country and clock

Never write these by hand, as a value, a fallback or a word the owner reads:

| Instead of | On the server (when the code runs) | On the pages | In the admin (`admin/moneySign.ts`) |
| --- | --- | --- | --- |
| "CAD", "CA$" | `shopCurrency()`, `shopSign()` (`functions/shopMoney.js`) | `shopCurrency()` (`lib/shopProfile`) | `SHOP_CURRENCY`, `MONEY_SIGN`, `MONEY_NAME` |
| "Canada", "province", "postal code", "Canada Post", "e-Transfer" | `shopCountry()`, `shopCountryName()` | `shopCountry()`, `homeCountryName()` | `SHOP_COUNTRY`, `US_SHOP`, `POSTAL_LABEL`, `HOME_CARRIER`, `BANK_TRANSFER` |
| "America/Toronto" | `shopConfig.timeZone` | `shopTimeZone()` | `shopTimeZone()` |

- CAD and USD only; a US dollar shop is a US shop. Stored amounts are in the shop's currency, and every exchange rate starts from it.
- Still Canadian or Eastern on purpose: sample text in previews, the platform's own bill, and the timetables of scheduled jobs.

## Changing a money rule

- Add the rule to the random-cart checks (`discountMath.property.test.ts`, `shippingAndTax.property.test.ts`): shop and server agree, whole cents, never negative, and the order of the bag never matters. A failure prints the smallest bag that breaks it.
- Practice, test and sandbox orders never count in the books. Tips and gifts never count as sales.
- A refund gives back the share really paid, never the list price (`refundMinorFor`).

## Requests and records

- Describe a new admin request with a schema from `edge.ts` (examples: `orderActions.ts`, `giftCardActions.ts`). The server reads it with `readBody(req, res, schema)` before touching a record, and the admin builds it with `satisfies`. Friendly business checks stay in the handler.
- Type admin code with `OrderRecord` and `BookRecord` (`records.ts`), not `Record<string, any>`. A discount's stored shape is `discountRecord.ts`.
