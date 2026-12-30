# Getting email going from the control room, and no email lost (30 December 2026)

Julian, 29 December: "Continue improving the control room, adding more features, more pages, I need to fully be able to
run a platform from it". Email was the biggest thing that still sent him elsewhere: the steps were on a Google page, in a
deploy log and in a setting on GitHub, and nothing said whether any of them had worked.

- **Checked, not claimed.** "Email goes out" used to turn green on the word `on` in a setting. Now the page asks Google for
  the token every send begins with, and reads the domain's four public lines. Neither sends anything.
- **The switch is here.** It asks Google again as it is pressed and stays off unless the answer is yes. The missing address
  lines only warn: emails still go without them, some to spam.
- **The number to paste comes from Google itself**, so nobody reads a deploy log. It is a name, not a secret.
- **An email that can't go out is kept.** Before, a bill's receipt or "your shop is starting" that failed was gone, though
  the Emails page said it was tried again. It waits under its own key, and whoever sends
  it takes it for ten minutes first, so two servers or a press during the round never send the same one.
- **After three days a person decides.** An old email out of nowhere puzzles people, and switching email on after weeks must
  not send weeks of them at once. News of a problem or a trial's last days goes stale sooner.
- **Never kept:** codes, sign-in links and invites (they carry a way in and end in minutes), notes to Julian, tips, and
  letters, which keep their own line.
- **Twenty a run, every five minutes,** and a run stops at Google's first "slow down", so codes and orders have room.
- **One that may have arrived asks a person.** If the line to Google drops halfway, or the server stops mid-send, nobody
  knows whether it went. It never goes again by itself.
- **Overtaken news leaves the line:** paying takes off "your payment failed", staying takes off "your shop will close",
  calling planned work off takes off its notice. A deleted account's emails go with it; a moved one's follow it.
- **Gmail itself is checked** by asking for the mailbox's profile, which the send-only permission can't read: "you may
  not" means Gmail is on in the Google Cloud project, and anything else is said on the page.
- **Live charging still needs `GMAIL_SENDING` in the server's settings.** The server checks it as it starts, before it can
  read the switch, and that check stays as strict as it was. The Launch page says so on its live step. Once running, the
  switch in the room is what counts, so emails can be stopped from there with the setting on.
