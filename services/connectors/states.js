// How each of a shop's connections is doing, for its Settings › Apps (op `apps.connections` on the store's shop door).
// One plain answer per app, whoever keeps the record: Chit Chats and Mailchimp have their own (services/chitchats,
// services/mailchimp), the ones connected by pasting one thing share connectors.js. Never a key, a token or a customer's details.
//
//   createConnectionStates({ chitchats, mailchimp, connectors? })  ->  statesFor(shopId)  ->  { [app]: { state, counts, ... } }
//
//   state  "off" (not connected) | "choose" (pick a list first) | "working" | "fix" (the owner has to do something)
//
// Clients passed in: chitchats and mailchimp are those apps' `connections` stores ({ get(shopId) }).
const problemOf = (row) => (row.lastProblem?.words ? { state: "fix", problem: String(row.lastProblem.words).slice(0, 300) } : null);

export function chitChatsState(row) {
  if (!row) return { state: "off", counts: "orders" };
  return { state: "working", counts: "orders", ...(row.clientId ? { account: `Client ${row.clientId}` } : {}), ...problemOf(row) };
}

export function mailchimpState(row) {
  // Signed in to Mailchimp but not yet added from the store ("mailchimp") is a half-made connection: not connected yet.
  if (!row || !["choose", "connected"].includes(row.stage)) return { state: "off", counts: "readers" };
  if (row.stage === "choose") return { state: "choose", counts: "readers" };
  return {
    state: "working", counts: "readers", count: row.added ?? 0, lastAt: row.lastSyncAt ?? null,
    ...(row.listName ? { choice: { id: String(row.listId), name: row.listName } } : {}), ...problemOf(row),
  };
}

export function createConnectionStates({ chitchats, mailchimp, connectors = null }) {
  return {
    async statesFor(shopId) {
      const [cc, mc, others] = await Promise.all([chitchats.get(shopId), mailchimp.get(shopId), connectors ? connectors.statesFor(shopId) : {}]);
      return { ...others, chitchats: chitChatsState(cc), mailchimp: mailchimpState(mc) };
    },
  };
}
