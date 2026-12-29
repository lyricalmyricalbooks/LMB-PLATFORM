# Messages works like email (29 December 2026)

Julian picked "Only Messages" from before and after pictures of two easier screens. The other one, a first page of plain
choices for Marketing, was **not** picked: don't build it or offer it again.

- **List on the left, conversation on the right**, in one card (`.mb` in `messages.css`). At 900px and under it shows one or the
  other, with "← All messages" to go back.
- **One message is always open:** the one pressed, else the one that has waited longest, else the newest. One opened by the page
  itself stays New until it is pressed or answered. Writing in it pins it, so it can't change under a half-written reply.
- This replaces the "Answer first" tile. The other two tiles moved under the mailbox.
- `inFolder` keeps the open message in Unread once reading it has made it read. Archiving closes it.
- Nothing was removed: booking, payment link, saved replies, form answers, their orders, archive, pick several, mark unread,
  own email app and delete are all still there.
