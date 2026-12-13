# Support desk guide

## Intake and ownership

Open Support requests in Control Room. Assign the request before acting. Use the language shown beside the sender. If none appears, follow the sender’s language. The email template follows the preference, but the reply text is sent exactly as written. Use an internal note for investigation details. Keep secrets, recovery codes, customer records, full addresses and payment credentials out of tickets and status updates.

Record the affected shop, environment, first observed time and time zone, affected task, sanitized reference and last successful attempt. Confirm scope and role before discussing a shop. A ticket by itself never authorizes account access, an ownership transfer or a refund. Escalate possible data exposure, incorrect charges or widespread loss of service to the incident lead immediately.

## First response by task

| Report | Check first | Safe next step and closure evidence |
| --- | --- | --- |
| Charge, refund or missing order | Separate the platform invoice from a shopper payment. Compare currency, amount, provider reference, order and event history in the same environment. | Ask the customer to hold off on another payment while status is unknown. Send discrepancies for financial review. Record matching final states and receipt availability before closing. |
| Lost account access | Check whether the person can access the registered email and the normal sign-in or recovery screen. | Direct them to account recovery. Never request a code or change an address from a ticket. Escalate disputed ownership. Confirm the owner can sign in and review sessions. |
| Domain or certificate | Compare the assigned shop address with the custom hostname. Check domain verification, certificate status and the last change time. | Preserve existing mail and unrelated records. Offer the assigned address only after checking it opens the right shop. Confirm both HTTPS addresses and redirects before closing. |
| Failed import | Check batch ID, upload expiry, mapping, validation errors and counts already applied. | Preserve the original file privately. Resolve partial writes and duplicates before retrying. Test a small sample and compare final counts. Never request a full catalogue in a ticket. |
| Stalled opening or data loss | Check the latest job, last healthy release and available restore evidence. Establish which shops are affected. | Avoid creating a second shop. Escalate ambiguous writes. Rehearse recovery in isolation, compare orders, inventory and permissions, then obtain approval before changing production. Record the restored revision and verification time. |

## Incidents

For a suspected bad release, pause further releases in the run book. A pause takes effect between shops. Identify the last compatible version and test it on an isolated shop. If the desk does not offer rollback, escalate to the release operator. Only roll back the affected shop after confirming data compatibility and authorization. Record the reason and outcome. Resume releases after the incident lead verifies recovery.

Preview the public status note before publishing. Replace every bracket, include a time zone and omit identifying information. Use the same incident timeline in both languages. Update the note by the stated time even if the cause is still unknown.

- We’re investigating [symptom] affecting [task] since [time]. [Safe workaround]. Next update by [time].
- Nous examinons [symptôme] qui touche [tâche] depuis [heure]. [Solution temporaire]. Prochaine mise à jour au plus tard à [heure].
- [Task] has recovered as of [time]. We verified [check]. [Action for affected customers].
- [Tâche] fonctionne de nouveau depuis [heure]. Nous avons vérifié [contrôle]. [Mesure à prendre].

## Handoff and closure

Reply inside the ticket. Confirm the reply appears in account history. Check mail status separately. A saved message or an accepted send does not prove inbox delivery. If email failed, check the outbox and its retry state before resending. Mailbox replies do not automatically join the thread. Direct follow-ups to the original account request.

Record the assigned person, next check time, pending action and evidence in an internal note. Close after confirming the outcome. A further account reply reopens the ticket. For a release drill, use controlled test inboxes in both languages and verify receipt, agent reply, history, closure and reopening. Record any missed delivery as an open release issue.
