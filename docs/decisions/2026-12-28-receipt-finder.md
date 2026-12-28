# The receipt finder works by forwarding, not by connecting Gmail

28 December 2026. Asked for: "I want to use the AI Gmail receipt finder feature from my inventory app and build it in the
colophon app, redesigned and improved upon". Julian chose "Build it, owners forward receipts".

- **Forwarding.** Reading somebody's Gmail needs Google's restricted permission: a review and a paid security check every
  year. Gmail can already select everything a search finds and forward it as attachments, so the owner sends the lot to their
  shop's own receipts address and nobody's inbox is read. New ones come by a Gmail rule we write for them.
- **The owner decides.** Receipts are read, sorted and matched, and nothing is added until the owner says so. Doubtful ones
  (two totals, no tax number, only a link, a closed month) wait under "To check" with the reason.
- **The limits stay.** 150 emails a day for each shop, and the platform's own ceiling on AI. Notices are left out before
  anything is read, so they cost nothing.
- **A switch.** `receiptfinder` starts off everywhere, like every page that takes another's place; it is turned on in the
  control room, test shops first. Off, the earlier "Receipts by email" window is there as before.
- **Not yet tried with a real Gmail account.** Gmail's "Forward as attachment" with 50 emails at a time, its hand-over to
  Google Drive above 25 MB and the imported rule were built from Google's help pages and made-up emails.
