# Join the list (24 December 2026)

A Coming soon product shows `extras/pdp-launch-list/LaunchList.tsx` where the Coming soon button and stock line used to be:
when it is out, the time left, an email box, and after joining the calendar file and Leave the list. While early access is open
everyone else reads when it opens to them. `showPdpLaunchList` off brings the old button and its sign-up back.

- **Next launch** (`LaunchSection`, `SectionComponents.tsx`) is the same on any page. Its words (`LaunchWords.tsx`) are fetched
  only by a page that has the part. With no product picked it takes the next one with a launch time; with none, nothing shows.
- **Leaving:** the browser makes a 32-letter key and saves it with the sign-up (`stockAlerts`, checked in `firestore.rules`), so
  the same browser can leave. The "You're on the list" email carries a link with the key; `keepLeaveLink` takes it out of the
  address. The server (`launchLeave`, `functions/launches.js`) forgets the sign-up only when the key matches, and says nothing
  about whether an address was on a list.
- **Studio and the fixture:** the preview never writes. `window.__studioLaunchView` (`joined`, `early`, `wait`; `launch=` on the
  accessibility fixture page) shows a state that needs a real shopper.
