# Early access to a launch (24 December 2026, step 2 of launch waitlists)

The people an owner picks can buy a Coming soon product before its launch. Set on Products › Launches › a launch (`EarlyAccess.tsx`; its words and choices are in `earlyWords.ts`).

- **What is public:** `books/{id}.early = {round, minutes, keep, max}` only. Who gets in is private: the choice sits in `launches/{id}.plan`, each person in `launchGuests/{bookId}__{hash of the address}` (server only; the rules default closes it). `src/shared/launchDay.ts` › `earlyAccessOf` / `earlyAccessOpen` is the one rule for when it is open.
- **The pass:** `{hash of the address}.{signature}`, in the email's link (`?early=`). It names the person and nothing else: checkout refuses it with any other address (`early_email`), so a forwarded link buys nothing. Someone signed in with a verified address gets the same pass from the public action `launchEarly`.
- **Checkout:** a line with `earlyPass` gets past Coming soon only in `priceOrder` (`earlyAccess.checkLine`), which writes `earlyGuest` on the order's line; one sent by a browser is thrown away. The most each person can buy and the pieces kept for launch day are enforced inside `reserveStock`'s transaction. Only paid or placed orders count towards a person's most, so an abandoned checkout never locks them out.
- **When:** the 15-minute sweep writes the guests up to 20 minutes before it opens (signing in works from the first minute) and sends `launch_early` once it is open. Once opened, who gets in is locked; the other choices can still change.
- **Emails:** kind `launch_early`, marketing rules (opt-outs, postal address, unsubscribe link). People who can't be emailed still get in by signing in.
- **After the launch:** `recordRelease` moves the plan to `launches/{id}.early` for the results page, and the bag drops the pass from its line.
- **Privacy:** export and erase cover `launchGuests`.
