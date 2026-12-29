// The shop's own name and initials on the frame around every screen (menu, header, account button). index.html ships
// "Your Press" there, which stays only until the shop has a name.
import { shopDisplayName } from './shop-contact.js';

/** "Fern & Kiln" gives "FK", "Moth" gives "M". */
export function shopInitials(name) {
  const words = String(name || '').split(/\s+/).map(w => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return picked.map(w => [...w][0]).join('').toUpperCase();
}

export function paintShopName(root = document) {
  const name = shopDisplayName();
  if (!name) return;
  const initials = shopInitials(name);
  root.querySelectorAll('.pub-wordmark, .header-wordmark, .pub-side-who > b, .more-sheet-who > b').forEach(el => { el.textContent = name; el.title = name; });
  if (!initials) return;
  root.querySelectorAll('.pub-brand > .header-mark, .riso-mark-letter, .riso-mark-ghost').forEach(el => { el.textContent = [...initials][0]; });
  // The account button also holds the sync dot, so only its words change.
  root.querySelectorAll('.pub-side-avatar, .acct-avatar, .more-sheet-avatar').forEach(el => { if (el.firstChild) el.firstChild.nodeValue = initials; });
}
