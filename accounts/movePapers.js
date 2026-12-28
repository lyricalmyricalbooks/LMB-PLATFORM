// What a person wrote or made with Colophon itself, moved with them to a new address (moveAccount.js): their conversations
// with support, which are answered by email, and the apps they registered, whose secret they can replace. Both are kept by
// address, so until this moved too the old mailbox went on getting the answers and holding the keys.
//
// What was said stays as it was said: each message keeps the address it came from. Safe to run again.
const TRIES = 5;

export async function movePapers({ support = null, apps = null, from, to, toAccountId }) {
  for (const { id } of await support?.listByEmail(from) ?? []) {
    for (let tries = 0; ; tries += 1) {
      const ticket = await support.get(id);
      if (!ticket || ticket.email !== from) break;
      // Somebody may be answering it right now: the newest copy is read again rather than written over.
      if (await support.saveRevision(id, { ...ticket, email: to, revision: (ticket.revision ?? 0) + 1 }, ticket.revision ?? 0)) break;
      if (tries >= TRIES) throw new Error("a support conversation kept changing while it was moved; finish the move to try it again");
    }
  }
  for (const app of await apps?.listByMaker(from) ?? []) await apps.put(app.appId, { ...app, makerEmail: to, makerAccountId: toAccountId });
}
