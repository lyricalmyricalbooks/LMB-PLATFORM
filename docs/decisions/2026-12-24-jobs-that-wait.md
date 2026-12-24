# Jobs that wait are not jobs in trouble (24 December 2026)

"6 daily jobs need a look" stood on Behind the scenes for days, and none of the six was a new fault. A warning that is
always on hides the next real one.

- **A job whose schedule is paused** (`server/jobs.js` `waitingJobs`, today only making new shops) is *Switched off*, never late.
- **A job whose only failure is an unsent email while email sending is off** is *Waiting for email*, shown together once.
  One other failure in the same run and it is in trouble again (`services/jobs` `onlyEmailOff`).
- **The nightly backups** no longer count as failed when the note about stuck sign-ups can't be sent: the copies were fine.
- **The restore drill on GitHub** writes its run in the jobs' log, so the page shows how it went, not only that it was asked for.

Still to do, by the owner: switching email on (`server/README.md`, "Email through Google").
