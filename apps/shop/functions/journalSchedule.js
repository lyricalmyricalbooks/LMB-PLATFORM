// Scheduled journal post publisher: flips `status: "scheduled"` posts whose `publishedAt` has arrived to `"published"`.
const { isPostLive } = require("./shared/journalPosts");

async function runJournalSchedule(db, nowMs = Date.now()) {
  const snap = await db.collection("posts").where("status", "==", "scheduled").limit(50).get();
  if (snap.empty) return { published: 0 };
  let published = 0;
  const nowIso = new Date(nowMs).toISOString();
  for (const docSnap of snap.docs) {
    const data = docSnap.data() || {};
    if (!isPostLive(data, nowMs)) continue;
    await docSnap.ref.update({ status: "published", updatedAt: nowIso });
    published += 1;
  }
  return { published };
}

module.exports = { runJournalSchedule };
