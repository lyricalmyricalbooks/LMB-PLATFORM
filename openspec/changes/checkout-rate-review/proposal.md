# Phase 34 • Review a revised shipping service

Keep the terms of a manual checkout selection in memory. A replacement quote with changed price, service or transit terms clears that selection before totals or submission can use it. Show the existing localized review prompt.

Run shippingSelection, cartDestination and FulfillmentMethodPicker tests. In preview, refresh an explicitly chosen rate with an unchanged ID and a changed amount. Verify that a new choice is required. Unchanged terms should retain the choice.

Deploy via the Shop workflow. Restore the previous Shop bundle to roll back. No persistent data changes.
