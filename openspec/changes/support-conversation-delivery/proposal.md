# Reliable support conversations

Account and Control Room replies reuse a message reference when the same submission is retried. Reuse the original notification key even after later replies. Return a conflict on stale writes rather than replacing newer messages, assignments or notes. Keep drafts in memory within the signed-in account and discard them on account changes.

Verify email interruption and retry, conflicting writers, private request ownership and legacy records. Check simultaneous browser drafts during refresh and sign-out. Deploy platform service and stores together before publishing clients. Old clients may omit the reference. Roll back clients then service together, retaining optional revision and message fields. Avoid concurrent old writers during rollback.
