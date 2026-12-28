// How each of a shop's connections is doing, for its Settings › Apps (op `apps.connections` on the store's shop door).
// One plain answer per app, whoever keeps the record: Chit Chats has its own (services/chitchats), the others share
// connectors.js. Never a key, a token or a customer's details.
//
//   createConnectionStates({ chitchats, connectors? })  ->  statesFor(shopId)  ->  { [app]: { state, counts, ... } }
//
//   state  "off" (not connected) | "choose" (pick a list first) | "working" | "fix" (the owner has to do something)
//
// Clients passed in: chitchats is that app's `connections` store ({ get(shopId) }).
const problemOf = (row) => (row.lastProblem?.words ? { state: "fix", problem: String(row.lastProblem.words).slice(0, 300) } : null);

export function chitChatsState(row) {
  if (!row) return { state: "off", counts: "orders" };
  return { state: "working", counts: "orders", ...(row.clientId ? { account: `Client ${row.clientId}` } : {}), ...problemOf(row) };
}

export function createConnectionStates({ chitchats, connectors = null }) {
  return {
    async statesFor(shopId) {
      const [cc, others] = await Promise.all([chitchats.get(shopId), connectors ? connectors.statesFor(shopId) : {}]);
      return { ...others, chitchats: chitChatsState(cc) };
    },
  };
}
