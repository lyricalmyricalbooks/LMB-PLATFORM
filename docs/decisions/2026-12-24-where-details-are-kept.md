# Where details are kept, said plainly (24 December 2026)

Writing the Quebec privacy assessment showed the terms and the trust page said more than is true: "stored in Canada",
sign-in included. In fact Firebase sign-in is kept in the United States, and so is the stockroom's older store
(Realtime Database, `us-central1`), which a newly made shop still uses until its records move to Firestore in Montréal.

- The terms and the trust page, in both languages, now say "mostly in Canada" and name the two exceptions.
- The breach register keeps entries five years (Quebec), not two (Canada). The run book has the steps.
- Not done: starting new shops on the Montréal store (`settings/modeFlags` `fs_mode_global`, set by the shop maker, with
  each new item written there first: `stockroomWrite.ts` still sends an item without its own flag to the older store).
  When that ships, take the stockroom words back out of the terms (new version) and the trust page, and update the
  assessment. A new kind of detail, a new company or a new place also means updating the assessment.
