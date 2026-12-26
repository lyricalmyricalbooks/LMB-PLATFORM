# Every setting tried on two more starters (26 December 2026)

`AUDIT_STARTER=starter-homeware` and `starter-photobooks` on `scripts/studio-control-audit.mjs`. What it found:

- **Capitals on a part's buttons** did nothing where the website's small letters have a case of their own
  (`smallPrintCase` is `!important`), and the switch could only turn capitals on. Now a choice of three (Automatic,
  CAPITALS, As typed); `btnS` sets `--own-case`, which the small-letters rule reads. Saved `true` still means capitals.
- **A part's Buttons page reached only the oldest parts.** Openings, photo-and-words and picture parts with a class-drawn
  button (`fm-po-btn`, `fm-page-btn`…) ignored all of it. A new button must take `style={btnS(settings)}`; the second button
  beside it `btnShape`; a button drawn as a plain link `linkS` (a colour or an outline turns it into a button). `--own-corner`
  is where a starter's `!important` corners give way. Outline takes the words' colour around it, never the filled button's.
- **Custom pages** settings never reach a page whose words have their own layout, which is most starter pages. They say so
  once, at the top (`page-of-parts` in quietSettings.ts, `followsPageLook` in pageWords.ts, once by studio.css). A new note
  that fits several settings on one page needs its lines in studio.css, or it repeats beside each.
- Still to do: "Follows the mouse" works only on the first kind of button.
- A header whose pieces were placed by hand decides where its links, name and logo go; smaller-category settings need
  smaller categories; one corner for the whole website wins over the cards' own. All say so now.
- Not faults: `cartDrawerSide` (the audit keeps the bag's page open), `phoneHeaderSolid` (waits for its switch, which the
  audit misses when the starter never set it).
