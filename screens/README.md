# Screen finder

A redesign is not finished until every screen has been looked at. These tools find them all.

## The list

`lists/<app>.txt` holds every page, pop-up, menu, fold, question, email and printed page the code can produce.
A check fails when the code gains one that isn't on it.

| App | What it is | Checked by |
| --- | --- | --- |
| `shop-admin` | the shop admin, stockroom pages included | the shop tests |
| `studio` | the website designer | the shop tests |
| `control-room` | the control room | the walkthrough job |
| `platform` | sign-up, accounts, billing, help, status, emails, the public website | the walkthrough job |
| `stockroom` | the separate stockroom app | the stockroom job |

The plain-JavaScript apps (the last three) are marked as their files are served (`vanilla.mjs`), so their list has pop-ups,
folds, menus and questions but no "views".

```bash
node screens/check.mjs shop-admin --write   # or any app above
```

## Before a redesign

Both steps run on the practice copy (made-up records, no live data) and need the app's packages installed.

```bash
node screens/run.mjs shop-admin find  --out /tmp/before     # opens everything; writes map.json and missed.json
node screens/run.mjs shop-admin shoot --out /tmp/before     # day, night and phone pictures of every screen
```

A pop-up or menu is photographed by itself, so a new look on the page behind it can't hide that the pop-up was skipped.
Tried on 28 December 2026: page headings were changed and the pop-ups left alone; the compare named the four pop-ups.

`missed.json` names what could not be opened. Each entry needs a recipe in `recipes/<app>.mjs` (written steps to
reach it) or a reason in that file's `CANT_OPEN`.

## After a redesign

```bash
node screens/run.mjs shop-admin shoot --out /tmp/after --map /tmp/before/map.json --after
node screens/compare.mjs /tmp/before /tmp/after --scope orders,catalog --reviewed reasons.json
```

`compare.mjs` writes `/tmp/after/report.html` (before and after, side by side) and ends with an error while any screen
in scope did not change and has no written reason, still uses a colour, font or corner the redesign replaced, or can
no longer be reached. It also names every pop-up, menu, fold and question that was never photographed (from
`missed.json`): look at those by hand, then give each a line in `reasons.json` under its list name. Leave `--scope` out for the whole app. `reasons.json` is `{ "screen name": "why it stays" }`;
show the owner those reasons.

## Adding an app

One file in `apps/`: where the code is, how to open the practice copy, which parts are pop-ups and menus.
