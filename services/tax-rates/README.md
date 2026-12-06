# US sales tax rate files

The full sales tax rate for a US address (state, county, city and special districts), from the states' own free files,
so a US shop charges the right rate at checkout (Sales tax plan, step 2).

- `build.mjs` downloads the newest rate and boundary files of the 24 Streamlined Sales Tax states
  (https://www.streamlinedsalestax.org/ratesandboundry/) and the Census county and city names, and writes
  `out/us/<ST>/rates.json`, one `out/us/<ST>/z/<zip>.json` per ZIP code and `out/us/index.json` (about 15,000 small
  files, 160 MB). `sst.js` holds the pure reading of the files (tested in `sst.test.js`).
- `.github/workflows/deploy.yml` builds them on every deploy and once a month, and `site/build.js` publishes them at
  `https://lmb-platform-prod.web.app/tax-rates/` (not listed for search engines). If a build fails, shops charge the
  statewide rate until the next one.
- The shops' server reads them in `apps/shop/functions/usLocalRates.js` (cached), with the matching rules in
  `apps/shop/src/shared/usLocalTax.ts`: a street and house number, then the ZIP+4, then the ZIP code. A ZIP code split
  between places asks the Census geocoder (free, no key) for the county and city; with no answer it charges the highest
  rate in the ZIP code, never too little. California comes from the state's own free address lookup (CDTFA). In
  states that tax at the seller's address (`US_ORIGIN_STATES`), a sale inside the state uses the shop's address.
- Other states with local taxes (for example Colorado, Texas, Louisiana, Alabama, Arizona, New York) have no free
  official file here yet: those orders charge the statewide rate, and Settings › Sales tax tells the owner so.

```bash
node services/tax-rates/build.mjs                       # download and build into services/tax-rates/out
node services/tax-rates/build.mjs --from <folder>       # build from files already downloaded (<ST>/<files>, county.txt, place.txt)
```
