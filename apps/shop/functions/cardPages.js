// Reading a hosted card page before letting go of what it pays for (bookings, tickets, rentals, gifts, memberships).
// A read that fails (the card provider or the platform's payment service is down, the key was changed) says nothing
// about whether the customer paid. The sweeps used to take it for "not paid" and freed the place or dropped the record,
// so someone who had paid lost what they bought. They now read through `watchReads` and wait for the next run while a
// page couldn't be read, giving up only after GIVE_UP_MS.
const GIVE_UP_MS = 24 * 60 * 60 * 1000;

/** The provider answered that it has no such page: a real answer, not a failed read. */
const noSuchPage = (err) => err?.statusCode === 404 || err?.code === "resource_missing";

/**
 * The same checkout, remembering failed reads. `unread()` says whether any read has failed since the last call to
 * `fresh()`. A shop with no card payments has no checkout, which is passed through as null.
 */
function watchReads(checkout) {
  let failed = false;
  return {
    checkout: checkout && {
      ...checkout,
      read: async (id) => {
        try {
          return await checkout.read(id);
        } catch (err) {
          if (!noSuchPage(err)) failed = true;
          throw err;
        }
      },
    },
    fresh: () => { failed = false; },
    unread: () => failed,
  };
}

/** Whether a record made at `since` (ISO) is still worth waiting for when its card page can't be read. */
const worthWaiting = (since, nowMs) => Date.parse(since || "") + GIVE_UP_MS > nowMs;

module.exports = { noSuchPage, watchReads, worthWaiting, GIVE_UP_MS };
