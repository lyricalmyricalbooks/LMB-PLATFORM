# Pop-up windows that do more (24 December 2026)

Julian approved four stages: bookings, money, long forms, then every other window. Reuse these parts; don't draw new ones.

- `riso/popup.tsx` (`popup.css`): `TwoCols` in a `size="wide"` `Dialog`, `Pan`, `Chips` / `ManyChips`, `DayStrip`, `Heads` (a warning or an offer), `FootSum` (what is about to be saved, in `footerStart`), and after saving `SavedTicket` + `NextSteps`.
- `PersonFinder` + `peopleStore.ts`: find a customer by name, email or phone. Anywhere a window asks for a name and email, use it. `needs="either"` accepts a phone number. Call `forgetPeople()` after saving someone new.
- `Dialog` asks before a press outside or Escape loses typed words (`lib/typedGuard.ts`). `unsaved` = something is picked that no text box shows; `savesItself` = never ask; `data-not-typed` = a box that doesn't count.
- `BookingWindows.tsx`: New booking, Book again, Move, waitlist booking, add to a class. All pick a time with `WhenPick` (op `freeDays` for the counts, `times` for the day).
- `BlockWindow.tsx`: makes and changes a block. A block may have `days` (weekly on those weekdays) or `to` (last day). Both are optional, so older blocks read as before.
- Server: the owner's `create` takes a phone number instead of an email; the website still needs an email.
