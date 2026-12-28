# New lists, calendars and top menus (27 December 2026)

Behind the control room's **New lists and calendars** (`newmenus`), which starts off and, like `trywebsites`, is only on for a shop that `platform/features.on` names. Off, every page is exactly as before. Design: https://claude.ai/artifact/66hcVuYiKjSkPJdFCTfNdE

- **The shared menu has it too** (`ActionMenu`: More, Filter, bulk, the three dots). Julian first seemed to want it kept, then said "change them all" (27 December). While on, `ActionMenu` draws `pickers/MenuRows.tsx`: from a named button, tall rows with a coloured picture, the name and a line on what it does; from three dots, or with choices to tick, short rows. Danger rows are red, last and set apart (a menu with `group`s keeps its order). It opens upwards when there is more room there, scrolls when long, and is a sheet on a phone.
- **A choice's picture and line come from its name**, in `pickers/menuLook.tsx`. A new choice needs nothing; add a line there if the name leaves a question, and only one that is true on every page with that name. A page can give its own `icon` and `line`. A menu drawn by hand uses `<MenuPicture of="…" />` (the designer's three dots).
- **No page has to do anything.** Keep using `<select>`, `<input type="date|time|datetime-local|color">` and `<input list>`. `pickers/pickers.js` listens on the document, opens our panel in place of the browser's and writes the choice back with `input` and `change`, so labels, checks and React handlers work as they did. A new page gets the new look by itself, in Studio too.
- An option can say more with `data-hint="42 people"`, and be found by other words with `data-also="tape"`. Words for lists shared by many pages are in `pickers/alsoCalled.ts`.
- Over 12 options a list gets a box to type in. Under 700 px a panel is a sheet from the bottom; suggestions always stay beside their box.
- `pickers.js` is a copy. Change `shared/pickers/pickers.js`, then run `node shared/pickers/sync.mjs`.
- **The panel is a shadow root inside a `[data-picker]` box next to the control**, never inside its label. Its events stop there, so a dialog sees neither its presses nor its Escape. Code that calls `showPicker()` itself must first check `e.defaultPrevented` (see `riso/popup.tsx`).
- **Shop status, account and shop menus** (`riso/shellParts.tsx`, `Dashboard.tsx`) read `useNewMenus()`. `MenuSheet` lifts them into a sheet on a phone.
- **Control room**: `control-room/ui/newMenus.js` and `newMenus.css`, with a picture for each choice (`pictureOf`) and a sheet on a phone; on as soon as the feature is on for anyone.
- Checked in a real browser by `pnpm run test:pickers` (`PICKER_SHOTS=dir` saves pictures; CI keeps them as `picker-pictures`). By hand: `admin-fixture.html?page=discounts&on=newmenus`.
