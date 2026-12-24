# The backup alert knows about weekly copies (24 December 2026)

A shop in the shared system copies its own folder weekly (`functions/shopSettings.js` `ownCopyDue`, 17 November 2026), but
`describeBackup` still called anything over two days "overdue", so every such shop had a false alert most of the week. It now
takes `weekly` (default `weeklyOwnCopy()`): late after nine days, a week plus two nights to try again. A failed copy still
alerts at once. Change the two schedules together.
