# Launch emails

- `onLaunchSignup` (a new `stockAlerts` row for a Coming soon product) sends `launch_joined` once. The row is claimed first
  (`joinedMailAt`), then `claimEmailSend("launchJoined")` limits one address to 3 a day and the shop to its own allowance,
  so a flood of sign-ups can't use up the allowance of order emails.
- `onBookRestocked` handles release: it writes `launches` and `launchPeople` first, then marks the rows pending. A retry
  rewrites the same documents. `sendRestockAlerts` sends `launch_out` for those and the older back-in-stock mail for the rest.
- A privacy request finds, exports and erases `launchPeople` as well as `stockAlerts`.
- `launch_out` counts as marketing (`services/email/streams.js`), `launch_joined` answers something the person just did.
