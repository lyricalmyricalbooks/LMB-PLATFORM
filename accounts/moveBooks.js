// The books an author looks after in a shop's stockroom, moved with them to a new address (moveAccount.js). A team place
// says somebody is an author; which books are theirs is written on the books themselves, in two places the stockroom
// keeps in step (apps/stockroom/src/firebase.js _fbSaveBookOwners):
//
//   settings/catalog     { data: JSON of the books by id, each with authorEmail }     what the stockroom shows
//   settings/bookOwners  { <bookId>: email, authorEmails: { "<email, dots as commas>": true } }   what its rules trust
//
// Only the old address is ever replaced, inside a transaction, so a book saved at the same moment is never lost. Safe to
// run again. A shop with no stockroom has nothing to change.
const normal = (email) => String(email ?? "").trim().toLowerCase();

/** The catalogue with the old address's books in the new name, or null when it has none. */
export function catalogMoved(doc, from, to, at) {
  if (typeof doc?.data !== "string" || !doc.data.toLowerCase().includes(from)) return null;
  let books;
  try { books = JSON.parse(doc.data); } catch { return null; }
  let changed = false;
  for (const book of Object.values(books ?? {})) if (book && typeof book === "object" && normal(book.authorEmail) === from) { book.authorEmail = to; changed = true; }
  return changed ? { ...doc, data: JSON.stringify(books), ts: at } : null;
}

/** Who may open each book, with the old address taken off, or null when it wasn't there. */
export function ownersMoved(doc, from, to) {
  if (!doc) return null;
  const { authorEmails: listed = {}, ...owners } = doc;
  const key = (email) => email.replaceAll(".", ",");
  if (!Object.values(owners).some((email) => normal(email) === from) && !listed[key(from)]) return null;
  const next = Object.fromEntries(Object.entries(owners).map(([id, email]) => [id, normal(email) === from ? to : email]));
  const emails = [...new Set(Object.values(next).filter((email) => typeof email === "string").map(normal))];
  return { ...next, ...(emails.length ? { authorEmails: Object.fromEntries(emails.map((email) => [key(email), true])) } : {}) };
}

export async function moveBooks({ stockroomData, shopId, from, to, now }) {
  if (!stockroomData?.change || !(await stockroomData.ready(shopId))) return;
  // The rules' list first: from here on the new address can open its books and the old one can't.
  await stockroomData.change(shopId, "settings/bookOwners", (doc) => ownersMoved(doc, from, to));
  await stockroomData.change(shopId, "settings/catalog", (doc) => catalogMoved(doc, from, to, now().getTime()));
}
