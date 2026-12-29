// Admin: Bookkeeping › Receipts › Receipts by email (beta, 12 November 2026). The owner forwards receipts to the shop's
// own receipts address; this collects them from the platform's receipts door (LMB-PLATFORM services/receipts,
// PLATFORM_RECEIPTS_URL), reads each one with the shop's AI, and keeps it waiting until the owner checks it and adds it
// as an expense, or says it isn't a receipt. Nothing here ever writes an expense: the admin's Log expense page does,
// after the owner has looked.
//
// The shop proves who it is with its service key, like the app store and Google doors; only admins get here. A shop
// without the door answers `available: false` and the page shows "Opening soon".
//
//   body { action: "receiptInbox", step, id? }
//   status      what the page shows: { available, on, address, checkedAt, gmailCode, waiting: [...] }
//   start       gives the shop its address and turns it on            stop   turns it off (the address is kept)
//   newAddress  a fresh address; the old one stops                     check  collects now, then answers like status
//   file { id } the receipt's file for the save: the attachment, or the email's words as a PDF
//   words { id } the email's own words, shown beside the figures being checked
//   read { id } reads one that was left out unread, when the owner says it is a receipt
//   done { id | ids, no? } after Add or Not a receipt (`no`): the email is binned and the waiting entry removed
//   sender { from, rule } "never" leaves out everything from a sender unread, "always" reads it whatever it looks like, "" forgets
//   codeSeen    hides Gmail's forwarding code once the owner has used it
//
// Kept in the shop's own folder, reached only through this file (no browser rule opens them):
//   receiptInboxState/main   { on, address, checkedAt, gmailCode?: { code, from, at }, collectingUntil?, more?, limitedOn?,
//                              senders?: [{ from, rule }], turnedDown?: [{ from, n }] }
//   receiptInbox/{messageId} { from, subject, receivedAt, text, facts, looksLike, hasFile, fileName, fileType, createdAt, state,
//                              skip?, order?, link?, drive?, missed?, said?, batch?, of? }
// `missed` names the files that couldn't be kept: [{ name, why: "big" | "type" | "more" }], more being a second PDF beside the one kept. The owner looks at each one.
//
// Receipt finder (28 December 2026): one email can bring many receipts (`batch`, `of`). Each waits as its own; the email is
// binned when the last of them is dealt with, so a done one stays hidden here until then and is never read again.
const { emailPdf } = require("./emailPdf");

const STEPS = new Set(["status", "start", "stop", "newAddress", "check", "file", "done", "codeSeen", "words", "read", "sender"]);
const WITH_ID = new Set(["file", "words", "read"]);
const ID = /^[A-Za-z0-9_-]{6,64}$/;
const WAITING_MAX = 300;
/** Dealt with in one go: the last round of three may take the list a little past WAITING_MAX. */
const DONE_MAX = WAITING_MAX + 20;
/** How long one look may start new rounds of three: the page asks again while there is more, the sweep has five minutes. */
const LOOK_MS = 22_000;
const SWEEP_MS = 200_000;
/** Two looks at once would pay to read the same emails twice; a look that died frees the way after this. */
const LEASE_MS = 100_000;
/** What was left out unread clears itself after this long. */
const LEFT_OUT_DAYS = 30;
const CHECK_GAP_MS = 15_000;
const TEXT_KEPT = 6000;

/** Left out for good, not only unread: behind a link, too big or with a file we couldn't keep, the owner still has to look (sorted the same in receiptSort.ts). Pure. */
const leftOut = (d) => Boolean(d.skip) && !(d.skip !== "sender" && d.missed?.length) && !(d.skip === "no-amount" && d.link) && !(d.drive === true && !(Number(d.facts?.total) > 0));

/** The bare address of a sender, for the owner's rules. Pure. */
const addressOf = (from) => (/<([^<>\s]+@[^<>\s]+)>/.exec(String(from || ""))?.[1] || /[^\s<>"]+@[^\s<>"]+/.exec(String(from || ""))?.[0] || "").toLowerCase().slice(0, 200);

/** The largest amount the email's own words call a total, to set beside the one its file says. "" when there is none. Pure. */
function saidTotal(text) {
  let most = 0;
  for (const m of String(text || "").slice(0, 12000).matchAll(/\btotal\b[^\d\n]{0,30}(\d{1,3}(?:,\d{3}){1,3}\.\d{2}|\d{1,8}\.\d{2})(?!\d)/gi)) most = Math.max(most, Number(m[1].replace(/,/g, "")));
  return most > 0 ? most.toFixed(2) : "";
}

/** What the reader found, with the gaps filled from the order facts the email carried itself. Pure. */
function filledFacts(facts, order) {
  if (!facts && !order) return null;
  const out = { ...(facts || {}) };
  for (const [key, value] of Object.entries(order || {})) if (!out[key]) out[key] = String(value).slice(0, 120);
  return out;
}

/** Held entries of one email that brought many, and whether every one of them is here. */
function batchesOf(held) {
  const by = new Map();
  for (const d of held) { const v = d.data(); if (v.batch) by.set(v.batch, [...(by.get(v.batch) || []), d]); }
  return [...by].map(([id, docs]) => ({ id, docs, of: Number(docs[0].data().of) || docs.length, whole: docs.length >= (Number(docs[0].data().of) || docs.length) }));
}

/** What the page shows of one waiting receipt: never the whole email, only a first few words. Pure. */
function waitingRow(id, d) {
  return {
    id, from: String(d.from || ""), subject: String(d.subject || ""), receivedAt: String(d.receivedAt || ""),
    facts: d.facts || null, looksLike: d.looksLike !== false, hasFile: d.hasFile === true, fileName: String(d.fileName || ""),
    snippet: String(d.text || "").replace(/\s+/g, " ").trim().slice(0, 160),
    skip: String(d.skip || ""), link: String(d.link || ""), drive: d.drive === true, said: String(d.said || ""), orderTotal: String(d.order?.total || ""), batch: String(d.batch || ""),
    missed: Array.isArray(d.missed) ? d.missed : [],
  };
}

function receiptInboxActions({ url, shopId, serviceKey, requireAdmin, db, readEmail = async () => null, fetch = globalThis.fetch, now = () => Date.now(), timeoutMs = 30000 }) {
  const stateRef = () => db.collection("receiptInboxState").doc("main");
  const drafts = () => db.collection("receiptInbox");

  /** One call to the platform's receipts door as this shop. Throws { code } when it can't be reached or refuses. */
  async function platform(op, args = {}) {
    const key = typeof serviceKey === "function" ? serviceKey() : "";
    if (!key) throw Object.assign(new Error("This shop isn't connected to the platform yet."), { code: "not_connected", status: 503 });
    let response;
    try {
      response = await fetch(`${url}/shop`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Shop-Id": typeof shopId === "function" ? shopId() : shopId, Authorization: `Bearer ${key}` },
        body: JSON.stringify({ op: `receipts.${op}`, args }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      throw Object.assign(new Error("The platform didn't answer. Try again in a minute."), { code: "unreachable", status: 502, cause: err });
    }
    let body = null;
    try { body = await response.json(); } catch { body = null; }
    if (!response.ok || body?.ok === false) {
      throw Object.assign(new Error(body?.message || "The platform couldn't do that just now."), { code: "platform_error", status: response.status >= 400 && response.status < 500 ? response.status : 502 });
    }
    return body ?? {};
  }

  const readState = async () => { const snap = await stateRef().get(); return snap.exists ? snap.data() : {}; };
  const saveState = async (patch) => { await stateRef().set(patch, { merge: true }); return readState(); };
  const today = () => new Date(now()).toISOString().slice(0, 10);
  /** Everything held, with no limit: a cut-off list would hide receipts and pay to read them twice. Full stops the reading, so it stays small. */
  const heldNow = async () => (await drafts().get()).docs;

  /** Bins the emails the owner is through with: one on its own, or a big one once everything in it is dealt with. */
  async function binDone(held) {
    const done = held.filter((d) => d.data().state === "done");
    const ready = [
      ...done.filter((d) => !d.data().batch).map((d) => ({ id: d.id, docs: [d] })),
      ...batchesOf(held).filter((b) => b.whole && b.docs.every((d) => d.data().state === "done")),
    ];
    for (let at = 0; at < ready.length; at += 20) {
      const some = ready.slice(at, at + 20);
      await platform("done", { ids: some.map((r) => r.id) });
      for (const r of some) for (const d of r.docs) await d.ref.delete();
    }
  }

  /** One email read and kept waiting. What says of itself that it is no receipt is kept unread: reading costs money. */
  async function keep(email, senders) {
    const file = email.file && typeof email.file.data === "string" ? email.file : null;
    const rule = senders.find((r) => r.from === addressOf(email.from))?.rule || "";
    const skip = rule === "never" ? "sender" : rule === "always" || file ? "" : ["notice", "no-amount"].includes(email.skip) ? email.skip : "";
    const facts = skip ? null : await read({ from: email.from, subject: email.subject, text: email.text }, file);
    const { isReceipt, ...found } = facts || {};
    const order = email.order && typeof email.order === "object" ? email.order : null;
    const said = file ? saidTotal(email.text) : "";
    const missed = (Array.isArray(email.missed) ? email.missed : []).slice(0, 5).map((f) => ({ name: String(f?.name || "attachment").slice(0, 120), why: ["big", "more"].includes(f?.why) ? f.why : "type" }));
    await drafts().doc(email.id).set({
      from: String(email.from || "").slice(0, 200), subject: String(email.subject || "").slice(0, 200), receivedAt: String(email.receivedAt || ""),
      text: String(email.text || "").slice(0, TEXT_KEPT), facts: filledFacts(facts ? found : null, order), looksLike: isReceipt !== "no",
      hasFile: Boolean(file), fileName: file ? String(file.name || "receipt").slice(0, 120) : "", fileType: file ? String(file.type || "") : "",
      createdAt: new Date(now()).toISOString(), state: "waiting",
      ...(skip ? { skip } : {}), ...(order ? { order } : {}), ...(said ? { said } : {}), ...(email.drive === true ? { drive: true } : {}), ...(missed.length ? { missed } : {}),
      ...(/^https:\/\//.test(String(email.link || "")) ? { link: String(email.link).slice(0, 2000) } : {}),
      ...(email.batch?.id ? { batch: String(email.batch.id), of: Number(email.batch.of) || 1 } : {}),
    });
  }
  const read = (words, file) => Promise.resolve(readEmail({ ...words, ...(file ? { fileType: file.type, fileData: file.data } : {}) })).catch((err) => {
    console.error("receiptInbox: reading an email failed:", err?.message || err);
    return null;
  });

  /**
   * Collects what was forwarded since the last look, three at a time until nothing is left or the time is up (`more`).
   * Each new email is read once and kept waiting; Gmail's forwarding check is kept as a code for the setup steps. Entries
   * the owner already dealt with whose email couldn't be binned then are binned now. Safe to run twice: an email already
   * waiting is never read again, and two looks never run side by side.
   */
  async function collect({ within = LOOK_MS } = {}) {
    const state = await readState();
    if (state.on !== true) return state;
    if (Number(state.collectingUntil) > now()) return state;
    const lease = () => saveState({ collectingUntil: now() + LEASE_MS });
    await lease();
    const started = now();
    let gmailCode = null, more = false, limitedOn = "";
    try {
      const old = new Date(now() - LEFT_OUT_DAYS * 86_400_000).toISOString();
      let held = await heldNow();
      const stale = held.filter((d) => { const v = d.data(); return leftOut(v) && v.state !== "done" && String(v.createdAt) < old; });
      for (const d of stale) await d.ref.update({ state: "done" });
      if (stale.length) held = await heldNow();
      if (held.some((d) => d.data().state === "done")) {
        try { await binDone(held); held = await heldNow(); } catch (err) { console.error("receiptInbox: binning dealt-with emails failed:", err?.message || err); }
      }
      // An email read to its end is named once, not by each of its receipts: the platform takes a list of limited length.
      const whole = new Set(batchesOf(held).filter((b) => b.whole).map((b) => b.id));
      const have = [...whole, ...held.filter((d) => !whole.has(d.data().batch)).map((d) => d.id)];
      const count = new Map(batchesOf(held).map((b) => [b.id, b.docs.length]));
      let waiting = held.filter((d) => d.data().state !== "done").length;
      const senders = Array.isArray(state.senders) ? state.senders : [];
      // Full: nothing more is read until the owner makes room, and what is left is remembered.
      if (waiting >= WAITING_MAX) more = true;
      else do {
        const answer = await platform("pull", { have, split: true });
        const emails = (answer.emails || []).filter((e) => ID.test(String(e?.id || "")));
        more = answer.more === true && emails.length > 0;
        if (answer.limited === true) limitedOn = today();
        for (const email of emails) {
          have.push(email.id);
          if (email.batch?.id) {
            const n = (count.get(email.batch.id) || 0) + 1;
            count.set(email.batch.id, n);
            if (n >= Number(email.batch.of)) have.push(email.batch.id);
          }
          if (email.confirm?.code) {
            gmailCode = { code: String(email.confirm.code).slice(0, 12), from: String(email.confirm.from || "").slice(0, 200), at: new Date(now()).toISOString() };
            await platform("done", { ids: [email.id] }).catch(() => null);
          }
        }
        const receipts = emails.filter((e) => !e.confirm?.code);
        await Promise.all(receipts.map((e) => keep(e, senders)));
        waiting += receipts.length;
        if (more && now() - started < within) await lease();
      } while (more && waiting < WAITING_MAX && now() - started < within);
    } finally {
      await saveState({ collectingUntil: 0 });
    }
    return saveState({ checkedAt: new Date(now()).toISOString(), more, limitedOn, ...(gmailCode ? { gmailCode } : {}) });
  }

  async function view(state, available) {
    const held = await heldNow();
    const rows = held.filter((d) => d.data().state !== "done").map((d) => waitingRow(d.id, d.data()));
    rows.sort((a, b) => String(b.receivedAt).localeCompare(String(a.receivedAt)));
    const open = batchesOf(held).filter((b) => !b.whole);
    const on = available && state.on === true;
    return {
      available, on, address: available ? String(state.address || "") : "",
      checkedAt: state.checkedAt || "", gmailCode: state.gmailCode ? { code: state.gmailCode.code, from: state.gmailCode.from || "" } : null, waiting: rows,
      // Still being read: the page asks again until this is false. `reading` counts the big email it is in the middle of.
      more: on && rows.length < WAITING_MAX && (state.more === true || Number(state.collectingUntil) > now()), full: rows.length >= WAITING_MAX,
      reading: open.length ? { read: open.reduce((n, b) => n + b.docs.length, 0), of: open.reduce((n, b) => n + b.of, 0) } : null,
      limited: state.limitedOn === today(), senders: Array.isArray(state.senders) ? state.senders : [],
      turnedDown: (Array.isArray(state.turnedDown) ? state.turnedDown : []).filter((t) => t.n >= 3).map((t) => t.from),
    };
  }

  /** The platform's word on this shop's address, kept in the shop's state; the state alone when it can't be asked. */
  async function synced() {
    try {
      const answer = await platform("status");
      const state = await saveState({ on: answer.on === true, address: String(answer.address || "") });
      return { state, available: answer.available === true };
    } catch (err) {
      if (err.code === "not_connected") return { state: await readState(), available: false };
      const state = await readState();
      return { state, available: Boolean(state.address) };
    }
  }

  const STEP = {
    status: async () => { const { state, available } = await synced(); return view(state, available); },
    start: async (_body, who) => { const a = await platform("start", { by: who }); return view(await saveState({ on: a.on === true, address: String(a.address || "") }), a.available === true); },
    stop: async (_body, who) => { const a = await platform("stop", { by: who }); return view(await saveState({ on: false, address: String(a.address || "") }), a.available === true); },
    newAddress: async (_body, who) => { const a = await platform("newAddress", { by: who }); return view(await saveState({ on: a.on === true, address: String(a.address || ""), gmailCode: null }), a.available === true); },
    check: async () => {
      const state = await readState();
      const recent = state.more !== true && state.checkedAt && now() - Date.parse(state.checkedAt) < CHECK_GAP_MS;
      return view(recent ? state : await collect(), true);
    },
    codeSeen: async () => view(await saveState({ gmailCode: null }), true),
    file: async (body) => {
      const snap = await drafts().doc(body.id).get();
      if (!snap.exists) throw Object.assign(new Error("That receipt is no longer waiting."), { status: 404, code: "gone" });
      const draft = snap.data();
      if (draft.hasFile) {
        const { file } = await platform("file", { id: body.id });
        if (file?.data) return { file };
      }
      const day = String(draft.receivedAt || "").slice(0, 10) || "email";
      return { file: { name: `email-receipt-${day}.pdf`, type: "application/pdf", data: emailPdf(draft).toString("base64") } };
    },
    words: async (body) => {
      const snap = await drafts().doc(body.id).get();
      return { text: snap.exists ? String(snap.data().text || "") : "" };
    },
    read: async (body) => {
      const ref = drafts().doc(body.id), snap = await ref.get();
      if (!snap.exists) throw Object.assign(new Error("That receipt is no longer waiting."), { status: 404, code: "gone" });
      const draft = snap.data();
      const file = draft.hasFile ? (await platform("file", { id: body.id })).file : null;
      const { isReceipt: _isReceipt, ...found } = (await read({ from: draft.from, subject: draft.subject, text: draft.text }, file)) || {};
      // The owner says it is one, so it is no longer left out, whatever the reader thinks.
      await ref.update({ facts: filledFacts(Object.keys(found).length ? found : draft.facts, draft.order), looksLike: true, skip: "" });
      return view(await readState(), true);
    },
    done: async (body) => {
      const ids = new Set(Array.isArray(body.ids) ? body.ids : [body.id]);
      const held = await heldNow();
      const mine = held.filter((d) => ids.has(d.id));
      if (!mine.length) return { done: true };
      for (const d of mine) await d.ref.update({ state: "done" });
      if (body.no === true) await noteTurnedDown(mine.map((d) => addressOf(d.data().from)));
      // An email that couldn't be binned just now stays, hidden, so it isn't collected again, and the next check bins it.
      await binDone(await heldNow()).catch((err) => console.error("receiptInbox: binning failed:", err?.message || err));
      return { done: true };
    },
    sender: async (body) => {
      const from = addressOf(body.from);
      const rule = ["never", "always"].includes(body.rule) ? body.rule : "";
      if (!from) throw Object.assign(new Error("That sender has no email address."), { status: 400, code: "bad_request" });
      const state = await readState();
      const senders = [...(Array.isArray(state.senders) ? state.senders : []).filter((r) => r.from !== from), ...(rule ? [{ from, rule }] : [])].slice(-200);
      const turnedDown = (Array.isArray(state.turnedDown) ? state.turnedDown : []).filter((t) => t.from !== from);
      return view(await saveState({ senders, turnedDown }), true);
    },
  };

  /** Counts what the owner turned down by sender, so after three the page can offer to leave that sender out. */
  async function noteTurnedDown(addresses) {
    const state = await readState();
    const counts = new Map((Array.isArray(state.turnedDown) ? state.turnedDown : []).map((t) => [t.from, Number(t.n) || 0]));
    for (const from of addresses) if (from && !(state.senders || []).some((r) => r.from === from)) counts.set(from, (counts.get(from) || 0) + 1);
    await saveState({ turnedDown: [...counts].slice(-200).map(([from, n]) => ({ from, n })) });
  }

  async function handleReceiptInbox(req, res) {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const step = req.body?.step;
    const ids = step === "done" && Array.isArray(req.body?.ids) ? req.body.ids : [req.body?.id];
    const named = !WITH_ID.has(step) && step !== "done" ? true : ids.length > 0 && ids.length <= DONE_MAX && ids.every((id) => ID.test(String(id || "")));
    if (!STEPS.has(step) || !named) {
      res.status(400).json({ error: "Unknown step.", code: "bad_request" });
      return;
    }
    if (!url) {
      res.json({ available: false, on: false, address: "", checkedAt: "", gmailCode: null, waiting: [] });
      return;
    }
    try {
      res.json(await STEP[step](req.body, String(admin.email || "")));
    } catch (err) {
      if (!err.code) console.error("receiptInbox failed:", err?.message || err);
      res.status(err.status || 500).json({ error: err.code ? err.message : "That didn't work just now. Try again in a minute.", code: err.code || "failed" });
    }
  }

  /** The 15-minute look, for a shop that has receipts by email on. One shop's failure is logged, never thrown. */
  async function sweepReceiptInbox() {
    if (!url) return { ran: false };
    try {
      if ((await readState()).on !== true) return { ran: false };
      await collect({ within: SWEEP_MS });
      return { ran: true };
    } catch (err) {
      console.error("receiptInboxSweep:", err?.message || err);
      return { ran: false, error: String(err?.message || err) };
    }
  }

  return { handleReceiptInbox, sweepReceiptInbox, collect };
}

module.exports = { receiptInboxActions, waitingRow, saidTotal, STEPS };
