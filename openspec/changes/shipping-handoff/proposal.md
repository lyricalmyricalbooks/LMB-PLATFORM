# Phase 34 • Carry a shipping choice into checkout

Keep an explicit estimate selection for this tab and parcel. Match only one current rate with the same ID, service, amount and destination. Ask for a new choice in English or Canadian French on mismatch. Checkout remains authoritative.

Verify cartDestination tests and Shop type checking. In preview, choose a non-default rate, reload checkout, then change the postal code and confirm a new choice is required.

Deploy the Shop bundle through the existing workflow. Restore the prior bundle to roll back. Older clients ignore the optional session field.
