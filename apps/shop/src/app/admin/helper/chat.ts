import { useSyncExternalStore } from "react";
import { shopActionsApi, type HelperChange, type HelperJob, type HelperJobOp, type HelperNotice } from "../shopHelper";
import { askAi } from "../aiWriter";
import { helperData } from "./data";
import { fileData, MAX_PHOTOS, PRODUCT_TYPES_FOR_AI, photoStart, smallImage, type PhotoRead, type PhotoReview } from "./photos";
import { matchLines, type StockLine } from "./slip";

// One conversation, shared by the Helper tab and the pop-up. It is kept while the admin is open. Words go to
// "shopActions" (functions/shopActions.js): it answers with a few words or a change, and nothing changes until "apply".

export type ProductCard = { prefill: Record<string, any>; review: PhotoReview };
export type StockCard = { supplier: string; number: string; date: string; total: string; currency: string; lines: StockLine[]; status: "proposed" | "done" | "undone" | "dismissed"; problems: string[]; added?: StockLine[] };
export type ReplyCard = { messageId: string; name: string; theirs: string; draft: string; sent?: boolean };
export type HelperMessage = {
  id: number; from: "you" | "helper"; text?: string; photos?: string[]; change?: HelperChange; job?: HelperJob; product?: ProductCard; stock?: StockCard; reply?: ReplyCard;
  busy?: "apply" | "undo" | "dismiss" | "send" | HelperJobOp; error?: string;
};

let messages: HelperMessage[] = [];
let thinking = false;
let next = 1;
let notices: HelperNotice[] = [];
let askedNotices = false;
let snapshot = { messages, thinking, notices };
const listeners = new Set<() => void>();
const emit = () => { snapshot = { messages, thinking, notices }; listeners.forEach((l) => l()); };
const add = (message: Omit<HelperMessage, "id">) => { messages = [...messages, { ...message, id: next++ }]; emit(); };
const patch = (id: number, part: Partial<HelperMessage>) => { messages = messages.map((m) => (m.id === id ? { ...m, ...part } : m)); emit(); };
const messageOf = (error: unknown) => (error instanceof Error ? error.message : "That didn't work. Try again in a minute.");

/** Forgets the conversation (tests, and signing out). */
export function resetChat() { messages = []; thinking = false; notices = []; askedNotices = false; emit(); }

/** A job still to watch: under way, or one that handed a step back in the last week. */
const open = (job: HelperJob) => job.status === "running" || job.steps.some((s) => s.status === "needs-you" && Date.now() - Date.parse(s.on) < 7 * 86400000);

/** What needs the owner and the jobs under way, read once. The greeting stands alone when they can't be read. */
export function readNotices() {
  if (askedNotices) return;
  askedNotices = true;
  void shopActionsApi.call({ op: "notices" }).then((r) => { notices = r.items || []; emit(); }, () => {});
  void shopActionsApi.call({ op: "jobs" }).then((r) => { for (const job of (r.jobs || []).filter(open)) add({ from: "helper", job }); }, () => {});
}

const drop = (id: string) => { notices = notices.filter((n) => n.id !== id); emit(); };
export function skipNotice(id: string) { drop(id); void shopActionsApi.call({ op: "skip", id }).catch(() => {}); }

/** Shows the change a morning item has ready, as the same card an ask gives. */
export function prepareNotice(notice: HelperNotice) {
  return job({ text: `${notice.prepareLabel || "Show me"}: ${notice.title}` }, async () => {
    const reply = await shopActionsApi.call({ op: "propose", request: notice.prepare });
    drop(notice.id);
    return { text: reply.say || "", change: reply.change };
  });
}

export async function say(words: string) {
  const text = words.trim();
  if (!text || thinking) return;
  add({ from: "you", text });
  thinking = true; emit();
  try {
    const reply = await shopActionsApi.call({ op: "ask", words: text });
    thinking = false;
    add({ from: "helper", text: reply.say || (reply.change || reply.job ? "" : "I couldn't turn that into a change. Try naming the product and what should change."), change: reply.change, job: reply.job });
  } catch (error) { thinking = false; add({ from: "helper", error: messageOf(error) }); }
}

/** Yes, Not now or Undo on a change. The card follows the server's answer. */
export async function settle(id: number, op: "apply" | "undo" | "dismiss") {
  const message = messages.find((m) => m.id === id);
  if (!message?.change || message.busy) return;
  patch(id, { busy: op, error: "" });
  try {
    const reply = await shopActionsApi.call({ op, id: message.change.id });
    patch(id, { busy: undefined, change: reply.change || message.change });
  } catch (error) { patch(id, { busy: undefined, error: messageOf(error) }); }
}

/** Yes, Not now, Stop or Undo on a job of several changes. */
export async function settleJob(id: number, op: HelperJobOp) {
  const message = messages.find((m) => m.id === id);
  if (!message?.job || message.busy) return;
  patch(id, { busy: op, error: "" });
  try {
    const reply = await shopActionsApi.call({ op, id: message.job.id });
    patch(id, { busy: undefined, job: reply.job || message.job });
  } catch (error) { patch(id, { busy: undefined, error: messageOf(error) }); }
}

/** One job: the owner's line, the dots while it is worked out, then the answer or what went wrong. */
async function job(you: Omit<HelperMessage, "id" | "from">, work: () => Promise<Omit<HelperMessage, "id" | "from">>) {
  if (thinking) return;
  add({ from: "you", ...you });
  thinking = true; emit();
  try { const reply = await work(); thinking = false; add({ from: "helper", ...reply }); }
  catch (error) { thinking = false; add({ from: "helper", error: messageOf(error) }); }
}

/** A new product from one to four photos. The photos are kept in the shop only when a draft comes of them. */
export function addPhotos(files: File[]) {
  const chosen = files.filter((f) => f.type.startsWith("image/")).slice(0, MAX_PHOTOS);
  if (!chosen.length) return Promise.resolve();
  return job({ text: "Add a product from these photos", photos: chosen.map((f) => URL.createObjectURL(f)) }, async () => {
    const photos = await Promise.all(chosen.map(smallImage));
    const read = (await askAi("productFromPhotos", { kind: "product", photos, types: PRODUCT_TYPES_FOR_AI() })) as unknown as PhotoRead;
    if (!read.title) return { text: "I couldn't tell what this is. A brighter photo with only the product in it usually works." };
    const urls: string[] = [];
    for (const file of chosen) urls.push(await helperData.upload(file));
    return { text: "I filled in a draft from your photos. It isn't saved or in your shop until you say so.", product: photoStart(read, urls) };
  });
}

export function readSlip(file: File) {
  const photo = file.type.startsWith("image/") ? [URL.createObjectURL(file)] : undefined;
  return job({ text: "Read this packing slip", photos: photo }, async () => {
    const read = (await askAi("slipRead", await fileData(file))) as Record<string, any>;
    if (!read.lines?.length) return { text: "I couldn't find any items on that. Try a straight, well lit photo of the whole page." };
    const lines = matchLines(read.lines, await helperData.products());
    return { text: "I read the slip. Check the numbers against the box.", stock: { supplier: read.supplier || "", number: read.number || "", date: read.date || "", total: read.total || "", currency: read.currency || "", lines, status: "proposed" as const, problems: [] } };
  });
}

/** Add the delivery to stock and keep the bill, or take the stock back out. */
export async function settleStock(id: number, op: "apply" | "undo" | "dismiss") {
  const message = messages.find((m) => m.id === id);
  const card = message?.stock;
  if (!card || message.busy) return;
  if (op === "dismiss") { patch(id, { stock: { ...card, status: "dismissed" } }); return; }
  patch(id, { busy: op, error: "" });
  const problems: string[] = [];
  const added: StockLine[] = [];
  const todo = op === "apply" ? card.lines.filter((l) => l.bookId) : card.added || [];
  for (const line of todo) {
    try {
      const result = await helperData.adjust(line.bookId!, line.variantId ?? null, { kind: "delta", delta: op === "apply" ? line.qty : -line.qty },
        { reason: op === "apply" ? "Received" : "Undo", title: line.title, edition: line.edition });
      if (result.ok) added.push(line);
      else problems.push(`${line.title}: ${result.reason === "linked" ? "counted in the stockroom, so add it there" : "not changed"}`);
    } catch (error) { problems.push(`${line.title}: ${messageOf(error)}`); }
  }
  if (op === "apply" && card.total && helperData.keepsBills()) {
    try { await helperData.addBill({ supplier: card.supplier, ref: card.number, amount: Number(card.total), currency: card.currency, date: card.date }, `helper-${Date.now()}`); }
    catch (error) { problems.push(messageOf(error)); }
  }
  patch(id, { busy: undefined, stock: { ...card, status: op === "apply" ? "done" : "undone", added, problems } });
}

/** A reply to the newest message waiting. The customer's words go only to the part that writes, which can change nothing. */
export function draftReply() {
  return job({ text: "Reply to the newest message" }, async () => {
    const waiting = (await helperData.messages()).find((m) => m.status === "new" || m.status === "emailed" || m.status === "read");
    if (!waiting) return { text: "No messages are waiting for a reply." };
    const answer = await askAi("messageReply", { from: waiting.name, subject: waiting.subject || "", message: waiting.message });
    return { text: `Here's a reply for ${waiting.name}. Change anything you like.`, reply: { messageId: waiting.id, name: waiting.name, theirs: waiting.message, draft: String(answer.reply || "") } };
  });
}

export async function sendReply(id: number, body: string) {
  const message = messages.find((m) => m.id === id);
  if (!message?.reply || message.busy || message.reply.sent) return;
  patch(id, { busy: "send", error: "" });
  try {
    await helperData.reply(message.reply.messageId, body);
    patch(id, { busy: undefined, reply: { ...message.reply, draft: body, sent: true } });
  } catch (error) { patch(id, { busy: undefined, error: messageOf(error) }); }
}

export function useChat() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => snapshot, () => snapshot);
}
