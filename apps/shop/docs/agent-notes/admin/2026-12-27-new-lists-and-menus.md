# New lists, calendars and top menus (27 December 2026)

Behind the control room's **New lists and calendars** (`newmenus`), which starts off and, like `trywebsites`, is only on for a shop that `platform/features.on` names. Off, every page is exactly as before. Design: https://claude.ai/artifact/66hcVuYiKjSkPJdFCTfNdE

- **The shared menu stays as it is** (`ActionMenu`, `.rp-menu`: More, Filter, bulk, the three dots). Julian chose that on 27 December. `newMenus.test.tsx` fails if the switch changes it.
- **No page has to do anything.** Keep using `<select>`, `<input type="date|time|datetime-local|color">` and `<input list>`. `pickers/pickers.js` listens on the document, opens our panel in place of the browser's and writes the choice back with `input` and `change`, so labels, checks and React handlers work as they did. A new page gets the new look by itself, in Studio too.
- An option can say more with `data-hint="42 people"`, and be found by other words with `data-also="tape"`. Words for lists shared by many pages are in `pickers/alsoCalled.ts`.
- Over 12 options a list gets a box to type in. Under 700 px a panel is a sheet from the bottom; suggestions always stay beside their box.
- `pickers.js` is a copy. Change `shared/pickers/pickers.js`, then run `node shared/pickers/sync.mjs`.
- **The panel is a shadow root inside a `[data-picker]` box next to the control**, never inside its label. Its events stop there, so a dialog sees neither its presses nor its Escape. Code that calls `showPicker()` itself must first check `e.defaultPrevented` (see `riso/popup.tsx`).
- **Shop status, account and shop menus** (`riso/shellParts.tsx`, `Dashboard.tsx`) read `useNewMenus()`. `MenuSheet` lifts them into a sheet on a phone.
- **Control room**: `control-room/ui/newMenus.js` and `newMenus.css`, on as soon as the feature is on for anyone.
- Checked in a real browser by `pnpm run test:pickers` (`PICKER_SHOTS=dir` saves pictures; CI keeps them as `picker-pictures`). By hand: `admin-fixture.html?page=discounts&on=newmenus`.
