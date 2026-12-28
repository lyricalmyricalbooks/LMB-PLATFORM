// The apps a shop connects by pasting one thing into Settings › Apps (docs/app-store.md 26.5): Klaviyo, MailerLite,
// Mailchimp, Discord, Slack, Make, Zapier, Another app and Stallion Express. One way to connect, check, test and disconnect them all; what each one
// does lives in its own file. They run on the same app store plumbing as any outside app: connecting installs Colophon's
// own app on the shop (installs.installOwn), signed alerts bring the orders, and the shop is read and changed only
// through the app connection with that install's key.
//
//   createConnectors({ ownApps, installs, links, items, signIns?, appCall, fetch, lookup, sleep, now })
//     statesFor(shopId)                       every app's state for the Apps page (states.js shape)
//     connect(shopId, name, values, by)       checks the details with the company first, then saves them sealed
//     signIn(row, name, returnUrl) · finish(shopId, name, ticket, by)    the same with the company's own sign-in (signIn.js)
//     choose(shopId, name, id) · test(shopId, name) · disconnect(shopId, name, by) · phrase(shopId, name)
//     alert(name, request)                    POST /api/connect/<name>/alerts, signed like every app alert
//     sweep()                                 the `connectors` job, every 10 minutes: readers, tries again, tracking
//     forgetShop(shopId) · list()             deletion, and the control room
//
// Never kept: an order's or a customer's details. What waits to be sent again holds the order's id, and the order is read
// again from the shop. A link's own details (a private code, an address) are sealed (services/payments/tokenSeal.js).
//
// Clients passed in (clients/stores.js firestoreConnectors):
//   links  get(id); put(id, row); update(id, (row) => row | null) in one transaction; remove(id); listByShop(shopId); list()
//   items  get(id); put(id, row); update(id, fn) like links, with null for a missing row; remove(id);
//          listByStatus(link, status); removeLink(link)
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { SignupError } from "../../signup/signup.js";
import { alertSignature } from "../apps/alerts.js";
import { optOutId } from "../apps/connection.js";
import { seal, unseal } from "../payments/tokenSeal.js";
import { addressProblem, createAnyApp, createDiscord, createMake, createSlack, createZapier, discordProblem, makeProblem, slackProblem, zapierProblem } from "./addresses.js";
import { ConnectorError } from "./errors.js";
import { createKlaviyo, klaviyoKey } from "./klaviyo.js";
import { Removed, V1, shopRead, syncReaders } from "./lists.js";
import { createMailchimp, mailchimpKey } from "./mailchimp.js";
import { createMailerLite, mailerLiteKey } from "./mailerlite.js";
import { createStallion, stallionKey } from "./stallion.js";

export const CONNECTORS = Object.freeze({
  klaviyo: { title: "Klaviyo", kind: "readers", field: "key", wrong: klaviyoKey, make: createKlaviyo },
  mailerlite: { title: "MailerLite", kind: "readers", field: "key", wrong: mailerLiteKey, make: createMailerLite },
  mailchimp: { title: "Mailchimp", kind: "readers", field: "key", wrong: mailchimpKey, make: createMailchimp },
  discord: { title: "Discord", kind: "send", field: "address", wrong: discordProblem, make: createDiscord },
  make: { title: "Make", kind: "send", field: "address", wrong: makeProblem, make: createMake },
  slack: { title: "Slack", kind: "send", field: "address", wrong: slackProblem, make: createSlack },
  // Colophon's own app inside Zapier is "zapier" on the store (ownApps.js), so this one installs under its own name.
  zapier: { title: "Zapier", kind: "send", field: "address", wrong: zapierProblem, make: createZapier, own: "zaps" },
  anyapp: { title: "Another app", kind: "send", field: "address", wrong: addressProblem, make: createAnyApp },
  stallion: { title: "Stallion Express", kind: "parcels", field: "key", wrong: stallionKey, make: createStallion },
});
/** Minutes to wait before each new try; about a day in all. */
export const RETRY_MINUTES = Object.freeze([5, 30, 120, 360, 1080]);
/** Tries with no answer before the owner is told. One slow minute isn't worth a red mark. */
const MISSES = { readers: 6, send: 3, parcels: 3 };
const CLAIM_MS = 10 * 60_000;
const DAY = 86_400_000;
/** A made list's name, when the account has none. */
export const LIST_NAME = "Shop readers";
const SHOP = /^[a-z0-9][a-z0-9-]{1,62}$/;
const sha256 = (value) => createHash("sha256").update(String(value), "utf8").digest("hex");
/** Which of Colophon's own apps (ownApps.js) a connection installs. */
export const ownOf = (name) => CONNECTORS[name].own ?? name;
export const linkId = (name, shopId) => `${name}~${shopId}`;

export function connectorState(name, row, nowMs) {
  const counts = CONNECTORS[name].kind === "readers" ? "readers" : "orders";
  if (!row) return { state: "off", counts };
  const missed = row.missed && nowMs - Date.parse(row.missed.at) < 7 * DAY ? row.missed : null;
  return {
    state: row.lastProblem ? "fix" : row.stage === "choose" ? "choose" : "working", counts, count: row.count ?? 0, lastAt: row.lastAt ?? null,
    ...(row.account ? { account: row.account } : {}), ...(row.choice ? { choice: row.choice } : {}), ...(row.choices ? { choices: row.choices } : {}),
    ...(row.lastProblem ? { problem: row.lastProblem.words } : {}),
    ...(missed ? { note: `Order ${missed.orderNumber} didn't go. ${missed.words}` } : {}),
  };
}

export function createConnectors({
  ownApps, installs, links, items, signIns = null, appCall, fetch = globalThis.fetch, lookup, now = () => new Date(), sleep = (ms) => new Promise((done) => setTimeout(done, ms)),
}) {
  const at = () => now().toISOString();
  const later = (ms) => new Date(now().getTime() + ms).toISOString();
  const phraseOf = (name, shopId) => `sign_${createHmac("sha256", ownApps.sealKeyOf(ownOf(name))).update(`signing phrase ${shopId}`).digest("hex")}`;
  const open = (row) => unseal(ownApps.sealKeyOf(ownOf(row.name)), linkId(row.name, row.shopId), row.sealed);
  const clientOf = (name, shopId, details) => CONNECTORS[name].make({ details, fetch, now, signIns, shop: shopId, ...(lookup ? { lookup } : {}), ...(name === "anyapp" ? { phrase: phraseOf(name, shopId) } : {}) });
  /** The app connection with this shop's key, like any app. */
  const callOf = (appKey) => (method, path, body, idempotencyKey) => appCall({ method, path, body, headers: { authorization: `Bearer ${appKey}`, "content-type": "application/json", ...(idempotencyKey ? { "idempotency-key": idempotencyKey } : {}) } });
  const itemsOf = (row) => {
    const link = linkId(row.name, row.shopId);
    const id = (key) => `${link}~${key}`;
    return {
      get: (key) => items.get(id(key)),
      put: (key, value) => items.put(id(key), { ...value, link, key }),
      update: (key, change) => items.update(id(key), (before) => { const next = change(before); return next ? { ...next, link, key } : null; }),
      remove: (key) => items.remove(id(key)),
      listByStatus: (status) => items.listByStatus(link, status),
    };
  };

  function known(name) {
    if (!Object.hasOwn(CONNECTORS, name)) throw new SignupError(400, "Pick an app from the store.");
    if (!ownApps.ready) throw new SignupError(503, "This app can't be connected yet. Try again soon.");
    return CONNECTORS[name];
  }
  async function linked(shopId, name) {
    known(name);
    const row = await links.get(linkId(name, shopId));
    if (!row) throw new SignupError(404, `Connect ${CONNECTORS[name].title} first.`);
    return row;
  }
  /** The company's no, said to the owner who is waiting for the answer. */
  async function asked(job) {
    try { return await job(); } catch (error) {
      if (error instanceof ConnectorError) throw new SignupError(error.kind === "later" ? 503 : 400, error.message.replace(" We'll try again shortly.", " Try again in a minute."));
      throw error;
    }
  }
  async function forget(name, shopId) {
    // Tell the company first. It's a courtesy: no answer, or a row that can't be read, never keeps a connection alive.
    try {
      const row = await links.get(linkId(name, shopId));
      if (row) await clientOf(name, shopId, open(row).details).goodbye?.();
    } catch { /* forgotten here all the same */ }
    await links.remove(linkId(name, shopId));
    await items.removeLink(linkId(name, shopId));
  }
  const worked = (row, { count = 0, ...more } = {}) => links.update(linkId(row.name, row.shopId), (now_) => ({ ...now_, ...more, count: (now_.count ?? 0) + count, ...(count ? { lastAt: at() } : {}), lastProblem: null, misses: 0 }));
  const failed = (row, error) => links.update(linkId(row.name, row.shopId), (now_) => {
    // The owner connected again with new details while this was on its way: the old details' answer says nothing now.
    if (now_.sealed !== row.sealed) return null;
    const misses = (now_.misses ?? 0) + 1;
    const tell = error.kind === "stop" || misses >= MISSES[CONNECTORS[row.name].kind];
    return { ...now_, misses, ...(tell ? { lastProblem: { at: now_.lastProblem?.at ?? at(), words: error.message } } : {}) };
  });
  const missed = (row, item, words) => links.update(linkId(row.name, row.shopId), (now_) => ({ ...now_, missed: { at: at(), orderNumber: item.orderNumber, words } }));

  // ── Orders ──

  /** Sends one claimed order; whatever happens is written on its item, so nothing is lost or sent twice by us. */
  async function deliver(row, item, order) {
    const mine = itemsOf(row);
    const { kind } = CONNECTORS[row.name];
    const { details } = open(row);
    const client = clientOf(row.name, row.shopId, details);
    try {
      if (kind === "parcels") {
        const made = await client.send(order, `${row.shopId}-${order.id}`.slice(0, 200));
        if (!made) {
          await mine.put(item.key, { ...item, status: "skipped", nextAt: null });
          if (order.shipTo) await missed(row, item, "It has no full shipping address.");
          return "skipped";
        }
        await mine.put(item.key, { ...item, status: "open", nextAt: null, number: made.number, postcode: made.postcode, sentAt: at() });
      } else {
        await client.order(item.topic, order, item.key);
        await mine.put(item.key, { ...item, status: "sent", nextAt: null, sentAt: at() });
      }
      await worked(row, { count: 1 });
      return "sent";
    } catch (error) {
      if (!(error instanceof ConnectorError)) throw error;
      const tries = item.tries + 1;
      const last = error.kind === "refused" || tries > RETRY_MINUTES.length;
      await mine.put(item.key, { ...item, tries, status: last ? "failed" : "waiting", nextAt: last ? null : later(RETRY_MINUTES[tries - 1] * 60_000) });
      if (error.kind !== "refused") await failed(row, error);
      if (last) await missed(row, item, error.message.replace(" We'll try again shortly.", ""));
      return last ? "failed" : "waiting";
    }
  }

  /** Orders from before the connection are history: they were packed, sent or booked some other way. */
  const isOld = (row, topic, order) => {
    const when = topic === "orders/paid" ? order.paidAt ?? order.createdAt : topic === "orders/shipped" ? order.shippedAt : order.refundedAt;
    return Date.parse(when ?? "") < Date.parse(row.connectedAt);
  };
  const toPack = (order) => (order.fulfillmentStatus ?? "unfulfilled") === "unfulfilled" && !/pickup|local|digital/i.test(order.fulfillmentMethod ?? "")
    && !((order.items ?? []).length && order.items.every((i) => Number.isFinite(i.quantityToSend) && i.quantityToSend <= 0));

  /** What a newsletter reader bought, for Klaviyo and Mailchimp. A buyer who joins later that day is caught by the next runs. */
  async function bought(row, alert, order) {
    const email = String(order.customer?.email ?? "").trim().toLowerCase();
    if (!email) return { ignored: "no email" };
    const reader = optOutId(email);
    const mine = itemsOf(row);
    const key = `order-${alert.id}`;
    const person = await mine.get(reader);
    if (person?.out) return { ignored: "not on the newsletter" };
    if (person?.remote) {
      try {
        await clientOf(row.name, row.shopId, open(row).details).bought(person.remote, order, row.choice.id);
        return { sent: true };
      } catch (error) {
        if (!(error instanceof ConnectorError)) throw error;
        if (error.kind === "refused") return { problem: error.message };
        await failed(row, error);
      }
    }
    await mine.put(key, { status: "held", reader, orderId: order.id, until: later(DAY) });
    return { held: true };
  }

  async function heldOrders(row, call) {
    const mine = itemsOf(row);
    for (const item of await mine.listByStatus("held")) {
      const person = await mine.get(item.reader);
      if (person?.out || item.until <= at()) { await mine.remove(item.key); continue; }
      if (!person?.remote) continue;
      const answer = await call("GET", `${V1}/orders/${encodeURIComponent(item.orderId)}`);
      if (answer.status === 401) throw new Removed();
      if (answer.status === 404) { await mine.remove(item.key); continue; }
      if (answer.status !== 200) continue;
      try { await clientOf(row.name, row.shopId, open(row).details).bought(person.remote, answer.body.order, row.choice.id); } catch (error) {
        if (!(error instanceof ConnectorError)) throw error;
        if (error.kind !== "refused") throw error;
      }
      await mine.remove(item.key);
    }
  }

  // ── The job ──

  async function sweepReaders(row, client, call, summary) {
    if (row.stage !== "connected") return;
    let current = row;
    if (!(now().getTime() - Date.parse(row.choicesAt ?? "") < 3_600_000)) {
      const choices = (await client.lists()).slice(0, 500);
      const still = choices.find((c) => c.id === row.choice.id);
      current = await links.update(linkId(row.name, row.shopId), (now_) => (now_.choice?.id !== row.choice.id ? null
        : { ...now_, choices, choicesAt: at(), ...(still ? { choice: still } : { stage: "choose", choice: null }) }));
      if (!current || !still) return;
    }
    const done = await syncReaders({ row: current, client, call, items: itemsOf(row), now, sleep });
    summary.readers += done.added;
    const saved = await links.update(linkId(row.name, row.shopId), (now_) => (now_.choice?.id === current.choice.id && now_.sealed === row.sealed
      ? { ...now_, cursors: done.cursors, count: (now_.count ?? 0) + done.added, ...(done.added ? { lastAt: at() } : {}) } : null));
    // Disconnected, or moved to another list, while this ran: what it wrote meanwhile goes too.
    if (!saved) {
      const after = await links.get(linkId(row.name, row.shopId));
      if (!after || after.choice?.id !== current.choice.id) await items.removeLink(linkId(row.name, row.shopId));
      return;
    }
    // Busy half-way through a long list is progress, not a fault.
    if (done.problem && !(done.problem.kind === "later" && done.added)) throw done.problem;
    if (client.bought) await heldOrders(row, call);
    if (row.lastProblem || row.misses) await worked(row);
  }

  async function sweepOrders(row, call, summary) {
    const mine = itemsOf(row);
    for (const item of await mine.listByStatus("waiting")) {
      if (item.nextAt > at()) continue;
      const claimed = await mine.update(item.key, (before) => (before?.status === "waiting" && before.nextAt <= at() ? { ...before, nextAt: later(CLAIM_MS) } : null));
      if (!claimed) continue;
      const answer = await call("GET", `${V1}/orders/${encodeURIComponent(item.orderId)}`);
      if (answer.status === 401) throw new Removed();
      if (answer.status === 404) { await mine.remove(item.key); continue; }
      if (answer.status !== 200) continue;
      if (CONNECTORS[row.name].kind === "parcels" && !toPack(answer.body.order)) { await mine.put(item.key, { ...claimed, status: "skipped", nextAt: null }); continue; }
      if (await deliver(row, claimed, answer.body.order) === "sent") summary.orders += 1;
    }
    // Sent orders are only kept long enough to know a repeated alert.
    if (CONNECTORS[row.name].kind === "send" && !(now().getTime() - Date.parse(row.tidiedAt ?? row.connectedAt) < DAY)) {
      const old = new Date(now().getTime() - 7 * DAY).toISOString();
      for (const status of ["sent", "failed"]) for (const item of await mine.listByStatus(status)) if ((item.sentAt ?? item.createdAt) < old) await mine.remove(item.key);
      await links.update(linkId(row.name, row.shopId), (now_) => ({ ...now_, tidiedAt: at() }));
    }
  }

  async function sweepParcels(row, client, call, summary) {
    const mine = itemsOf(row);
    for (const item of await mine.listByStatus("open")) {
      if (now().getTime() - Date.parse(item.sentAt) > 45 * DAY) { await mine.put(item.key, { ...item, status: "old" }); continue; }
      const found = await client.tracking({ number: item.number, postcode: item.postcode, since: item.sentAt });
      if (!found) continue;
      const answer = await call("POST", `${V1}/orders/${encodeURIComponent(item.orderId)}/fulfillment`, { trackingCarrier: found.carrier, trackingNumber: found.number, shipped: true }, `stallion-${item.orderId}`);
      if (answer.status === 401) throw new Removed();
      if (answer.status === 200 || answer.status === 202) { await mine.put(item.key, { ...item, status: "sent", trackedAt: at() }); summary.tracked += 1; }
      else if (answer.status < 500 && answer.status !== 429) { await mine.put(item.key, { ...item, status: "failed" }); await missed(row, item, "Its tracking number couldn't be added. Add it on the order's page."); }
    }
    if (row.lastProblem || row.misses) await worked(row);
  }

  async function sweepOne(row, summary) {
    summary.links += 1;
    const { details, appKey } = open(row);
    const call = callOf(appKey);
    try {
      const { kind } = CONNECTORS[row.name];
      if (kind === "readers") await sweepReaders(row, clientOf(row.name, row.shopId, details), call, summary);
      else {
        await sweepOrders(row, call, summary);
        if (kind === "parcels") await sweepParcels(row, clientOf(row.name, row.shopId, details), call, summary);
      }
    } catch (error) {
      if (error instanceof Removed) {
        const now_ = await links.get(linkId(row.name, row.shopId));
        if (now_?.sealed === row.sealed) await forget(row.name, row.shopId);
        return;
      }
      summary.problems += 1;
      if (!(error instanceof ConnectorError)) throw error;
      await failed(row, error);
    }
  }

  /** Checks the details with the company, then keeps them sealed. */
  async function save(shopId, name, details, by) {
    const app = CONNECTORS[name];
    const client = clientOf(name, shopId, details);
    const { account, choices } = await asked(async () => {
      const name_ = await client.account();
      if (app.kind !== "readers") return { account: name_, choices: null };
      const lists = await client.lists();
      return { account: name_, choices: lists.length ? lists.slice(0, 500) : [await client.makeList(LIST_NAME)] };
    });

    const id = linkId(name, shopId);
    const before = await links.get(id);
    let appKey = before ? open(before).appKey : null;
    if (!appKey || !(await installs.authenticate(appKey))) {
      await ownApps.ensure();
      appKey = (await installs.installOwn({ shopId, appId: ownApps.appOf(ownOf(name)).appId, by })).accessToken;
    }
    const choice = choices ? choices.find((c) => c.id === before?.choice?.id) ?? (choices.length === 1 ? choices[0] : null) : null;
    // Another list, or another account, starts from the beginning.
    const same = Boolean(before) && (!choices || (choice && choice.id === before.choice?.id));
    if (before && !same) await items.removeLink(id);
    const row = {
      name, shopId, connectedAt: before?.connectedAt ?? at(), ...(same ? before : { count: 0, lastAt: null, cursors: {} }),
      sealed: seal(ownApps.sealKeyOf(ownOf(name)), id, { details, appKey }), account, connectedBy: String(by ?? "").slice(0, 200), updatedAt: at(), lastProblem: null, misses: 0,
      stage: choices && !choice ? "choose" : "connected", ...(choices ? { choice, choices, choicesAt: at() } : {}),
    };
    await links.put(id, row);
    return connectorState(name, row, now().getTime());
  }

  return {
    names: Object.keys(CONNECTORS),

    async statesFor(shopId) {
      if (!ownApps.ready) return {};
      const rows = new Map((await links.listByShop(shopId)).map((row) => [row.name, row]));
      return Object.fromEntries(Object.keys(CONNECTORS).map((name) => [name, { ...connectorState(name, rows.get(name) ?? null, now().getTime()), ...(signIns?.available(name) ? { signIn: true } : {}) }]));
    },

    async connect(shopId, name, values, by) {
      const app = known(name);
      const value = typeof values?.[app.field] === "string" ? values[app.field].trim() : "";
      const wrong = value ? app.wrong(value) : "Paste it in first.";
      if (wrong) throw new SignupError(400, wrong);
      return save(shopId, name, { [app.field]: value }, by);
    },

    async signIn(row, name, returnUrl) {
      known(name);
      if (!signIns) throw new SignupError(409, "This app can't be connected that way yet.");
      return signIns.start(row, name, returnUrl);
    },

    async finish(shopId, name, ticket, by) {
      known(name);
      if (!signIns) throw new SignupError(409, "This app can't be connected that way yet.");
      return save(shopId, name, await signIns.claim(shopId, name, ticket), by);
    },

    async choose(shopId, name, wanted) {
      const row = await linked(shopId, name);
      if (CONNECTORS[name].kind !== "readers") throw new SignupError(400, "There's nothing to choose for this app.");
      const choices = (await asked(() => clientOf(name, shopId, open(row).details).lists())).slice(0, 500);
      const choice = choices.find((c) => c.id === wanted);
      if (!choice) throw new SignupError(400, "Pick one from the list.");
      const moved = row.choice?.id !== choice.id;
      const next = await links.update(linkId(name, shopId), (now_) => ({ ...now_, stage: "connected", choice, choices, choicesAt: at(), updatedAt: at(), lastProblem: null, misses: 0, ...(moved ? { cursors: {}, count: 0, lastAt: null } : {}) }));
      if (!next) throw new SignupError(404, `Connect ${CONNECTORS[name].title} first.`);
      if (moved) await items.removeLink(linkId(name, shopId));
      return connectorState(name, next, now().getTime());
    },

    async test(shopId, name) {
      const row = await linked(shopId, name);
      const client = clientOf(name, shopId, open(row).details);
      if (!client.test) throw new SignupError(400, "This app has no test to send.");
      await asked(() => client.test());
      return connectorState(name, await worked(row), now().getTime());
    },

    async disconnect(shopId, name, by) {
      known(name);
      await forget(name, shopId);
      try { await installs.removeForShop(shopId, ownApps.appOf(ownOf(name)).appId, by); } catch (error) {
        // Already removed: disconnecting twice is fine.
        if (error?.status !== 404) throw error;
      }
      return { state: "off" };
    },

    /** What the other app checks our messages with (addresses.js signatureOf). */
    async phrase(shopId, name) {
      if (name !== "anyapp") throw new SignupError(400, "This app doesn't need one.");
      await linked(shopId, name);
      return { phrase: phraseOf(name, shopId) };
    },

    async alert(name, { headers = {}, rawBody = "" }) {
      const app = known(name);
      const given = Buffer.from(String(headers["x-colophon-signature"] ?? ""));
      const expected = Buffer.from(alertSignature(sha256(ownApps.appOf(ownOf(name)).appSecret), rawBody));
      if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new SignupError(401, "That alert isn't signed by Colophon.");
      let alert;
      try { alert = JSON.parse(rawBody); } catch { throw new SignupError(400, "That alert isn't readable."); }
      const shopId = typeof alert?.shopId === "string" && SHOP.test(alert.shopId) ? alert.shopId : null;
      const row = shopId ? await links.get(linkId(name, shopId)) : null;
      if (!row) return { ignored: "not connected" };
      if (alert.topic === "app/uninstalled") {
        // A goodbye that arrives after the owner connected again is about the old connection.
        if (await installs.authenticate(open(row).appKey)) return { ignored: "connected again" };
        await forget(name, shopId);
        return { removed: true };
      }
      const order = alert.data?.order;
      if (!["orders/paid", "orders/shipped", "orders/refunded"].includes(alert.topic) || !order?.id || typeof alert.id !== "string") return { ignored: "not for this app" };
      if (row.stage !== "connected") return { ignored: "not connected" };
      if (isOld(row, alert.topic, order)) return { ignored: "from before it was connected" };
      if (app.kind === "readers") return bought(row, alert, order);
      if (app.kind === "parcels" && !toPack(order)) return { ignored: "nothing to post" };
      // Claimed before it's sent, so a repeated alert never sends it twice; if this run stops half-way the job tries again.
      const key = app.kind === "parcels" ? `order-${order.id}` : alert.id;
      const item = await itemsOf(row).update(key, (before) => (before ? null
        : { status: "waiting", topic: alert.topic, orderId: order.id, orderNumber: String(order.orderNumber ?? order.id).slice(0, 60), tries: 0, nextAt: later(CLAIM_MS), createdAt: at() }));
      if (!item) return { ignored: "already here" };
      return { result: await deliver(row, item, order) };
    },

    async sweep() {
      const summary = { links: 0, readers: 0, orders: 0, tracked: 0, problems: 0 };
      if (!ownApps.ready) return { ...summary, skipped: "not connected" };
      const rows = (await links.list()).filter((row) => Object.hasOwn(CONNECTORS, row.name));
      const errors = [];
      let next = 0;
      const worker = async () => {
        while (next < rows.length) {
          const row = rows[next++];
          // One shop's trouble never stops the others.
          try { await sweepOne(row, summary); } catch (error) { errors.push(`${row.name} ${row.shopId}: ${String(error?.message ?? error).slice(0, 160)}`); }
        }
      };
      await Promise.all(Array.from({ length: Math.min(5, rows.length) }, worker));
      return { ...summary, ...(errors.length ? { errors: errors.slice(0, 20) } : {}) };
    },

    /** A deleted shop: every link and what was kept for it. */
    async forgetShop(shopId) {
      for (const row of await links.listByShop(shopId)) await forget(row.name, shopId);
    },

    /** For the control room: which shop uses which app and how it's doing. Never the sealed details. */
    async list() {
      return (await links.list()).filter((row) => Object.hasOwn(CONNECTORS, row.name)).map((row) => {
        const { choices: _all, ...state } = connectorState(row.name, row, now().getTime());
        return { name: row.name, shopId: row.shopId, connectedAt: row.connectedAt, ...(row.lastProblem ? { since: row.lastProblem.at } : {}), ...state };
      });
    },
  };
}

export function connectorPublicRoutes(connectors) {
  return Object.fromEntries(Object.keys(CONNECTORS).map((name) => [`POST /api/connect/${name}/alerts`, async (request) => connectors.alert(name, request)]));
}
