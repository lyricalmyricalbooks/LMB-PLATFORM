# Morning inventory and shipping work

Reuse the existing scheduled scans for the selected business. Only counts and the scan time enter systemStatus/ownerMorning. Disabled scans produce no new counts. Keep alerts independent of delivery marks. Hide snapshots older than 26 hours and label partial shipping lists.

Run the shop lowStockAlert suite and accounts/accounts.test.js. Confirm the owner can open Inventory and Orders and snapshots stay scoped to the selected shop.

Deploy Platform, then the shop function via the normal test-shop and shop release workflow. Older shops simply omit the tiles. Revert and redeploy both to roll back. The last aggregate expires from display without cleanup.
