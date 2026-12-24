# Settings by thing (24 December 2026)

Julian, with four pictures of Product cards' settings: "you need to find a better way to organize and present info like this so
it is more user friendly", and "i don't want to … dumb down the features".

**What was wrong.** A part's settings were sorted by kind (`fieldKind`: colours and type, spacing, show or hide), read from the
setting's address. Everything about "Sold out" was in three lists, "Spacing and size" held one badge corner, names were cut off.

**Now.**
- A picked part has two pages: **Basics** and **More choices** (`PanelPages`). More choices lists topics named after what an owner
  sees (Photo, Price, Sold out). A topic opens on its own page with one way back. A small green number says how many settings in
  it the owner changed.
- `settingTopics.ts` holds the topics (`TOPICS`, keyed like `PIECE_SETTINGS`, plus `section` for added parts, and
  `REGION_TOPICS` for the box around one thing). Entries are `"key=Short name"`; `sw()` is a switch whose own settings show only
  while it is on. A setting no topic names still shows: under its list from "Every setting" (settingsMap.ts), else by kind.
  **A new setting of a part needs a line there**; `settingTopics.test.ts` fails without one, and checks nothing is lost.
- `settingChoices.tsx` draws the choices: pictures (`CHOICE_ART`) where a word can't say it, two or three short words side by
  side, otherwise a drop-down that says only the choice's name with its meaning on a small line under it (`choiceName` splits
  the label at ": " or " ("). The select itself is still there, so keyboard, phone and `selectOption` work as before.
- "Automatic" replaces "Default" and "Inherit" on screen for a setting nobody has set; a colour shows an empty dotted ring.
- With a mouse, a row's "i" shows when the row is pointed at or focused. It always shows on touch screens.

Nothing saved changes: same settings, same values.

**Browser checks.** `openMore(page, topic)` opens a topic in `scripts/studio-e2e.mjs`; `findSetting` uses the search box.
