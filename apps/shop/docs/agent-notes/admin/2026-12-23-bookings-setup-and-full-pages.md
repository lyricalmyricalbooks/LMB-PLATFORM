# Bookings setup screens and full-screen pages (part three of the admin redesign)

- Pages opened with `PageHead back=` keep their parent page's picture and colour: `Dashboard.tsx` passes `pageLook` to the
  header for them too. Nothing to set per page.
- `BookingSetupTops.tsx` holds the board tops of Bookings' setup pages (services, packs, team, hours, team pay, rota).
- `FormSection` and `SectionCard` draw their picture from the title (`riso/cardMark.tsx`). A new form part needs its title
  added to `MARKS`, once (a duplicate key fails the type check).
- The product page's look is `productEditor.css`, loaded after `books.css`. It overrides the older square rules for
  `.book-editor-riso` in `riso.css`; change the look there.
- A bill opened inside Expenses hides everything around it (`onFull` on `BillsBoard`, `data-one-job` in `money.css`), so the
  form is the whole page.
- `SummaryRail` tones: mint for money coming in, apricot for money going out, sky for what something does.
- When checking "every page", list every `PageHead back=` and every page opened from a menu, not only buttons that open a
  pop-up. Bookings' setup screens were missed twice that way.
