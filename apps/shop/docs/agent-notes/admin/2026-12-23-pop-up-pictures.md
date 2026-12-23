# Pop-ups with a picture, and no browser grey boxes (23 December 2026)

- `riso/dialogMark.tsx` picks the round picture above a pop-up's title from the job in the title (`dialogMark`), or from
  the button of a question (`confirmMark`). First match wins; no match means no picture. Apricot needs care, mint money,
  sky stock and sending, lilac people and time, red only for deleting.
- `Dialog` takes `mark`: leave it out for the default, `null` for none, `{ node }` for a face (a customer's `Initials`, a
  product's `Photo`). A pop-up titled with someone's own words must pass its own mark, so a class called "Gift cards 101"
  does not get a gift.
- A small question has the picture above the title; a form or a side panel has it beside the title.
- Never use `window.confirm`, `alert` or `prompt`. Shop admin: `useConfirm` / `usePrompt`. Stockroom: `confirmDialog` /
  `promptDialog` in `lib/modal.js`. Plain platform pages: `ask()` in `shared/admin-look/ask.js`. Shop pages: `AskInline`.
- The old utility layer (`adminCompat.css`) now reaches Studio only; no admin page gets it.
