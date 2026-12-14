# Owner billing history

Show monthly usage and forecasts, preview alert headroom and export measured usage. Search loaded invoices by number and state, request older pages, review line items and download the current results. Use raw signed cents and each bill's own currency. Never export payment links or addresses. The language switch applies to costs and invoices independently of email settings.

## Acceptance
Run node --test accounts/billing.test.js accounts/costView.test.js services/billing/planChanges.test.js services/billing/costTracker.test.js. On the account billing page switch language, save a decimal-comma alert, load older invoices, filter and export. Confirm a pending month is never shown as zero.

## Delivery
Deploy Platform updates the API and account assets. Older responses still render with downloads hidden for missing invoice totals. Revert and redeploy to roll back. No data migration or charge changes.
