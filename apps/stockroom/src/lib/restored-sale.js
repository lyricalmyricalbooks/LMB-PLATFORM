// What a sale read back from the Google Sheet has to remember besides its figures.
//
// The Sheet has no column for "this was a gift" or "the artist still holds this money". Restoring from it used to drop
// both, so gifts lost their pile and an artist's unpaid sale counted as money the shop had. The device's own copy of
// the row knows; without one, the channel and the note written on the Sheet do.

const PENDING_NOTE = /\s*\[PENDING ARTIST TRANSFER[^\]]*\]/g;
const KEPT = ['gratuity', 'gratSource', 'artistPending', 'directToArtist', 'enteredBy'];

/**
 * @param {{ chan?: string, notes?: string }} row  the sale as the Sheet has it
 * @param {Record<string, any> | null | undefined} was  this device's row with the same Sheet id, if any
 * @returns {{ notes: string, flags: Record<string, any> }} the note without the Sheet's own marker, and the flags to put back
 */
export function restoredSaleFlags({ chan = '', notes = '' }, was) {
  const clean = notes.replace(PENDING_NOTE, '');
  if (was) {
    const flags = {};
    for (const key of KEPT) if (was[key] !== undefined) flags[key] = was[key];
    return { notes: clean, flags };
  }
  if (chan === 'Gratuity') {
    return { notes: clean, flags: { gratuity: true, gratSource: /\bauthor pile\s*$/.test(notes) ? 'author' : 'publisher' } };
  }
  return { notes: clean, flags: clean === notes ? {} : { artistPending: true, directToArtist: true } };
}
