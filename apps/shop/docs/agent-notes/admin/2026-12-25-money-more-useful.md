# Money pages that say what to do next (25 December 2026)

Julian asked for every admin page to be more useful without losing anything. The lists stayed; what opens from a row grew.

- **Sales:** `SaleStory.tsx` holds one sale's drawer and one product's (`ProductSales`). A mixed order shows no money for one
  product, because the order's total isn't that product's. The button still leads where a sale is changed.
- **Invoices:** `payHistory` (`stockroom/moneyStories.ts`) matches a customer by name and by person or stockist. `Email it` sends first, then
  saves (`markEmailedChange`); a failed save says the email went. A draft is owed only after that.
- **Remind all** (`canRemindNow`) skips a missing address, a promise still running and a reminder in the last day. Each is logged.
- **Quotes:** after 5 days with no answer the quote offers a follow-up; it is logged like the first email, so the count starts again.
- **Repeating:** a row opens its story. `skipRepeatChange` names the day it skips, so two presses or two devices skip once.
- **Stockists:** `stockistNext` gives one next step: late invoice, not billed, nearly sold out, then 60 quiet days.
- **Writing to one person:** `stockroom/WriteNote.tsx` wraps `WritePeople` and sends through the stockist note function.

Not covered by a new control room switch: these add to features that already have one.
