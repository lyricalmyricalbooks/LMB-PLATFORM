# Review outstanding subscription invoices
Owners can narrow loaded history by issue month, number and status, jump to open invoices, inspect hosted bills and export the same selection. Show only provider-reported open balances grouped by currency. Flag missing balances. No payment writes.

Verify with node --test accounts/costView.test.js accounts/billing.test.js and check month filtering after loading older invoices in both languages. Deploy accounts assets together through platform hosting. Roll back by restoring the previous hosting release. No data migration.

After reviewing a hosted invoice, refresh the loaded pages without clearing filters. A failed refresh keeps the previous records and warns the owner. Verify changing accounts mid-request discards pending results.
