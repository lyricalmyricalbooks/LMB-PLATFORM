# Phase 36 · Signup coverage by market and business

Let product shops select their catalogue type, including books for bookshops and small presses. Let every business choose English or Canadian French for platform email, independently of shop content. Keep the existing automatic language and optional product choices. Restore the choices across devices.

## Verification

Run node --test signup/frontDoor.test.js to exercise twelve combinations of business type, market and platform email language. Check the stored draft, country, plan, currency and language plus the single signup and single trial after retry. Trial creation is simulated. Payment, booking, professional review and human acceptance remain separate.

Run the browser walkthrough with setup mode built and SETUP_ADMIN_REQUIRED enabled. Confirm the book and French email selections return in a separate browser context. Test existing shops that previously chose a product type.

## Release

Deploy the API and then the pages through the platform workflow. Check service availability, trial pricing and email language on a test identity. Revert the pages and API together if needed. The additional draft fields are optional and no published catalogue is modified.
