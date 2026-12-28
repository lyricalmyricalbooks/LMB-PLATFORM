// A team member's place at the front desk of a shop that takes bookings, moved with them to a new address (moveAccount.js).
// The shop's server knows who is who there by email (apps/shop/functions/bookings.js): whose bookings a sign-in may open,
// where each day's list of clients is sent, and who is on the clock. So until this moved too, somebody who lost an address
// saw no bookings, and their clients' names went on being sent to the address they had lost.
//
//   bookingSettings/main   staff: [{ id, email, … }]   the id stays, so every booking stays theirs
//   timeClock, rota, timeOff                           each row's email
//
// Safe to run again. A shop that takes no bookings has nothing to change.
const normal = (email) => String(email ?? "").trim().toLowerCase();
export const DESK_ROWS = Object.freeze(["timeClock", "rota", "timeOff"]);

/** The shop's people with the old address taken off, or null when nobody there has it. Two people never share one address. */
export function staffMoved(staff, from, to) {
  if (!Array.isArray(staff) || !staff.some((person) => normal(person?.email) === from)) return null;
  let taken = staff.some((person) => normal(person?.email) === to);
  return staff.map((person) => {
    if (normal(person?.email) !== from) return person;
    const email = taken ? "" : to;
    taken = true;
    return { ...person, email };
  });
}

export async function moveDesk({ shopData, shopId, from, to }) {
  if (!shopData.changeField) return;
  await shopData.changeField(shopId, "bookingSettings/main", "staff", (staff) => staffMoved(staff, from, to));
  for (const kind of DESK_ROWS) {
    for (const { id } of await shopData.find(shopId, kind, { where: [["email", "==", from]] })) await shopData.set(shopId, `${kind}/${id}`, { email: to }, { fields: ["email"] });
  }
}
