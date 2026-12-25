# Ways to sell: writing to people, and event and member stories (24 December 2026)

- **One sender on the server, `functions/ownerMessage.js`.** Ops `writeGuests` (events), `writePeople` (bookings and classes),
  `writeRenter` and `writeMember` find the people themselves from the records; the browser sends ids and words, never an address.
  One email per address. The note on the record (`ownerNotes`, last 10) is claimed in a transaction before the email goes and
  taken back if it fails, so a second press only reaches the people who were missed. The client keeps one `messageId` for as
  long as `WritePeople.tsx` is open and calls again until `left` is 0 (`writePeople.ts` `sendAll`).
- **It has a control room switch, `writeall`** ("Write to everyone coming"). `readMessage` refuses on the server; `useWriteOn()`
  takes the buttons away. New places to write from must use both.
- **Stories**: `EventStory.tsx` (numbers from `eventStory.ts`) and `MemberStory.tsx` (`membersView.ts` `memberPayments`) use the shared pieces
  in `riso/story.tsx`. An event's money comes from its paid orders, less refunds, never from the ticket price times seats.
- The fixture's `fail` in a subject line makes one person miss the email, to see the retry.
