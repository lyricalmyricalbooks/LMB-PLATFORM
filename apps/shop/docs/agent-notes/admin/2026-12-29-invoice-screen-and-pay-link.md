# New invoice screen and the card pay link (29 December 2026)

Approved design: https://claude.ai/artifact/S99c9dJDAwZhciwYVeyNQ9.

- **Screen.** `stockroom/InvoiceEditor.tsx` makes invoices, quotes and repeating invoices: four cards, `PaperPreview.tsx` (the real
  `invoicePaperHtml` in a shadow root, so no reload per key press) from 880px of page, otherwise behind "See what they'll get".
  The bar's total is `StatusBar`'s `lead`; quiet sentences with one underlined button are `FormMore line`.
- **Order of a send** (`invoiceSend.ts`): save as a draft, make the link, email, mark sent. Any step that fails leaves a draft and
  opens it. A link that couldn't be kept on the invoice is closed at once. Use `sendInvoice` for every new way to send one (the
  helper and the reminders already do).
- **Two ways to pay on one invoice.** `inv.stripe` is the card link, `inv.paymentLink` the owner's own words or link; read them with
  `cardUrlOf` and `ownPayOf`, never `paymentLink` alone (older invoices keep the card link there too). `inv.cardPay` says the owner wants one.
- **A changed total drops the link** (`dropCardLink`) and makes a new one; a changed number or due day only updates the pay page (`update`).
- **Email.** `sendNote` takes `bill` and the server lays it out. Its button opens only this shop's `/track?invoicePay=<32 hex>`.
- **Switches.** Control room `invoicelinks` (server refuses new links; settle-ups and links already sent go on), the shop's own in
  Invoice details (`cardLinks`), and the switch on each invoice.
- **See it:** `admin-fixture.html?page=stockroom/invoices&busy=1`, plus `&links=unconnected` or `&links=off` (Stripe can't be reached).
- **Closed shops.** `UnderConstructionWall` leaves `/track?invoicePay=<32 hex>` open, so invoices can be paid before the website opens.
