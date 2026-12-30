# Printed papers and business emails (30 December 2026)

- Document kit details row is flex, not equal columns: a block with line breaks (a name and address) takes about three
  shares, so email addresses don't break in the middle.
- A paid or cancelled invoice says "Total" / "Amount", not "due".
- A packing slip's order number is also in the table heading, which repeats on later pages.
- `documentKit` pages already break after each `.doc`: join several with nothing, never a break element (blank pages).
- The store receipt PDF prints the order number beside the page number on multi-page receipts.
- Emails to stockists, makers and suppliers share `shell()` in `functions/stockistReceipt.js`.
- To look at papers: call the pure `*Html` / `*Page` functions with made-up data and print with Playwright
  (`preferCSSPageSize`, backgrounds off, as a print dialog does).
