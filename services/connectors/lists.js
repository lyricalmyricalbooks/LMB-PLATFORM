// Newsletter readers in step with a shop's own email app (Klaviyo, MailerLite, Mailchimp), both ways. One run for one shop:
//
//   1. people who confirmed the shop's newsletter and never left it join the list, once each
//   2. someone who leaves in the shop leaves there too
//   3. someone who leaves there leaves in the shop too, and only when it's an address this shop sent
//
// Per address only fingerprints are kept (the shop's opt-out id and the company's own id), never the address.
//
//   syncReaders({ row, client, call, items, now, sleep })  ->  { cursors, added, more }
//     client  klaviyo.js / mailerlite.js      call  the app connection with this shop's key
//     items   { get(key), put(key, row) } of this connection
import { optOutId } from "../apps/connection.js";
import { ConnectorError } from "./errors.js";

/** The app was removed from the shop: its key no longer opens anything. */
export class Removed extends Error {}
export const V1 = ["", "api", "apps", "v1"].join("/");
const OUT_CALLS = 100;

export async function shopRead(call, path) {
  const answer = await call("GET", `${V1}/${path}`);
  if (answer.status === 401) throw new Removed();
  if (answer.status !== 200) throw new ConnectorError("later", "Your shop didn't answer. We'll try again shortly.");
  return answer.body;
}

export async function syncReaders({ row, client, call, items, now, sleep }) {
  const started = now().getTime();
  const at = () => now().toISOString();
  const cursors = { ...row.cursors };
  const result = { cursors, added: 0, more: false, problem: null };
  const overlap = new Date(started - 60_000).toISOString();

  /** One address the company won't take never holds up the others. */
  const one = async (job) => {
    try { return await job(); } catch (error) {
      if (error instanceof ConnectorError && error.kind === "refused") return null;
      throw error;
    }
  };

  /** Tells the shop someone left there. False when it has to wait for the next run. */
  let calls = 0;
  async function tellShop(email, key, known) {
    // The shop takes 120 calls a minute from an app; the rest are read again next time.
    if (calls >= OUT_CALLS) return false;
    calls += 1;
    const answer = await call("POST", `${V1}/subscribers/unsubscribe`, { email }, `${row.name}-out-${key}`);
    if (answer.status === 401) throw new Removed();
    if (answer.status !== 200 && answer.status !== 202) return false;
    await items.put(key, { ...known, status: "reader", out: "app", at: at() });
    return true;
  }

  async function join() {
    const since = cursors.readers ?? "";
    let budget = client.perRun;
    for (let after = ""; ;) {
      const page = await shopRead(call, `subscribers?${new URLSearchParams({ limit: "250", ...(since ? { since } : {}), ...(after ? { after } : {}) })}`);
      for (const reader of page.subscribers ?? []) {
        const key = optOutId(reader.email);
        const known = await items.get(key);
        // They left there after the shop connected, before we ever reached them here. A later yes in the shop wins.
        const away = known?.out === "away";
        if (away && !(Date.parse(reader.subscribedAt ?? "") > Date.parse(known.at))) {
          if (!(await tellShop(reader.email, key, known))) { result.more = true; return; }
        } else if (!known || away) {
          // Only new people count, so a big import that all joined at the same moment still gets through.
          if (budget <= 0) { result.more = true; return; }
          budget -= 1;
          const past = !(Date.parse(reader.subscribedAt ?? "") >= Date.parse(row.connectedAt));
          const made = await one(() => client.add(row.choice.id, reader, { past }));
          await items.put(key, { status: "reader", remote: made?.id ?? null, ...(!made ? { out: "refused" } : made.left ? { out: "before" } : {}), at: at() });
          if (made && !made.left) result.added += 1;
          if (client.pauseMs) await sleep(client.pauseMs);
        }
        if (reader.subscribedAt) cursors.readers = reader.subscribedAt;
      }
      if (!page.next) return;
      after = page.next;
    }
  }

  async function leftShop() {
    const since = cursors.shopOut ?? row.connectedAt;
    for (let after = ""; ;) {
      const page = await shopRead(call, `unsubscribes?${new URLSearchParams({ limit: "250", since, ...(after ? { after } : {}) })}`);
      for (const gone of page.unsubscribes ?? []) {
        const known = await items.get(gone.id);
        if (known?.remote && !known.out) {
          await one(() => client.leave(row.choice.id, known.remote));
          await items.put(gone.id, { ...known, out: "shop", at: at() });
        }
        if (gone.at) cursors.shopOut = gone.at;
      }
      if (!page.next) return;
      after = page.next;
    }
  }

  async function leftThere() {
    const since = cursors.appOut ?? row.connectedAt;
    let missed = false;
    for (const email of await client.goneSince(row.choice.id, since)) {
      const key = optOutId(email);
      const known = await items.get(key);
      if (known?.out) continue;
      // Not someone this shop sent yet. Remembered by fingerprint, in case they're on the shop's list and still to be read.
      if (!known) { await items.put(key, { status: "away", remote: null, out: "away", at: at() }); continue; }
      if (!(await tellShop(email, key, known))) { missed = true; if (calls >= OUT_CALLS) break; }
    }
    // A minute's overlap, so a change landing while we read is seen twice, never missed.
    cursors.appOut = missed ? since : overlap;
  }

  // People leaving come first, so a long list of new readers, or a company asking us to slow down, never holds them up.
  for (const part of [leftShop, leftThere, join]) {
    try { await part(); } catch (error) {
      if (!(error instanceof ConnectorError)) throw error;
      result.problem = error;
      if (error.kind === "stop") break;
    }
  }
  return result;
}
