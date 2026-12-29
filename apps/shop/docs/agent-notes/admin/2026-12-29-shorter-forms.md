# Shorter forms (29 December 2026)

Julian picked "Yes, all three" from before and after pictures: log a cost, new discount, new invoice.

- **`FormMore`** (`riso/FormKit.tsx`) holds the fields most people leave as they are. Its button names what is inside;
  `now` says what those fields hold while they are closed, so nothing set there is a surprise. `openWhen` opens it by
  itself, and it then stays open. Never put a required field in one.
- **A problem with a closed field must open it.** The invoice does this for its date and "Filed under" (`filingWrong`).
- **Log a cost:** receipt first (a photo fills in the rest), then what, how much, sales tax, category and date.
- **New discount:** what they get, then the code. Several codes and the note wait in `FormMore`.
- **New invoice, quote and repeating invoice** share one editor: who, due in, items. Number, dates and filing wait.
  A due date that is none of the choices shows in `now`.
- No field was removed: the old and new forms' labels were compared one by one.
