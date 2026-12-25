// Marketing › Newsletter › one that has gone › "Send it to them again": the people it went to who never opened it.
//
// A newsletter to them is saved with to: "unopened" and group: { id: the one they missed, name: its subject, of: who that
// one went to }. Its people are walked the same way as the first time (`of`), and only the ones with a
// newsletterIssues/{id}/sent/{hash} and no `openedAt` there are kept, so someone who joined since is never written to
// as if they had missed it, and opening the first one while the second is still going takes a person off.
const CHUNK = 300;

/** Who the first one went to, for a second one to the people who missed it (a third one looks back to the same start). Pure. */
function sentToOf(issue) {
  if (issue.to === "unopened") return issue.group?.of || { to: "list", group: null };
  // A group is part of the mailing list, so the list is walked and the sent records do the rest.
  if (issue.to === "group") return { to: "list", group: null };
  return { to: issue.to || "list", group: issue.to === "launch" && issue.group ? { id: issue.group.id, name: issue.group.name } : null };
}

/** `{ id, name, of }` for a newsletter that has gone and was counted, or null. */
async function missedGroup(db, id) {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(String(id || ""))) return null;
  const snap = await db.collection("newsletterIssues").doc(String(id)).get();
  const issue = snap.exists ? snap.data() : null;
  if (!issue || !issue.tracked || !(Number(issue.sent) > 0) || !["sent", "cancelled"].includes(issue.status)) return null;
  return { id: String(id), name: String(issue.subject || "").slice(0, 150), of: sentToOf(issue) };
}

/** Which of these addresses got that newsletter and haven't opened it. */
async function missedBy({ db, optOutId }, issueId, emails) {
  const sent = db.collection("newsletterIssues").doc(issueId).collection("sent");
  const all = [...new Set(emails)].filter(Boolean);
  const out = new Set();
  for (let i = 0; i < all.length; i += CHUNK) {
    const part = all.slice(i, i + CHUNK);
    const snaps = await db.getAll(...part.map((email) => sent.doc(optOutId(email))));
    snaps.forEach((snap, n) => { if (snap.exists && !snap.data().openedAt) out.add(part[n]); });
  }
  return out;
}

module.exports = { sentToOf, missedGroup, missedBy };
