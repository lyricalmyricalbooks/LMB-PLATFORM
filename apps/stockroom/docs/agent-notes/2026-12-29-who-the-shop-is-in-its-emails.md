# Who the shop is in its emails, and people lists from two devices (29 December 2026)

- **`src/lib/shop-contact.js`** is the only place that answers "where do replies go" (`shopContactEmail()`: the invoice
  settings' email, then the address signed in with) and "what is this shop called" (`shopDisplayName(fallback)`). A
  placeholder such as `owner@example.com` or "Your Press" counts as nothing. Never type a made-up one into something sent
  or printed: ask the owner, or leave it out.
- **Canada Post refunds** carry that address. `refundCanadaPostShipment` refuses a real refund without one.
- **`customerSuppress`, `mailingList`, `campaigns`, `openCalls`** are merged with the cloud's copy on every save
  (`DEEP_MERGED_SETTING_KEYS`, `mergeDeep` in `merge-state.js`). A device that couldn't read the list at startup only adds
  to it. Each load also keeps a copy on the device.
- **Campaigns** (`customers.js`): the running campaign is `_campaignRun`, taken when Send is pressed. It is filed as sent
  from the first email that really goes, and stays a draft when none does. "Simulate send" belongs to campaigns only.
- **Open Call bulk emails**: a retry sends only to those that failed, each send is saved at once, and people who
  unsubscribed or bounced are left out. Untouched old default emails are swapped for `ocDefaultTemplates`.
- **`--on-gold`** is the colour for words on a `--gold` fill. `--gold` is black in the Colophon look, so `--ink` on it is
  black on black (the bulk email's Send button, counts and picked tabs were unreadable). Always pair the two.
- **`src/lib/shell-name.js`** puts the shop's name and initials on the menu, header and account button.
