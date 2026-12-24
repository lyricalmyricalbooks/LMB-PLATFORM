# Bank files live beside the bank feed's lines (24 December 2026)

**Decision.** A file downloaded from a bank is read in the browser and only its lines are sent. The server
(`apps/shop/functions/bankFiles.js`) keeps them in the same private place as the paid bank feed's lines, so sorting, matching
and agreeing with the bank work the same way for both. It needs no add-on and costs shops nothing.

**Adding the same file twice is safe.** A line is already here when the account holds as many lines of that day and
amount as the file does, so two equal sales on one day both stay. Files that overlap add only what is new, even when the
bank words a line differently the second time.

**Limits.** Twelve accounts from files. Decided lines are kept 400 days, like the feed's. The file itself is never stored.
