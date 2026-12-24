# Pop-up windows that do more (24 December 2026)

Julian approved four stages: bookings, money, long forms, then every other window. Reuse these parts; don't draw new ones.

- `riso/popup.tsx` (`popup.css`): `TwoCols` in a `size="wide"` `Dialog`, `Pan`, `Chips` / `ManyChips`, `DayStrip`, `Heads` (a warning or an offer), `FootSum` (what is about to be saved, in `footerStart`), and after saving `SavedTicket` + `NextSteps`.
- `PersonFinder` + `peopleStore.ts`: find a customer by name, email or phone. Anywhere a window asks for a name and email, use it. `needs="either"` accepts a phone number. Call `forgetPeople()` after saving someone new.
- `Dialog` asks before a press outside or Escape loses typed words (`lib/typedGuard.ts`). `unsaved` = something is picked that no text box shows; `savesItself` = never ask; `data-not-typed` = a box that doesn't count.
- `BookingWindows.tsx`: New booking, Book again, Move, waitlist booking, add to a class. All pick a time with `WhenPick` (op `freeDays` for the counts, `times` for the day).
- `BlockWindow.tsx`: makes and changes a block. A block may have `days` (weekly on those weekdays) or `to` (last day). Both are optional, so older blocks read as before.
- Server: the owner's `create` takes a phone number instead of an email; the website still needs an email.

## Money windows (stage 2)

- `stockroom/SaleBasket.tsx`: one sale of several products, shared by the window on Sales history and the Record a sale page. Each product is its own row, saved in turn; what was saved leaves the list, so a retry never records it twice.
- `stockroom/MarkPaid.tsx`: every "Mark paid" for a stockist's invoice. The receipt email stays off until the owner turns it on.
- `GiftCardIssue.tsx`: gift cards and store credit. `sendOn` (a day) is stored on the card; `functions/giftCardSend.js` sends it with the 8am run and tries again for a week.
- `RefundDialog.tsx` + `refundWindow.ts`: Refund order and Take items off. A blank amount is never a full refund; "Everything" is its own choice. The tax share is an estimate from the order's own figures, so the amount stays editable.
- `PaymentLinkDialog.tsx`: products by photo (`rp-pop-picks`), `PersonFinder`, and the address of the customer's last parcel (`Person.address`).
- More parts in `riso/popup.tsx` / `popup.css`: `Stepper`, `.rp-pop-picks`, `.rp-pop-things`, `.rp-pop-each`, `.rp-pop-nums`, `.rp-pop-pair`, `.rp-pop-then`.

## Long forms (stage 3)

- `riso/makeWindow.tsx`: `StartWindow` (start fresh or copy one; the very first one opens straight on the empty form), `MakeCols` (form left, side right), `SeenCard` (what customers will see), `StillToAdd` (jumps to the field by its label), `MakeFoot`, `PickOr` (pills + Something else). Keep every part of a form in view on the one page; never fold parts away.
- `EventWindows.tsx`, `RentalWindow.tsx`, `PlanWindow.tsx`, `ServiceWindow.tsx` (services and classes) hold the windows; the pages keep the lists. `ProductPicks.tsx` picks products by photo.
- A copied event is a draft, a copied rental item is hidden, and every copy gets ids of its own. A copied course keeps its times but not its old dates.

## Every other window (stage 4)

- `ProductPicks` with `tick` picks or unpicks instead of counting: collections, set offers, launches, the gift in a discount, social posts, QR codes. `onMany` adds Pick all, `locked` stops one.
- `NewCollectionWindow.tsx`: a collection can start by hand or by a rule (`fillRules`).
- `stockroom/NewCodeWindow.tsx`: what a QR code opens. Only pages this shop has on are offered; "Something else" takes any link.
- `stockroom/CashCount.tsx`: the drawer typed or counted. Only the total is kept. Sums are in cents.
- `stockroom/recentFairs.ts`: the last five places sold at, on this device only.
- `usualDrives` (`mileage.ts`): past drives offered again. `CheckInDialog` lists who is still to come today.
- Starting words for member posts and giver updates mark gaps with "…"; neither can be sent while one is left in.
