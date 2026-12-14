# Phase 33 — Daily shop activity

Load only the selected owner's shop. Use local calendar boundaries, order values before refunds and confirmed bookings. Keep open requests across all dates. Omit simulated and imported sales and avoid presenting truncated totals. Limit reads to 251 orders, 251 bookings when enabled and 51 customer requests. Provide direct shop-specific links even when the summary fails.

Run the account tests and browser walkthrough. Confirm owner authorization, local dates including daylight changes, no buyer data, mobile navigation and a failure in an optional read. Verify the deployed account API and browser together on a controlled shop.

Publish the API before hosting. Revert hosting first and the API second to roll back. No records are modified.
