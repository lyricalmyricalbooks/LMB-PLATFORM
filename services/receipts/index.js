// Receipts by email (beta, 12 November 2026). A shop owner forwards receipts to the shop's own address; they wait in
// the shop admin (Bookkeeping › Receipts) until the owner checks each one and adds it as an expense.
//
// The platform's part is small: it gives each shop its address and hands that shop the mail sent to it. The shop's own
// server (apps/shop/functions/receiptInbox.js) asks through the shop door below, reads each email, and keeps what is
// waiting in the shop's own folder. Nothing is kept here but the address, on the shop's registry row:
//
//   receiptMail: { code, on, startedAt, stoppedAt?, day, handed }
//
// The address is `receipts+<shopId>.<code>@<platform domain>`: a plus-address of Colophon's own mailbox, so there is
// no mailbox per shop. `code` is 8 random letters, so the address can't be guessed from the shop's name; "new address"
// makes another and the old one stops at once.
//
// The wall between shops: a message is handed to a shop only when the message's own headers name that shop's current
// address (`mine`), whatever the mailbox's search returned. `file` and `done` check the same before touching one.
//
// Off until RECEIPT_MAIL=on (Julian's steps: server/README.md, "Receipts by email").
//
// The shop door: POST /api/receipts/shop, `X-Shop-Id` + `Authorization: Bearer <service key>`, body { op, args }.
//
//   receipts.status                    { available, on, address }
//   receipts.start    { by }           { available, on: true, address }     makes the address the first time
//   receipts.stop     { by }           { available, on: false, address }    the address is kept for a later start
//   receipts.newAddress { by }         { available, on, address }           the old address stops
//   receipts.pull     { have: [id], split }  { emails: [{ id, from, subject, receivedAt, text, file?, confirm?, batch?,
//                                                     skip?, order?, link?, drive?, missed? }], more, limited }
//   receipts.file     { id }           { file: { name, type, data } | null }
//   receipts.done     { ids: [id] }    { done: n }                          each message is binned
//
// One email can hold many receipts (mailbox.js `readAll`). Each is handed over as its own, with an id of
// `<message id>_<n>` and `batch: { id, of }`. The shop says in `have` which it holds, and the message's own id once it
// holds them all. `done` takes the message's own id: a message is binned whole, when the shop is through with it. Only a shop that asks with `split: true` gets them apart.
import { randomInt } from "node:crypto";
import { serviceKeyMatches } from "../email/http.js";
import { mailAccount } from "../email/index.js";
import { metadataToken } from "../../server/metadata.js";
import { platformSettings } from "../settings.js";
import { SignupError } from "../../signup/signup.js";
import { FILE_MAX_BYTES, forwardingConfirmation, receiptMailbox } from "./mailbox.js";
import { skipReason } from "./signals.js";

/** Letters and digits that can't be mistaken for each other when read aloud or typed. */
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const CODE = /^[a-z2-9]{8}$/;
const ID = /^[A-Za-z0-9_-]{6,64}$/;
/** Emails handed over in one call (each may carry a file), and a shop's most in one day. */
export const PULL_BATCH = 3;
export const DAILY_LIMIT = 150;
const HAVE_MAX = 2000;
/** The message a receipt came in: Gmail's own ids never hold a "_<number>" ending. */
const messageOf = (id) => String(id ?? "").replace(/_\d{1,3}$/, "");

/** The Launch page's line (control-room/platformControls.js): a setting, not a secret. */
export const RECEIPT_MAIL_SETTING = Object.freeze({ env: "RECEIPT_MAIL", value: "on" });
export const hasReceiptMail = (env = {}) => String(env.RECEIPT_MAIL ?? "").trim().toLowerCase() === "on" && Boolean(mailAccount(env));
export const newCode = (random = randomInt) => Array.from({ length: 8 }, () => ALPHABET[random(ALPHABET.length)]).join("");

/** A shop's receipts address, or "" before it has one. Pure. */
export function receiptAddress(base, shopId, code) {
  const [name, domain] = String(base ?? "").toLowerCase().split("@");
  return name && domain && CODE.test(code ?? "") ? `${name}+${shopId}.${code}@${domain}` : "";
}

// Papers that come with a receipt and aren't one, in English and French. An invoice and a receipt side by side are the
// two papers of one payment (card companies send both), so only a second of the same kind is another cost.
const plain = (name) => String(name ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ");
const BESIDE = /\b(terms|conditions|termes|cgv|policy|politique|warranty|garantie|manual|guide|instructions?|brochure|catalogu?e|flyer|returns?|retours?|packing|bordereau|waybill|label|etiquette|certificate|certificat|quote|quotation|devis|w9)\b/;
const kindOf = (name) => (/\b(receipt|recu)/.test(plain(name)) ? "receipt" : /\b(invoice|facture|bill)/.test(plain(name)) ? "invoice" : "");

/** The other PDFs that may be costs of their own, beside the one kept. Pure. */
export function extraReceipts(files = [], kept = null) {
  if (kept?.type !== "application/pdf") return [];
  const one = kindOf(kept.name);
  const rest = files.filter((f) => f.type === "application/pdf" && !(f.size > FILE_MAX_BYTES) && !BESIDE.test(plain(f.name)));
  const at = rest.findIndex((f) => f.name === kept.name);
  if (at >= 0) rest.splice(at, 1);
  // The kept one's other half, once: two invoices with a receipt each are still two costs.
  const half = one ? rest.findIndex((f) => kindOf(f.name) && kindOf(f.name) !== one) : -1;
  if (half >= 0) rest.splice(half, 1);
  return one && rest.some((f) => kindOf(f.name) === one) ? rest.filter((f) => !kindOf(f.name) || kindOf(f.name) === one) : rest;
}

/** The file worth keeping as the receipt: a PDF first, else the largest photo (a logo in a signature is small). One too big to keep never hides one that fits. Pure. */
export function bestFile(files = []) {
  const fits = files.filter((f) => !(f.size > FILE_MAX_BYTES));
  const pdfs = fits.filter((f) => f.type === "application/pdf");
  if (pdfs.length) return pdfs.find((f) => !BESIDE.test(plain(f.name))) ?? pdfs[0];
  const photos = fits.filter((f) => f.size >= 20_000).sort((a, b) => b.size - a.size);
  return photos[0] ?? null;
}

/**
 * The files a shop can't have, so the owner hears about them: [{ name, why: "big" | "type" | "more" }]. More is a second PDF that may be another cost. One of a kind we can't
 * open isn't mentioned beside a PDF, which is the receipt then; a photo kept may only be a logo. Pure.
 */
export function missedFiles({ files = [], unreadable = [] }, kept = null) {
  const missed = [
    ...files.filter((f) => f.size > FILE_MAX_BYTES).map((f) => ({ name: f.name, why: "big" })),
    ...(kept?.type === "application/pdf" ? [] : unreadable.map((f) => ({ name: f.name, why: "type" }))),
    ...extraReceipts(files, kept).map((f) => ({ name: f.name, why: "more" })),
  ];
  return missed.slice(0, 5).map((f) => ({ ...f, name: String(f.name).slice(0, 120) }));
}

// `offered` (optional): async (row) => whether the control room's "Receipts by email" rollout covers this shop
// (services/featureRollout.js). A shop outside it sees it as not open yet; one that already has it on keeps it.
export function createReceiptMail({ env = process.env, fetch = globalThis.fetch, token = null, registry, auditLog = null, mailbox = null, offered = null, random = randomInt, now = () => new Date() } = {}) {
  if (!registry?.getShop || !registry?.updateShop) throw new Error("Receipts by email needs the shop registry");
  const settings = platformSettings(env);
  const available = hasReceiptMail(env);
  let reader = mailbox;
  const box = () => (reader ??= receiptMailbox({ fetch, token: token ?? metadataToken({ fetch }), account: mailAccount(env), mailbox: settings.senderEmail }));
  const addressOf = (shopId, state) => receiptAddress(settings.receiptsEmail, shopId, state?.code);
  const view = (shopId, state) => ({ available, on: available && state?.on === true, address: available ? addressOf(shopId, state) : "" });

  async function record(shopId, kind, by) {
    const at = now().toISOString();
    const entry = { id: `${at}-${kind}`, kind, at, ...(by ? { by: String(by).slice(0, 200) } : {}) };
    try { if (auditLog && (await auditLog.ready(shopId))) await auditLog.write(shopId, entry.id, entry); }
    catch (error) { console.error(`receipts: the audit log entry for ${shopId} wasn't written: ${error?.message ?? error}`); }
  }
  const needOn = () => { if (!available) throw new SignupError(409, "Receipts by email isn't open yet."); };
  const stateOf = async (shopId) => (await registry.getShop(shopId))?.receiptMail ?? null;
  /** The message a receipt came in and every email inside it, only when the message's own headers name this shop's current address. */
  async function mine(shopId, state, id) {
    const address = addressOf(shopId, state);
    if (!address || !ID.test(String(id ?? ""))) return null;
    let found;
    try { found = await box().readAll(messageOf(id)); } catch (error) { if (error.status === 404) return null; throw error; }
    return found.message.addressedTo.includes(address) ? found : null;
  }

  const OPS = {
    "receipts.status": async (shopId) => view(shopId, await stateOf(shopId)),
    // Safe to run twice: a shop that already has an address keeps it.
    "receipts.start": async (shopId, args) => {
      needOn();
      const state = await stateOf(shopId);
      if (state?.on === true && CODE.test(state.code ?? "")) return view(shopId, state);
      const next = { ...(state ?? {}), code: CODE.test(state?.code ?? "") ? state.code : newCode(random), on: true, startedAt: now().toISOString() };
      await registry.updateShop(shopId, { receiptMail: next });
      await record(shopId, "receipt-mail-on", args.by);
      return view(shopId, next);
    },
    "receipts.stop": async (shopId, args) => {
      const state = await stateOf(shopId);
      if (state?.on !== true) return view(shopId, state);
      const next = { ...state, on: false, stoppedAt: now().toISOString() };
      await registry.updateShop(shopId, { receiptMail: next });
      await record(shopId, "receipt-mail-off", args.by);
      return view(shopId, next);
    },
    "receipts.newAddress": async (shopId, args) => {
      needOn();
      const state = await stateOf(shopId);
      const next = { ...(state ?? {}), code: newCode(random), on: true, startedAt: state?.startedAt ?? now().toISOString() };
      await registry.updateShop(shopId, { receiptMail: next });
      await record(shopId, "receipt-mail-new-address", args.by);
      return view(shopId, next);
    },
    "receipts.pull": async (shopId, args) => {
      needOn();
      const state = await stateOf(shopId);
      if (state?.on !== true) return { emails: [], more: false, limited: false };
      const have = new Set(Array.isArray(args.have) ? args.have.filter((id) => typeof id === "string").slice(0, HAVE_MAX) : []);
      const day = now().toISOString().slice(0, 10);
      let handed = state.day === day ? Number(state.handed) || 0 : 0;
      const fresh = (await box().find(addressOf(shopId, state), 400)).filter((id) => !have.has(id));
      const emails = [];
      let more = false;
      for (const id of fresh) {
        if (more || emails.length >= PULL_BATCH || handed >= DAILY_LIMIT) { more = true; break; }
        const found = await mine(shopId, state, id);
        if (!found) continue;
        // A shop not updated yet doesn't say it can take a message apart, so it still gets each message as one.
        const parts = args.split === true ? found.emails : [found.message];
        const batch = parts[0]?.id === id ? null : { id, of: parts.length };
        for (const email of parts) {
          if (have.has(email.id)) continue;
          if (emails.length >= PULL_BATCH || handed >= DAILY_LIMIT) { more = true; break; }
          const confirm = batch ? null : forwardingConfirmation(email);
          const chosen = confirm ? null : bestFile(email.files);
          const file = chosen ? await box().file(id, chosen) : null;
          const missed = confirm ? [] : missedFiles(email, file);
          const skip = confirm ? "" : skipReason({ subject: email.subject, text: email.text, hasFile: Boolean(file), total: email.order?.total });
          emails.push({
            id: email.id, from: email.from, subject: email.subject, receivedAt: email.receivedAt, text: email.text, ...(batch ? { batch } : {}),
            ...(file ? { file } : {}), ...(confirm ? { confirm } : {}), ...(skip ? { skip } : {}),
            ...(email.order ? { order: email.order } : {}), ...(email.link && !file ? { link: email.link } : {}), ...(email.drive && !file ? { drive: true } : {}),
            ...(missed.length ? { missed } : {}),
          });
          handed += 1;
        }
      }
      // Opening emails takes a while: read the row again, so a stop or a new address made meanwhile stands.
      if (emails.length) await registry.updateShop(shopId, { receiptMail: { ...(await stateOf(shopId) ?? state), day, handed } });
      const limited = more && handed >= DAILY_LIMIT;
      return { emails, more: more && !limited, limited };
    },
    "receipts.file": async (shopId, args) => {
      needOn();
      const found = await mine(shopId, await stateOf(shopId), args.id);
      const email = [found?.message, ...(found?.emails ?? [])].find((e) => e?.id === args.id);
      if (!email) throw new SignupError(404, "That email is no longer in the receipts mailbox.");
      const chosen = bestFile(email.files);
      return { file: chosen ? await box().file(messageOf(email.id), chosen) : null };
    },
    "receipts.done": async (shopId, args) => {
      needOn();
      const state = await stateOf(shopId);
      let done = 0;
      for (const id of Array.isArray(args.ids) ? args.ids.slice(0, 50) : []) {
        // A receipt from inside a message never bins the others that came with it.
        if (messageOf(id) !== id) continue;
        if (!(await mine(shopId, state, id))) continue;
        await box().bin(id);
        done += 1;
      }
      return { done };
    },
  };

  const header = (headers, name) => {
    const found = Object.entries(headers ?? {}).find(([key]) => key.toLowerCase() === name);
    return typeof found?.[1] === "string" ? found[1] : "";
  };

  return {
    available,
    /** For the control room: whether a shop has it on, its address and since when. */
    async forShop(shopId) {
      const state = await stateOf(shopId);
      return { ...view(shopId, state), startedAt: state?.startedAt ?? "", stoppedAt: state?.stoppedAt ?? "" };
    },
    async shopCall(request = {}) {
      const shopId = header(request.headers, "x-shop-id");
      const row = shopId ? await registry.getShop(shopId) : null;
      // One answer for "no such shop" and "wrong key", so the door can't be used to find shop ids.
      if (!row || !serviceKeyMatches(header(request.headers, "authorization").replace(/^Bearer\s+/i, ""), row.serviceKeyHash)) {
        throw new SignupError(401, "This shop can't reach its receipts.");
      }
      if (row.status === "abandoned") throw new SignupError(403, "This shop is closed.");
      const body = request.body && typeof request.body === "object" ? request.body : {};
      const op = Object.hasOwn(OPS, body.op) ? OPS[body.op] : null;
      if (!op) throw new SignupError(400, "Unknown call.");
      const args = body.args && typeof body.args === "object" && !Array.isArray(body.args) ? body.args : {};
      if (available && offered && row.receiptMail?.on !== true && (await offered(row)) !== true) {
        if (body.op === "receipts.status") return { available: false, on: false, address: "" };
        throw new SignupError(409, "Receipts by email isn't open yet.");
      }
      return op(shopId, args);
    },
  };
}

export function receiptShopDoorRoutes(receipts) {
  return { "POST /api/receipts/shop": async (request) => receipts.shopCall(request) };
}
