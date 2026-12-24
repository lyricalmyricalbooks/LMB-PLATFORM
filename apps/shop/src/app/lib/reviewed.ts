// The products this browser already sent a review for, so an account never asks about them again. A review sent without an
// email leaves nothing on the server that says whose it was.
const KEY = "fm_reviewed";
export function reviewedHere(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
  } catch { return []; }
}
export function noteReviewed(id: string): void {
  try { localStorage.setItem(KEY, JSON.stringify([...new Set([...reviewedHere(), id])].slice(-200))); } catch { /* storage blocked */ }
}
