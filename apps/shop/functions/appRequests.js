// Changes an installed outside app asks for (platform code plan 26.3b, LMB-PLATFORM docs/app-store.md). Apps never
// touch this shop directly: the platform checks the app's key and permissions, then writes a request to
// `appRequests/<id>` with its own access. The trigger below applies it with this shop's own rules and writes the answer
// back on the same document, where the platform reads it.
//
// Request: { op, appId, appName, input, createdAt }. Answer fields added: { status: "done" | "refused", result, reason,
// answeredAt }. Admins can read `appRequests` (Settings › Apps); nobody can write them from the browser.
//
// Ops:
//   order.dispatch  { orderId, trackingCarrier, trackingNumber, trackingUrl?, shipped? }   (permission write_orders)
//     The same checks as a dispatch from the stockroom app (fulfillmentGuard.js externalDispatchProblem): paid, not
//     test, ships by carrier, not already sent, no open return or request, no dispute, no failed refund, not under
//     review or on hold, no website label being bought, no waiting pre-order. The packing checklist and address review
//     are the app's own steps, as with the stockroom app. `shipped: false` only attaches the tracking.
//     Marking it shipped sends the customer the shipped email (the order trigger does that, as for any dispatch).
//   inventory.adjust  { productId, variantId?, change, expected? }   (permission write_inventory)
//     Adds or takes away copies (`change`, a whole number). With `expected`, refused unless the stock is still that
//     (so an app can set a count without losing a sale made meanwhile). Refused for an item whose stock comes from the
//     stockroom link (the stockroom would undo it; editions sharing one pile are always linked), and for an item that
//     doesn't track stock. Stock never goes below 0. Checkout holds are kept apart and are untouched.
//     Result: { available, title }.
//   newsletter.unsubscribe  { email }   (permission write_customers)
//     Someone unsubscribed in the app (an email marketing app such as Mailchimp): the same as the unsubscribe link in
//     the shop's own emails. The opt-out is recorded (`marketing-optout`, source `app:<appId>`) and the address leaves
//     the newsletter list. Safe to repeat.
//   helper.propose  { action, … }   (the owner's own Claude or ChatGPT, LMB-PLATFORM services/helper/ownAi.js)
//     Prepares one change in the shop's Helper, with the same checks as the helper's own (shopActions.js). Nothing
//     changes: it waits under Activity for a yes from someone signed in here. Refused while 20 from outside wait.
//     Result: { id, summary, changes, make }.
//   helper.look  { what, from?, to?, … }   (the same AI)
//     One of the Helper's own look-ups (shopLookups.js): figures only, never a customer. "can_do" lists what
//     helper.propose accepts (shopDo) and the shop's collections and other lists. Reads only.
const { externalDispatchProblem } = require("./fulfillmentGuard");
const { optOutId, normEmail } = require("./marketingOptOut");

const text = (value, max) => String(value ?? "").trim().slice(0, max);
const cleanUrl = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try { const url = new URL(raw); return url.protocol === "https:" ? url.toString().slice(0, 500) : null; } catch { return null; }
};

async function dispatchOrder(db, request, now) {
  const input = request.input || {};
  const orderId = text(input.orderId, 128);
  const trackingNumber = text(input.trackingNumber, 100);
  const trackingCarrier = text(input.trackingCarrier, 80);
  const trackingUrl = cleanUrl(input.trackingUrl);
  const app = text(request.appName, 80) || "an app";
  const source = `app:${text(request.appId, 64)}`;
  if (!orderId || !/^[A-Za-z0-9_-]+$/.test(orderId)) return { status: "refused", reason: "Give the order's id." };
  if (!trackingNumber || !trackingCarrier) return { status: "refused", reason: "Give the carrier and the tracking number." };
  if (trackingUrl === null) return { status: "refused", reason: "The tracking link must start with https://" };
  const shipped = input.shipped !== false;
  const orderRef = db.collection("orders").doc(orderId);
  const opsRef = db.collection("order-operations").doc(orderId);
  return db.runTransaction(async (tx) => {
    const [snap, opsSnap] = await Promise.all([tx.get(orderRef), tx.get(opsRef)]);
    if (!snap.exists) return { status: "refused", reason: "There's no such order." };
    const order = snap.data();
    const operations = opsSnap.exists ? opsSnap.data() : {};
    const sameTracking = String(order.trackingNumber || "").trim() === trackingNumber;
    const dispatched = ["shipped", "out_for_delivery", "delivered", "collected"].includes(order.fulfillmentStatus) || order.status === "completed";
    if (dispatched && sameTracking) return { status: "done", result: "dispatched", reason: "Already sent with this tracking." };
    // Tracking the shop or another app already put on the order is never silently replaced.
    if (order.trackingNumber && !sameTracking && (order.labelUrl || order.trackingSource !== source || dispatched)) {
      return { status: "refused", reason: `The order already has tracking ${order.trackingNumber}. The shop must remove it first.` };
    }
    const problem = externalDispatchProblem(order, operations);
    if (problem) return { status: "refused", reason: problem };
    const at = now.toISOString();
    const message = shipped ? `Sent by ${app} via ${trackingCarrier}. Tracking: ${trackingNumber}` : `Tracking added by ${app}: ${trackingCarrier} ${trackingNumber}.`;
    tx.update(orderRef, {
      trackingNumber, trackingCarrier, trackingUrl, trackingSource: source,
      ...(shipped ? { status: "completed", fulfillmentStatus: "shipped", shippedAt: at } : {}),
      updatedAt: at,
    });
    tx.set(opsRef, {
      ...operations, ...(shipped ? { dispatchedFrom: source, dispatchedAt: at } : {}),
      updatedAt: at, activity: [...(operations.activity || []), { type: "event", message, createdAt: at }],
    });
    return { status: "done", result: shipped ? "dispatched" : "attached", reason: shipped ? "Marked sent; the customer gets the shipped email." : "Tracking is on the order." };
  });
}

const stockOf = (book, key) => {
  if (key === "_") return Math.max(0, Math.floor(Number(book.stockLevel) || 0));
  const v = (Array.isArray(book.variants) ? book.variants : []).find(x => x && x.id === key);
  return v ? Math.max(0, Math.floor(Number(v.stockLevel !== undefined ? v.stockLevel : v.stock) || 0)) : null;
};

async function adjustStock(db, request, now) {
  const input = request.input || {};
  const productId = text(input.productId, 128);
  const variantId = text(input.variantId, 128);
  const change = Number(input.change);
  const expected = input.expected === undefined || input.expected === null ? null : Number(input.expected);
  const app = text(request.appName, 80) || "an app";
  if (!productId || !/^[A-Za-z0-9_-]+$/.test(productId)) return { status: "refused", reason: "Give the product's id." };
  if (variantId && !/^[A-Za-z0-9_-]+$/.test(variantId)) return { status: "refused", reason: "That isn't a variant id." };
  if (!Number.isInteger(change) || change === 0 || Math.abs(change) > 10000) return { status: "refused", reason: "Give the change as a whole number between -10000 and 10000, not 0." };
  if (expected !== null && (!Number.isInteger(expected) || expected < 0)) return { status: "refused", reason: "expected must be a whole number, 0 or more." };
  const key = variantId || "_";
  const bookRef = db.collection("books").doc(productId);
  const linkRef = db.collection("systemStatus").doc("inventoryLink");
  return db.runTransaction(async (tx) => {
    const [snap, linkSnap] = await Promise.all([tx.get(bookRef), tx.get(linkRef)]);
    if (!snap.exists) return { status: "refused", reason: "There's no such product." };
    const book = snap.data();
    const from = stockOf(book, key);
    if (from === null) return { status: "refused", reason: "There's no such variant." };
    if (variantId === "" && Array.isArray(book.variants) && book.variants.length) return { status: "refused", reason: "This product has variants: give the variantId." };
    if (book.trackInventory !== true) return { status: "refused", reason: "The shop doesn't count stock for this product." };
    const links = (linkSnap.exists ? linkSnap.data() || {} : {}).links || {};
    if (links[productId] && typeof links[productId][key] === "string") return { status: "refused", reason: "This item's stock comes from the shop's stockroom. Change it there." };
    if (expected !== null && expected !== from) return { status: "refused", reason: `The stock is now ${from}, not ${expected}. Read it again and retry.` };
    const to = Math.max(0, from + change);
    const at = now.toISOString();
    // The same patch as the admin's stock change (inventoryLink.js stockPatch).
    const patch = key === "_" ? { stockLevel: to } : { variants: book.variants.map(v => (v && v.id === key ? { ...v, stockLevel: to, stock: to } : v)) };
    tx.update(bookRef, { ...patch, updatedAt: at });
    return { status: "done", result: { available: to, title: text(book.title, 200) }, reason: `Stock ${from} → ${to} (${app}).` };
  });
}

async function unsubscribe(db, request, now) {
  const email = normEmail((request.input || {}).email).slice(0, 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { status: "refused", reason: "Give the email address." };
  await db.collection("marketing-optout").doc(optOutId(email)).set({ at: now.toISOString(), source: `app:${text(request.appId, 64)}` });
  await db.collection("newsletter").doc(email).delete().catch(() => {});
  return { status: "done", result: "unsubscribed", reason: `Unsubscribed in ${text(request.appName, 80) || "an app"}; off the newsletter list.` };
}

async function createProduct(db, request, now) {
  const input = request.input || {};
  const title = text(input.title, 200);
  const price = Number(input.retailPrice ?? input.price);
  if (!title) return { status: "refused", reason: "Give the product's title." };
  if (!Number.isFinite(price) || price < 0) return { status: "refused", reason: "Give a valid price." };
  const slugBase = title.toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").slice(0, 80) || "product";
  const slug = text(input.slug, 120) || slugBase;
  const at = now.toISOString();
  const payload = {
    title,
    slug,
    description: text(input.description, 10000),
    retailPrice: Math.round(price * 100) / 100,
    stockLevel: Math.max(0, Math.floor(Number(input.stockLevel) || 0)),
    status: input.status === "published" ? "published" : "draft",
    categories: Array.isArray(input.categories) ? input.categories.map((c) => text(c, 60)).filter(Boolean).slice(0, 10) : [],
    sourceApp: `app:${text(request.appId, 64)}`,
    createdAt: at,
    updatedAt: at,
  };
  const ref = await db.collection("books").add(payload);
  return { status: "done", result: { id: ref.id, title: payload.title, slug: payload.slug }, reason: `Added product ${payload.title}.` };
}

async function updateProduct(db, request, now) {
  const input = request.input || {};
  const productId = text(input.productId, 128);
  if (!productId || !/^[A-Za-z0-9_-]+$/.test(productId)) return { status: "refused", reason: "Give the product's id." };
  const ref = db.collection("books").doc(productId);
  const snap = await ref.get();
  if (!snap.exists) return { status: "refused", reason: "There's no such product." };
  const patch = { updatedAt: now.toISOString() };
  if (typeof input.title === "string" && input.title.trim()) patch.title = text(input.title, 200);
  if (typeof input.description === "string") patch.description = text(input.description, 10000);
  if (input.retailPrice !== undefined || input.price !== undefined) {
    const price = Number(input.retailPrice ?? input.price);
    if (!Number.isFinite(price) || price < 0) return { status: "refused", reason: "Give a valid price." };
    patch.retailPrice = Math.round(price * 100) / 100;
  }
  if (input.status === "draft" || input.status === "published" || input.status === "archived") patch.status = input.status;
  await ref.update(patch);
  return { status: "done", result: { id: productId }, reason: `Updated product ${patch.title || snap.data()?.title || productId}.` };
}

async function createDiscount(db, request, now) {
  const input = request.input || {};
  const code = text(input.code, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  const type = input.type === "fixed" ? "fixed" : "percentage";
  const value = Number(input.value);
  if (!code) return { status: "refused", reason: "Give a discount code." };
  if (!Number.isFinite(value) || value <= 0 || (type === "percentage" && value > 100)) {
    return { status: "refused", reason: "Give a valid discount amount." };
  }
  const at = now.toISOString();
  const ref = await db.collection("discounts").add({
    code,
    title: text(input.title, 120) || code,
    type,
    value: Math.round(value * 100) / 100,
    active: input.active !== false,
    automatic: false,
    appliesTo: "all",
    sourceApp: `app:${text(request.appId, 64)}`,
    createdAt: at,
    updatedAt: at,
  });
  return { status: "done", result: { id: ref.id, code }, reason: `Created discount ${code}.` };
}

async function tagCustomer(db, request, now) {
  const input = request.input || {};
  const email = normEmail(input.email).slice(0, 254);
  const tag = text(input.tag, 60);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { status: "refused", reason: "Give the customer's email address." };
  if (!tag) return { status: "refused", reason: "Give a tag name." };
  const ref = db.collection("customerTags").doc(optOutId(email));
  const snap = await ref.get();
  const prev = snap.exists && Array.isArray(snap.data()?.tags) ? snap.data().tags : [];
  const tags = [...new Set([...prev, tag])].slice(0, 25);
  await ref.set({ email, tags, updatedAt: now.toISOString(), sourceApp: `app:${text(request.appId, 64)}` }, { merge: true });
  return { status: "done", result: { email, tags }, reason: `Tagged customer with "${tag}".` };
}

const OUTSIDE_WAITING = 20;
const CORE_OUTSIDE = new Set(["product.update", "product.draft", "sale.start", "sale.end", "discount.create"]);
const isRefused = (error) => error?.constructor?.name === "Refused";

async function outsideWaitingCount(db, now) {
  const atIso = now.toISOString();
  const [changesSnap, jobsSnap] = await Promise.all([
    db.collection("helperChanges").where("status", "==", "proposed").limit(200).get(),
    db.collection("helperJobs").where("status", "==", "proposed").limit(200).get(),
  ]);
  const live = (snap) => snap.docs
    .map((d) => d.data())
    .filter((r) => r.outside === true && r.expiresAt && atIso <= r.expiresAt).length;
  return live(changesSnap) + live(jobsSnap);
}

async function proposeChange(db, request, now) {
  const { createShopActions } = require("./shopActions");
  const from = text(request.appName, 40) || "Your AI";
  if ((await outsideWaitingCount(db, now)) >= OUTSIDE_WAITING) {
    return { status: "refused", reason: `${OUTSIDE_WAITING} changes already wait in the Helper. Answer those first.` };
  }
  if (require("./shopDo").actions[request.input?.action]?.inside) {
    return { status: "refused", reason: "That one names a customer, so it can only be asked for in the shop's own Helper." };
  }
  try {
    const actions = createShopActions({ db, deleted: () => null, now: () => now });
    const { id, summary, changes, make } = await actions.propose({ ...request.input?.details, ...request.input }, from, { origin: { outside: true } });
    return { status: "done", result: { id, summary, changes: changes.map(({ product, label, from: was, to, show }) => ({ product, label, from: show?.from ?? was ?? null, to: show?.to ?? to ?? null })), make }, reason: `Waiting for a yes in the Helper: ${summary}` };
  } catch (error) {
    if (isRefused(error)) return { status: "refused", reason: error.message };
    throw error;
  }
}

async function lookUp(db, request, now) {
  const input = request.input || {};
  if (input.what === "can_do") {
    const { createShopActions } = require("./shopActions");
    return { status: "done", result: await createShopActions({ db, deleted: () => null, now: () => now }).canDo(), reason: "Looked at what can be prepared." };
  }
  const { label, result } = await require("./shopLookups").createShopLookups({ db, now: () => now }).run(input);
  return result.problem ? { status: "refused", reason: result.problem } : { status: "done", result, reason: `Looked at ${label}.` };
}

const NOTICE_KINDS = [
  ["bank-", "dispute"],
  ["cancels-", "cancellations"],
  ["repeat-card-", "repeat_card"],
  ["launch-stock-", "launch_stock"],
  ["returns-", "returns"],
  ["trade-", "trade_request"],
  ["wanted-", "waitlist"],
  ["sale-ends-", "sale_ending"],
  ["no-results-", "no_results"],
  ["quiet-", "quiet_sales"],
  ["refunds-", "refunds_up"],
  ["week-", "weekly_report"],
  ["goal-", "goal"],
  ["never-sale-", "remember"],
  ["link-sold-out-", "link_page_sold_out"],
  ["link-card-ends-", "link_page_card_ending"],
];

function noticeKind(item) {
  if (item.routine) return String(item.routine);
  if (item.report) return "report";
  if (item.remember) return "remember";
  const id = String(item.id || "");
  const matched = NOTICE_KINDS.find(([prefix]) => id.startsWith(prefix));
  return matched ? matched[1] : id;
}

async function listNotices(db, _request, now) {
  const items = await require("./shopNotices").createShopNotices({ db, now: () => now }).list();
  const notices = items.map((item) => ({
    id: String(item.id || ""),
    kind: noticeKind(item),
    title: text(item.title, 200),
    detail: text(item.why, 400),
    ...(typeof item.count === "number" ? { count: item.count } : {}),
    ...(item.due ? { due: String(item.due) } : {}),
    ...(item.prepare?.action ? { action: item.prepare.action } : {}),
  }));
  return { status: "done", result: { notices }, reason: `Read ${notices.length} notice${notices.length === 1 ? "" : "s"}.` };
}

async function readContext(db, _request, now) {
  const [rulesList, activeGoals, routineState] = await Promise.all([
    require("./shopRules").createShopRules({ db }).list(),
    require("./shopGoals").createShopGoals({ db, now: () => now }).active(),
    require("./shopRoutines").createShopRoutines({ db, actions: null, notices: async () => [], now: () => now }).list(),
  ]);
  const rules = rulesList.map((r) => ({
    id: r.id,
    kind: r.kind,
    ...(r.productId ? { target: r.productId } : {}),
    ...(r.keep !== undefined ? { minimum: r.keep } : {}),
    ...(r.text ? { text: r.text } : {}),
  }));
  const goals = activeGoals.map((g) => ({
    id: g.id,
    title: text(g.title, 120),
    measure: g.goal.measure,
    target: g.goal.target,
    current: g.current ?? 0,
    pace: g.reached ? "reached" : g.over ? "ended" : g.behind ? "behind" : "on_track",
    ...(g.goal.by ? { endsOn: g.goal.by } : {}),
  }));
  const routines = (routineState.jobs || []).map((j) => ({
    id: j.id,
    label: text(j.title, 120),
    level: j.level,
    earned: j.mayDo === true,
    streak: j.yeses || 0,
    ...(routineState.pausedUntil ? { pausedUntil: routineState.pausedUntil } : {}),
    ...(j.lastRun || routineState.lastRun ? { lastRun: j.lastRun || routineState.lastRun } : {}),
  }));
  return { status: "done", result: { rules, goals, routines }, reason: "Read helper rules, goals and routines." };
}

async function listPending(db, request, now) {
  const input = request.input || {};
  const wantedStatus = input.status === undefined || input.status === null || input.status === "" ? "waiting" : String(input.status).trim();
  if (!["waiting", "done", "all"].includes(wantedStatus)) {
    return { status: "refused", reason: "Use status waiting, done or all." };
  }
  const rawLimit = input.limit === undefined || input.limit === null || input.limit === "" ? 20 : Number(input.limit);
  const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, Math.floor(rawLimit))) : 20;
  const shopDo = require("./shopDo");
  const atIso = now.toISOString();
  const [changesSnap, jobsSnap] = await Promise.all([
    db.collection("helperChanges").orderBy("createdAt", "desc").limit(200).get(),
    db.collection("helperJobs").orderBy("createdAt", "desc").limit(200).get(),
  ]);
  const effectiveStatus = (r) => (r.status === "proposed" ? (r.expiresAt && atIso > r.expiresAt ? "expired" : "waiting") : r.status);

  const changes = [];
  for (const doc of changesSnap.docs) {
    if (changes.length >= limit) break;
    const r = doc.data() || {};
    if (r.by === "Shop helper job") continue;
    if (shopDo.actions[r.action]?.inside || shopDo.opens[r.action]?.inside) continue;
    const st = effectiveStatus(r);
    if (st === "dismissed" || st === "replaced") continue;
    if (wantedStatus === "waiting" && st !== "waiting") continue;
    if (wantedStatus === "done" && !["done", "partly", "undone"].includes(st)) continue;
    changes.push({
      id: doc.id,
      action: r.action,
      summary: text(r.summary, 200),
      status: st,
      outside: r.outside === true,
      createdAt: r.createdAt || "",
      ...(r.expiresAt ? { expiresAt: r.expiresAt } : {}),
    });
  }

  const jobs = [];
  for (const doc of jobsSnap.docs) {
    if (jobs.length >= limit) break;
    const r = doc.data() || {};
    const st = effectiveStatus(r);
    if (st === "dismissed") continue;
    const steps = Array.isArray(r.steps) ? r.steps : [];
    if (steps.some((s) => shopDo.actions[s?.request?.action]?.inside)) continue;
    if (wantedStatus === "waiting" && !["waiting", "running", "needs-you"].includes(st)) continue;
    if (wantedStatus === "done" && !["done", "stopped", "undone"].includes(st)) continue;
    jobs.push({
      id: doc.id,
      title: text(r.title, 120),
      status: st,
      outside: r.outside === true,
      stepCount: steps.length,
      doneCount: steps.filter((s) => s.status === "done").length,
      needsYouCount: steps.filter((s) => s.status === "needs-you").length,
      createdAt: r.createdAt || "",
    });
  }

  return { status: "done", result: { changes, jobs }, reason: `Listed ${changes.length} change${changes.length === 1 ? "" : "s"} and ${jobs.length} job${jobs.length === 1 ? "" : "s"}.` };
}

async function proposeJob(db, request, now) {
  const input = request.input || {};
  const from = text(request.appName, 40) || "Your AI";
  if ((await outsideWaitingCount(db, now)) >= OUTSIDE_WAITING) {
    return { status: "refused", reason: `${OUTSIDE_WAITING} changes already wait in the Helper. Answer those first.` };
  }
  const shopDo = require("./shopDo");
  const rawSteps = Array.isArray(input.steps) ? input.steps : [];
  const normalizedSteps = [];
  for (const step of rawSteps) {
    let reqObj;
    if (step?.request && typeof step.request === "object") {
      const { details, ...rest } = step.request;
      reqObj = { ...(details && typeof details === "object" ? details : {}), ...rest };
    } else {
      const { on: _scheduleOn, details, request: _r, ...rest } = step || {};
      reqObj = { ...rest, ...(details && typeof details === "object" ? details : {}) };
    }
    const act = String(reqObj.action || "");
    if (shopDo.actions[act]?.inside) {
      return { status: "refused", reason: "That one names a customer, so it can only be asked for in the shop's own Helper." };
    }
    if (Object.hasOwn(shopDo.opens, act)) {
      return { status: "refused", reason: "You finish that one yourself, so ask the shop's helper for it on its own." };
    }
    if (!CORE_OUTSIDE.has(act) && !(Object.hasOwn(shopDo.actions, act) && Boolean(shopDo.actions[act].ai))) {
      return { status: "refused", reason: "The helper can't put that change in a job from outside." };
    }
    normalizedSteps.push({ on: step?.on || "", request: reqObj });
  }
  try {
    const checkedGoal = input.goal ? await require("./shopGoals").createShopGoals({ db, now: () => now }).check(input.goal) : undefined;
    const { createShopActions } = require("./shopActions");
    const { createShopJobs } = require("./shopJobs");
    const actions = createShopActions({ db, deleted: () => null, now: () => now });
    const jobs = createShopJobs({ db, actions, now: () => now });
    const created = await jobs.propose(
      { title: input.title, steps: normalizedSteps, ...(checkedGoal ? { goal: checkedGoal } : {}) },
      from,
      { outside: true },
    );
    const saved = (await db.collection("helperJobs").doc(created.id).get()).data();
    const steps = (saved?.steps || []).map((s, index) => ({
      index,
      ...(s.on ? { on: s.on } : {}),
      summary: s.summary,
      action: s.request?.action || "",
    }));
    return {
      status: "done",
      result: { job: { id: created.id, title: created.title, status: "waiting", steps, outside: true } },
      reason: `Waiting for a yes in the Helper: ${created.title}`,
    };
  } catch (error) {
    if (isRefused(error)) return { status: "refused", reason: error.message };
    throw error;
  }
}

async function proposeRule(db, request, now) {
  const input = request.input || {};
  const from = text(request.appName, 40) || "Your AI";
  if ((await outsideWaitingCount(db, now)) >= OUTSIDE_WAITING) {
    return { status: "refused", reason: `${OUTSIDE_WAITING} changes already wait in the Helper. Answer those first.` };
  }
  try {
    const { createShopActions } = require("./shopActions");
    const actions = createShopActions({ db, deleted: () => null, now: () => now });
    const proposed = await actions.propose(
      {
        action: "rule.add",
        kind: input.kind,
        ...(input.productId !== undefined ? { productId: input.productId } : {}),
        ...(input.minimum !== undefined ? { minimum: input.minimum } : input.keep !== undefined ? { minimum: input.keep } : {}),
        ...(input.text !== undefined ? { text: input.text } : {}),
      },
      from,
      { origin: { outside: true } },
    );
    return {
      status: "done",
      result: { change: { id: proposed.id, action: "rule.add", summary: proposed.summary, status: "waiting", outside: true } },
      reason: `Waiting for a yes in the Helper: ${proposed.summary}`,
    };
  } catch (error) {
    if (isRefused(error)) return { status: "refused", reason: error.message };
    throw error;
  }
}

const OPS = {
  "order.dispatch": dispatchOrder,
  "inventory.adjust": adjustStock,
  "newsletter.unsubscribe": unsubscribe,
  "product.create": createProduct,
  "product.update": updateProduct,
  "discount.create": createDiscount,
  "customer.tag": tagCustomer,
  "helper.propose": proposeChange,
  "helper.look": lookUp,
  "helper.notices": listNotices,
  "helper.context": readContext,
  "helper.pending": listPending,
  "helper.propose_job": proposeJob,
  "helper.propose_rule": proposeRule,
};

/** Applies one request and writes the answer on its document. Answers once: a request already answered is left alone. */
async function applyAppRequest(db, id, now = new Date()) {
  const ref = db.collection("appRequests").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return null;
  const request = snap.data();
  if (request.status) return request;
  let answer;
  try {
    const run = OPS[request.op];
    answer = run ? await run(db, request, now) : { status: "refused", reason: "The shop doesn't know that change." };
  } catch (error) {
    answer = { status: "refused", reason: `The shop couldn't make that change: ${String(error?.message || error).slice(0, 200)}` };
  }
  const written = { status: answer.status, result: answer.result ?? null, reason: answer.reason ?? "", answeredAt: now.toISOString() };
  await ref.set(written, { merge: true });
  return { ...request, ...written };
}

module.exports = { applyAppRequest, APP_REQUEST_OPS: Object.keys(OPS) };
