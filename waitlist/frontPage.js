// The email the front door starts with, when a page before it already asked. Session storage keeps it out of the address
// bar and the logs. The public pages stopped asking on 23 December 2026 (every button goes straight to sign-in); the
// front door (join/) still takes one that is waiting. Plain ES module with no imports.

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Where the typed email waits for the front door. */
export const HANDOFF_KEY = "colophon:join-email";

/** Leaves the email for the front door. Storage can be off (private windows): the front door then just asks again. */
export function handOff(storage, email) {
  try {
    storage?.setItem(HANDOFF_KEY, email);
  } catch {
    // Nothing to do: the email box on the front door starts empty.
  }
}

/** The front door's side: the email the front page left, once, then forgotten. */
export function takeHandOff(storage) {
  try {
    const email = storage?.getItem(HANDOFF_KEY) ?? "";
    storage?.removeItem(HANDOFF_KEY);
    return EMAIL.test(email) ? email : "";
  } catch {
    return "";
  }
}
