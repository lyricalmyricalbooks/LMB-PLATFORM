# Reports and notes (24 December 2026)

Stage 4 of the approved Shopify level plan, designs https://claude.ai/artifact/JmeAMPcXeqkvqzLHePesKN. Code: `src/app/admin/reports/`.

- Extra feature `reports` (`src/shared/extraFeatures.ts`), off until the owner switches it on. It has no menu item: it adds two
  pages to Analytics (`analytics/reports`, `analytics/notes`), so its entry has a `place`.
- **Money in a report is what people paid for the goods**: after the order's discount and refunds, before tax and delivery, shared
  between the lines by price. That way the same orders have one total however they are split. Home and Notes count the whole
  order, delivery and tax included, so their figure is higher; the report says so under its rows.
- Only website orders are counted (paid, no tests, not the owner's own). Till sales live in the stockroom.
- "New customers" had never bought before the dates began; "came back" had. An order with no email is in neither.
- A note is compared over its own days, or its first three (one for a closed day), with as many days before it. While it is
  still running, only the days so far count on both sides.
- Saved in admin-only `adminPrefs/reports` and `adminPrefs/dayNotes`, never `settings/*`, which anyone can read. Each change
  reads what is saved first, so two open windows don't wipe each other.
- Sample: `admin-fixture.html?page=analytics/reports&busy=1` and `analytics/notes&busy=1`; without `busy` nothing is saved yet.

**Control room switch.** Prices by country, More languages and Reports and notes each have a line in `control-room/features.js`
and `src/shared/featureSwitches.ts`. `countryPriceFor` and `otherLanguages` ask `extraOn`, so the website and the server agree
the moment one goes off. English and French side by side (`design.bilingual`) is older and stays. Reports are tabs, not a
page, so `Dashboard` hides them itself.
