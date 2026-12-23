# The Helper's face and chat, second look (23 December 2026)

Julian: "the helper logo needs a cuter bento colophon design, and inside the chat, the conversation and results need to be
designed better". He picked the lilac bubble (C) from https://claude.ai/artifact/2uEdrALaTLsqePTgSGPWib. This replaces what
`2026-12-23-helper-bento.md` says about the tray; the rest of that note stands.

- **The face** is `HelperLogo` (`mood`: hello, thinking, done, oops; `moodOf` in HelperChat.tsx reads it from the message).
  It is a mark, so its colours (`--rp-face*` in adminThemes.css) are the same by day and night. Never put it on a lilac
  tile. Menus use `HelperIcon`, the same bubble as a line icon.
- **No tray and no frame.** The chat is cream and the tiles lie on it. A helper message starts with its face and name on
  their own line (`Who`), so cards have the whole width, on a phone too.
- **The coloured tile has a picture**, chosen by the words in its title (`artFor` in tileRules.ts, first match wins). A
  new kind of answer only needs a word there; with no match it has none.
- **Bars** have the name written on them. **People** (`Shown` in lilac with more than three rows) put the first name large
  and list the rest. **Old and new**: the old value, an arrow, the new one; a long text has the old one struck out above.
- **Buttons** are 46px, and fill the row where the card is narrow. "Looked at" and "Not right?" share one quiet line.
- A card that only shows something is read from the question down; one that waits for a yes keeps its buttons in sight.
