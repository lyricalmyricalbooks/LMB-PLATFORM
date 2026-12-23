# Pop-ups, long forms and settings (23 December 2026)

Part two of the full admin redesign (part one: the frame, `2026-12-23-bolder-frame.md`).

- **Pop-up headers** are coloured. `riso/dialogMark.tsx` picks the picture and colour from the title; add a line there for a
  new subject. A title that is someone's own words gets no picture. Styles: `riso/frame.css`.
- **Long forms** are split with `FormGroup` (`riso/FormKit.tsx`: title, icon, tone). Use it instead of `.rp-sect` headings.
  A `fieldset` in a pop-up keeps its legend inside the box: add its class to the `.rp-fg` rules in `frame.css`.
- **Settings cards** get their picture from `riso/cardMark.tsx`, by title.
- **Lists to tick for printing** (Hang tags, Tally sheet) use `stockroom/PickList.tsx`, with product photos.
- **Files to download** go in `.xp-files`, one row each. **Two ways to bring something in** use `.imp-ways` / `.imp-way`,
  with the fine print folded in `.imp-how`.
- **Who's coming** shows how many are checked in, filters with counts, and one card per person. Times read "10:43 AM" today
  and "Thu, Dec 24, 10:43 AM" on another day (`heldText`).
- On a phone, a page whose only header control is a menu keeps the menu's whole word: the title is smaller there
  (`riso/calm.css`). The search box in a list's head takes its own line when two menus sit beside it.
- Check a pop-up filled in, at 1440, on a phone and in the night look before shipping it.
