# Whole-shop retention review

Show closed shops separately from dropped apps, with missed warnings, download windows and outstanding work. Open the shop record for investigation. No deletion or notification is triggered.

Run node --test control-room/appsClosing.test.js control-room/deletionNote.test.js. Deploy the platform API and Control Room. Revert both for rollback. No data migration. Tenant removal still needs isolated verification.
