import { useSyncExternalStore } from "react";
import { shopActionsApi, type HelperFinish, type HelperOpen, type HelperChange, type HelperJob, type HelperJobOp, type HelperLine, type HelperNotice, type HelperRule } from "../shopHelper";
import { bestReport, bookedReport, codesReport, goalsReport, leftReport, linkPageReport, named, needsReport, onSaleReport, priceReport, quickAsk, reportSaid, rulesReport, salesReport, soldOutReport, waitingYesReport } from "./quickAsks";
import { PLAYBOOKS, matchPlaybook, runPlaybook, type PlaybookId } from "./playbooks";
import { clearChatStore, deleteThread, loadShortcuts, loadThreads, removeShortcut, saveShortcut, upsertThread, type OwnerShortcut, type SavedThread } from "./chatStore";
import { askAi, bookAiInput, photoAiUrl, runPool } from "../aiWriter";
import { needsDescribing } from "../photoStartAlt";
import { designPhotos, pagePhotos } from "./sitePhotos";
import { helperData } from "./data";
import { FINISHERS, type FinishCheck } from "./finish";
import { afterChange, afterFinish, MOST_STEPS, type NextStep, type Offer } from "./nextSteps";
import { MAX_PHOTOS, type PhotoReview } from "./photos";
import type { StockChoice, StockLine } from "./slip";
import { fileAnswer, photosAnswer, priceListAnswer, slipAnswer, type FileCard, type FileKind } from "./filesIn";
import { heldFile } from "./heldFiles";
import type { HelpEntry } from "../helpAnswers";
import { ordersReport, restockReport, salePlan, weekReport, type Report, type ReportDoes } from "./reports";
import type { SiteEdit } from "../studio/helperEdits";
import { linksReport, postIdeasReport, searchWeekReport, whyNotReport } from "./searchReports";
import { directions, pageNamed, thingAsked, thingFound, whereToDo, type Around, type Directions } from "./goTo";
import { orderByNumber } from "../searchActions";
import { matches } from "./stockroomFind";
import { forwards } from "../../../shared/missedPages";
import { introPicks } from "../../../shared/collectionIntros";
import { indexPages } from "../googleIndex";
import { insideCollection, SEARCH_WORDS_CHANGED, seoItem, seoKey, seoPlan, seoReport } from "./seo";

// One conversation, shared by the Helper tab and the pop-up. It is kept in this browser tab, over reloads. Words go to
// "shopActions" (functions/shopActions.js): it answers with a few words or a change, and nothing changes until "apply".

export type ProductCard = { prefill: Record<string, any>; review: PhotoReview };
export type StockCard = { supplier: string; number: string; date: string; total: string; currency: string; lines: StockLine[]; status: "proposed" | "done" | "undone" | "dismissed" | "interrupted"; problems: string[]; added?: StockLine[]; choices?: StockChoice[] };
export type ReplyCard = { messageId: string; name: string; theirs: string; draft: string; sent?: boolean };
export type Waiting = { id: string; name: string; subject?: string; message: string };
/** A writing button's job: what the chat says was asked, and how to write it. `use` puts it on the page and gives back
 *  an undo, or null when that page has been left. */
export type WriteJob = { ask: string; draft: () => Promise<{ lines: { label: string; text: string }[]; use: () => (() => void) | null }> };
export type WriteCard = { job: WriteJob; lines: { label: string; text: string }[]; use: () => (() => void) | null; undo?: () => void; status: "proposed" | "used" | "undone" | "dismissed" | "gone" };
export type RememberCard = { rules: HelperRule[]; status: "proposed" | "done" | "undone" | "dismissed"; ids?: string[] };
/** Website changes shown on the page beside the chat (studio/StudioHelper.tsx): in nobody's draft until they are kept. */
export type SiteCard = { edits: SiteEdit[]; status: "waiting" | "kept" | "back" | "replaced" };
export type HelperMessage = {
  id: number; from: "you" | "helper"; text?: string; photos?: string[]; change?: HelperChange; /** New Google words: the pages left out and the owner's own words (searchReview.tsx). */ review?: { off: string[]; own: Record<string, string> }; job?: HelperJob; remember?: RememberCard; product?: ProductCard; stock?: StockCard; reply?: ReplyCard;
  site?: SiteCard; /** The question before the design goes live. */ publish?: "asked" | "no" | "look" | "done";
  waiting?: Waiting[]; write?: WriteCard; report?: Report;
  /** A how-to question answered from the help articles, with the words asked. */
  help?: { entry: HelpEntry; words: string };
  /** The file it came from, or one still to be sorted (filesIn.ts). */
  file?: FileCard;
  /** Filled in for the owner to finish on its own page. */
  open?: HelperOpen;
  /** What is left for the owner to finish after the change above (a project's last steps). */
  finish?: HelperOpen[];
  /** Answered from the shop's records with no AI (quickAsks.ts): the words, for asking the AI after all. */
  quick?: string;
  /** What usually comes after the job above, until it is pressed or the job is undone (nextSteps.ts). */
  next?: NextStep[];
  /** What it looked at for the answer. */
  looked?: string[];
  /** What was asked, on an answer the AI gave: the owner can say it was wrong. */
  asked?: string; miss?: "open" | "sending" | "sent"; missError?: string;
  busy?: "apply" | "undo" | "dismiss" | "send" | HelperJobOp; error?: string; /** What was asked when it failed, to ask again. */ retry?: string;
};

let messages: HelperMessage[] = [];
let thinking = false;
let next = 1;
let notices: HelperNotice[] = [];
let askedNotices = false;
let wantsOpen = false;
/** A list being checked line by line in its own window, and the card it was opened from. */
export type Importing = { file: File; kind: FileKind; from?: number };
let importing: Importing | null = null;
/** Words typed somewhere else (the Help page), waiting for the chat to open and ask them. */
let pending = "";
/** Finds the help article for a question (helper/howTo.ts); `loose` is the second try when the server has nothing. */
export type FindHelp = (words: string, loose?: boolean) => HelpEntry | null;
let owner: string | null = null;
let threadId = "";
let threads: SavedThread[] = [];
let shortcuts: OwnerShortcut[] = [];
let snapshot: { messages: HelperMessage[]; thinking: boolean; notices: HelperNotice[]; wantsOpen: boolean; importing: Importing | null; threadId: string; threads: SavedThread[]; shortcuts: OwnerShortcut[] } = { messages, thinking, notices, wantsOpen, importing, threadId, threads, shortcuts };
const listeners = new Set<() => void>();
const KEPT = "colophon-helper-chat";
const KEPT_MESSAGES = 30;
const makeThreadId = () => `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
const emit = () => { keep(); snapshot = { messages, thinking, notices, wantsOpen, importing, threadId, threads, shortcuts }; listeners.forEach((l) => l()); };

/** Photos (they die with the page) and writing jobs (their page is gone) aren't kept. */
function keep() {
  if (owner === null) return;
  const kept = messages.slice(-KEPT_MESSAGES).map(({ photos: _photos, write, ...m }) => (write ? { ...m, text: `${m.text || ""} ${write.status === "used" ? "You used it." : "That page was reloaded, so ask again from it."}`.trim() } : m));
  try { sessionStorage.setItem(KEPT, JSON.stringify({ owner, threadId, messages: kept })); } catch { /* Full or blocked: the chat just isn't kept. */ }
  if (owner && messages.length > 0) {
    if (!threadId) threadId = makeThreadId();
    threads = upsertThread(owner, { id: threadId, messages });
  }
}

const UNSURE = "This was interrupted, so I can’t say if it went through. Look on its page before you do it again.";
/** Something cut off halfway says so, rather than offering to do it twice. */
function settled({ busy, ...m }: HelperMessage): HelperMessage {
  const cut = (o: HelperOpen): HelperOpen => (o.finish?.busy ? { ...o, finish: { ...o.finish, busy: undefined, status: "unsure", said: UNSURE } } : o);
  if (m.open) m = { ...m, open: cut(m.open) };
  if (m.finish) m = { ...m, finish: m.finish.map(cut) };
  if (m.miss === "sending") m = { ...m, miss: undefined };
  if (busy && m.stock && busy !== "dismiss") return { ...m, stock: { ...m.stock, status: "interrupted" } };
  if (busy === "send") return { ...m, error: "This was interrupted. Check Messages before sending it again." };
  return m;
}

function restore() {
  const who = helperData.who();
  if (who === owner) return;
  owner = who;
  threads = loadThreads(who);
  shortcuts = loadShortcuts(who);
  let kept: HelperMessage[] = [];
  let savedId = "";
  if (typeof sessionStorage !== "undefined") {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEPT) || "null");
      if (saved?.owner === who && Array.isArray(saved.messages)) {
        kept = saved.messages.map(settled);
        if (typeof saved.threadId === "string") savedId = saved.threadId;
      }
    } catch { /* Unreadable: start again. */ }
  }
  threadId = savedId || makeThreadId();
  messages = kept;
  next = Math.max(0, ...kept.map((m) => m.id)) + 1;
  notices = []; askedNotices = false; thinking = false; seoWritten = new Set();
  emit();
}
const add = (message: Omit<HelperMessage, "id">) => { restore(); messages = [...messages, { ...message, id: next++ }]; emit(); };
const patch = (id: number, part: Partial<HelperMessage>) => { messages = messages.map((m) => (m.id === id ? { ...m, ...part } : m)); emit(); };
const messageOf = (error: unknown) => (error instanceof Error ? error.message : "That didn't work. Try again in a minute.");

/** Forgets what is in memory (tests; `kept` too forgets the saved copy). */
export function resetChat(kept = true) {
  const currentOwner = owner || helperData.who();
  seoWritten = new Set();
  messages = []; thinking = false; notices = []; askedNotices = false; wantsOpen = false; importing = null; pending = ""; owner = null;
  threadId = ""; threads = []; shortcuts = [];
  if (kept) {
    if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(KEPT);
    clearChatStore(currentOwner);
  }
  emit();
}

/** Starts a fresh empty thread while keeping saved past chats intact. */
export function newThread() {
  restore();
  seoWritten = new Set();
  messages = []; thinking = false; threadId = makeThreadId();
  if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(KEPT);
  emit();
}

/** Opens one of the saved threads in the active chat. */
export function openThread(id: string) {
  restore();
  const found = threads.find((t) => t.id === id);
  if (!found) return;
  seoWritten = new Set();
  threadId = found.id;
  messages = found.messages.map(settled);
  next = Math.max(0, ...messages.map((m) => m.id)) + 1;
  thinking = false;
  emit();
}

/** Deletes a saved thread; if it is currently open, switches to a fresh empty thread. */
export function removeThread(id: string) {
  restore();
  if (!owner) return;
  threads = deleteThread(owner, id);
  if (id === threadId) {
    seoWritten = new Set();
    messages = []; thinking = false; threadId = makeThreadId();
    if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(KEPT);
  }
  emit();
}

export function saveOwnerShortcut(label: string, prompt: string) {
  restore();
  if (!owner) return;
  shortcuts = saveShortcut(owner, { label, prompt });
  emit();
}

export function removeOwnerShortcut(id: string) {
  restore();
  if (!owner) return;
  shortcuts = removeShortcut(owner, id);
  emit();
}

/** A job still to watch: under way, or one that handed a step back in the last week. */
const open = (job: HelperJob) => job.status === "running" || job.steps.some((s) => s.status === "needs-you" && Date.now() - Date.parse(s.on) < 7 * 86400000);

/** What needs the owner and the jobs under way, read once. The greeting stands alone when they can't be read. */
export function readNotices() {
  restore();
  if (askedNotices) return;
  askedNotices = true;
  void shopActionsApi.call({ op: "notices" }).then((r) => { notices = r.items || []; emit(); }, () => {});
  // A job already in the kept chat is brought up to date where it is; one under way that isn't there is added.
  void shopActionsApi.call({ op: "jobs" }).then((r) => {
    for (const job of r.jobs || []) {
      const shown = messages.find((m) => m.job?.id === job.id);
      if (shown) patch(shown.id, { job });
      else if (open(job)) add({ from: "helper", job });
    }
  }, () => {});
}

const drop = (id: string) => { notices = notices.filter((n) => n.id !== id); emit(); };
export function skipNotice(id: string) { drop(id); void shopActionsApi.call({ op: "skip", id }).catch(() => {}); }

/** Shows the change a morning item has ready, as the same card an ask gives. */
export function prepareNotice(notice: HelperNotice) {
  if (notice.remember) { drop(notice.id); add({ from: "helper", remember: { rules: notice.remember, status: "proposed" } }); return Promise.resolve(); }
  if (notice.asks) { skipNotice(notice.id); return ask(notice.asks, undefined, true); }
  if (notice.report) { skipNotice(notice.id); return showReport(notice.report); }
  return job({ text: `${notice.prepareLabel || "Show me"}: ${notice.title}` }, async () => {
    const reply = await shopActionsApi.call({ op: "propose", request: notice.prepare, routine: notice.routine });
    drop(notice.id);
    return { text: reply.say || "", change: reply.change };
  });
}

async function loadPlaybookInputs() {
  const [books, orders, discounts, settings, noticesReply, routinesReply] = await Promise.all([
    helperData.books().catch(() => []),
    helperData.orders().catch(() => []),
    helperData.discounts ? helperData.discounts().catch(() => []) : Promise.resolve([]),
    helperData.settings().catch(() => ({})),
    shopActionsApi.call({ op: "notices" }).catch(() => ({ items: [] })),
    shopActionsApi.call({ op: "routines" }).catch(() => ({ routines: undefined })),
  ]);
  return { books, orders, discounts, settings, notices: noticesReply.items || [], routines: routinesReply.routines || null };
}

/** Runs one of the zero-AI workflow playbooks directly from the shop's records. */
export function runPlaybookInChat(id: PlaybookId, asked?: string) {
  const text = (asked || PLAYBOOKS.find((p) => p.id === id)?.ask || "Run playbook").trim();
  return job({ text }, async () => {
    const inputs = await loadPlaybookInputs();
    return { report: runPlaybook(id, inputs), asked: text, quick: text };
  });
}

/** `around`: the pages of this shop and how to open one, so directions are answered here and never sent to the AI. */
export async function say(words: string, find?: FindHelp, around?: Around) {
  const text = words.trim();
  if (!text || thinking) return;
  restore();
  const report = reportFor(text);
  if (report) { await start(report, text); return; }
  const pb = matchPlaybook(text);
  if (pb) { await runPlaybookInChat(pb, text); return; }
  add({ from: "you", text });
  const quick = await quickAnswer(text);
  if (quick) { add({ from: "helper", ...quick, asked: text, quick: text }); return; }
  const lead = (way: Directions | null) => { if (!way) return false; add({ from: "helper", report: way.report, quick: text }); if (way.open) around!.open(way.open); return true; };
  if (around && lead(directions(text, around) || (await theirs(text)) || pageNamed(text, around))) return;
  const known = find?.(text);
  if (known) { add({ from: "helper", help: { entry: known, words: text } }); return; }
  if (around && lead(whereToDo(text, around))) return;
  await ask(text, find);
}

/** "Open order 1042", "take me to the blue mug", "open customer Ana": looked up here. No name goes to the AI. */
async function theirs(text: string): Promise<Directions | null> {
  const asked = thingAsked(text);
  if (!asked) return null;
  thinking = true; emit();
  try {
    if ("order" in asked) {
      const o = orderByNumber(await helperData.orders(), asked.order);
      return o ? thingFound([{ place: `orders/${o.id}`, name: `Order ${o.orderId || o.id}` }], "In your orders") : null;
    }
    const open = !/\b(where|find|looking)\b/i.test(text);
    if (asked.person) {
      const people = matches(await helperData.people(), asked.name, (c) => c.name);
      return thingFound(people.slice(0, 6).map((c) => ({ place: `customers/${c.email}`, name: c.name || c.email, detail: people.length > 1 ? c.email : undefined })), "In your customers", open)
        || { report: { tone: "white", title: `Nobody called ${asked.name} has bought or booked yet`, groups: [], next: [{ label: "Open Customers", open: "customers", first: true }] } };
    }
    return thingFound(named(await helperData.books(), asked.name).map((b: any) => ({ place: `products/${b.id}`, name: String(b.title || "Untitled"), detail: b.status === "published" ? "In your shop" : "A draft" })), "In your products", open);
  } catch { return null; } finally { thinking = false; emit(); }
}

/** An everyday question, answered from the shop's own records. Null when it isn't one, or they can't be read: the AI is asked. */
async function quickAnswer(text: string): Promise<{ report: Report } | null> {
  const asked = quickAsk(text);
  if (!asked) return null;
  thinking = true; emit();
  try {
    if (asked.kind === "needs") return { report: needsReport((await shopActionsApi.call({ op: "notices" })).items || []) };
    if (asked.kind === "left") { const report = leftReport(await helperData.books(), asked.name); return report && { report }; }
    if (asked.kind === "price") { const report = priceReport(await helperData.books(), asked.name); return report && { report }; }
    if (asked.kind === "on_sale") return { report: onSaleReport(await helperData.books()) };
    if (asked.kind === "sold_out") return { report: soldOutReport(await helperData.books()) };
    if (asked.kind === "codes") return helperData.discounts ? { report: codesReport(await helperData.discounts()) } : null;
    if (asked.kind === "waiting_yes") return { report: waitingYesReport((await shopActionsApi.call({ op: "activity", filter: "waiting" })).activity || []) };
    if (asked.kind === "goals") return { report: goalsReport((await shopActionsApi.call({ op: "jobs" })).jobs || []) };
    if (asked.kind === "rules") return { report: rulesReport((await shopActionsApi.call({ op: "rules" })).rules || []) };
    if (asked.kind === "booked") {
      if (!helperData.bookings) return null;
      const start = new Date();
      start.setUTCHours(0, 0, 0, 0);
      const end = new Date(start.getTime() + (asked.span === "today" ? 1 : 7) * 86400000 - 1);
      return { report: bookedReport(await helperData.bookings(start.toISOString(), end.toISOString()), asked.span) };
    }
    if (asked.kind === "link_page") {
      if (!helperData.linkPageCounts) return null;
      const [settings, counts] = await Promise.all([helperData.settings(), helperData.linkPageCounts()]);
      return { report: linkPageReport(settings, counts) };
    }
    const orders = await helperData.orders(), counter = helperData.counter();
    return { report: asked.kind === "sales" ? salesReport(orders, asked.span, { counter }) : bestReport(orders, asked.span, { counter }) };
  } catch { return null; } finally { thinking = false; emit(); }
}

const FINISHED = { done: "Done, the owner said yes", failed: "Did not go through", unsure: "May not have gone through", undone: "Done, then undone", dismissed: "Turned down" } as const;
const told = (o: HelperOpen) => `${o.finish?.status ? FINISHED[o.finish.status] : "Filled in, for the owner to finish"}: ${o.title}. ${(o.rows || []).map((r) => r.join(": ")).join("; ")}`;

/** What the last few asks were and what came of them, so "make it 10% instead" is understood. Only what the AI answered:
 *  never a customer's message, a photo or a slip. */
export function beforeThis(list: HelperMessage[]) {
  const state = { proposed: "waiting for a yes", done: "done", partly: "partly done", undone: "undone", dismissed: "turned down", replaced: "replaced" } as const;
  const lines = (change: HelperChange) => (change.make ? (change.make.rows ? change.make.rows.map((r) => r.join(": ")).join("; ") : JSON.stringify(change.make.data)) : change.changes.filter((l) => !l.private).map((l) => `${l.product} (${l.productId}${l.variantId ? `, ${l.variantId}` : ""}) ${l.show ? l.label : l.field}: ${String(l.show?.to ?? l.to).slice(0, 80)}`).join("; "));
  const seen = { waiting: "on the page, not kept yet", kept: "kept", back: "put back", replaced: "carried on below" } as const;
  return list.filter((m) => m.asked || m.change).slice(-4).map((m) => ({
    asked: m.asked || "",
    got: m.site ? `${m.text || ""} Website, ${seen[m.site.status]}: ${m.site.edits.map((e) => e.label).join("; ")}`.slice(0, 700) : m.change ? `Change, ${state[m.change.status]}: ${m.change.summary}. ${lines(m.change)}`.slice(0, 700)
      : m.job ? `${m.job.goal ? `Goal (${m.job.goal.aim} by ${m.job.goal.by})` : "Job"}, ${m.job.status}: ${m.job.title}. ${m.job.steps.map((s) => `${s.on} ${s.summary}`).join("; ")}`.slice(0, 700)
        : m.open ? told(m.open).slice(0, 700)
        : m.remember ? `To remember, ${m.remember.status}: ${m.remember.rules.map((r) => r.text).join("; ")}`.slice(0, 700) : (m.quick && m.report ? reportSaid(m.report) : m.text || "").slice(0, 700),
  }));
}

/** The same box in Studio: `work` answers when the words are about the website, and gives null when they aren't. */
export async function sayInStudio(words: string, work: (words: string) => Promise<Omit<HelperMessage, "id" | "from">[] | null>, find?: FindHelp) {
  const text = words.trim();
  if (!text || thinking) return;
  restore();
  add({ from: "you", text });
  thinking = true; emit();
  try {
    const got = await work(text);
    thinking = false; emit();
    if (got) { got.forEach((m) => add({ from: "helper", ...m })); return; }
  } catch (error) { thinking = false; add({ from: "helper", error: error instanceof TypeError ? "That didn’t work, so nothing was changed. Check your connection and try again." : messageOf(error) }); return; }
  const known = find?.(text);
  if (known) { add({ from: "helper", help: { entry: known, words: text } }); return; }
  await ask(text, find);
}
/** The change waiting on the page: at most one, the newest. */
export const siteWaiting = (list: HelperMessage[] = messages) => list.findLast((m) => m.site?.status === "waiting");
export const beforeNow = () => beforeThis(messages);
export const patchSite = (id: number, site: SiteCard) => patch(id, { site });
export const patchPublish = (id: number, publish: HelperMessage["publish"]) => patch(id, { publish });
export const addPublish = () => {
  for (const m of messages) if (m.publish === "asked") patch(m.id, { publish: "no" });
  add({ from: "helper", publish: "asked" });
};

/** Sends the words to the helper itself: a change, or an answer about the shop. `shown`: put them in the chat first. */
export async function ask(text: string, find?: FindHelp, shown = false) {
  if (thinking) return;
  restore();
  if (shown) add({ from: "you", text });
  thinking = true; emit();
  try {
    const before = beforeThis(messages);
    const waiting = messages.filter((m) => m.change?.status === "proposed").slice(-4).map((m) => m.change!.id);
    const reply = await shopActionsApi.call({ op: "ask", words: text, ...(before.length ? { before } : {}), ...(waiting.length ? { waiting } : {}) });
    thinking = false;
    for (const id of reply.replaced || []) {
      const old = messages.find((m) => m.change?.id === id);
      if (old?.change) patch(old.id, { change: { ...old.change, status: "replaced" } });
    }
    if (reply.open?.run === "reply") { await draftReply(false); return; }
    if (reply.open?.run === "photos") { await describePhotos(text, reply.open.productIds || [], false); return; }
    const known = !reply.say && !reply.change && !reply.job && !reply.remember && !reply.open ? find?.(text, true) : null;
    if (known) add({ from: "helper", help: { entry: known, words: text } });
    else add({ from: "helper", asked: text, text: reply.say || (reply.change || reply.job || reply.remember || reply.open ? "" : "I couldn't turn that into a change. Try naming the product and what should change."), open: reply.open, finish: reply.finish, change: reply.change, job: reply.job, remember: reply.remember && { rules: reply.remember, status: "proposed" }, looked: reply.looked });
  } catch (error) { thinking = false; const said = messageOf(error); add({ from: "helper", error: said, ...(NO_USE.test(said) ? {} : { retry: text }) }); }
}
/** Asking again can't help: the month's AI is used up, or the Helper is switched off. */
const NO_USE = /\b(limit|used up|used all|switched off|turned off|owner|next month|tomorrow)\b/i;
/** Asks what failed again, only when the owner presses it. */
export function askAgain(id: number, find?: FindHelp) {
  const text = messages.find((m) => m.id === id)?.retry;
  if (!text || thinking) return;
  messages = messages.filter((m) => m.id !== id); emit();
  const last = messages.at(-1);
  return ask(text, find, !(last?.from === "you" && last.text === text));
}

export const openMiss = (id: number, open: boolean) => patch(id, { miss: open ? "open" : undefined, missError: undefined });
/** Tells Colophon this answer was wrong. The shop's server takes customer details out first (functions/shopMisses.js). */
export async function sendMiss(id: number, want: string) {
  const m = messages.find((x) => x.id === id);
  if (!m?.asked || m.miss !== "open") return;
  patch(id, { miss: "sending", missError: undefined });
  const said = [m.text, m.change?.summary, m.job && [m.job.title, ...m.job.steps.map((s) => s.summary)].join("; "), m.remember?.rules.map((r) => r.text).join("; ")].filter(Boolean).join(" ");
  try {
    await shopActionsApi.call({ op: "miss", asked: m.asked, said: said.slice(0, 2000), want: want.trim() });
    patch(id, { miss: "sent" });
  } catch (error) { patch(id, { miss: "open", missError: messageOf(error) }); }
}

/** Opens the pop-up and, when there are words, asks them there. */
export function askInChat(words = "") { restore(); pending = words.trim(); wantsOpen = true; emit(); }
/** What was asked last goes along to Studio, where the Helper beside the page does it. */
export function askInStudio() { pending = messages.findLast((m) => m.from === "you")?.text || ""; }
/** The words waiting to be asked, once. */
export function takePending() { const words = pending; pending = ""; return words; }

/** Yes, Not now or Undo on a change. The card follows the server's answer. */
/** `picks`: only these lines, in the owner's own words where they changed them (changes made of keyed lines). */
export async function settle(id: number, op: "apply" | "undo" | "dismiss", picks?: { key: string; to?: string }[]) {
  const message = messages.find((m) => m.id === id);
  if (!message?.change || message.busy) return;
  patch(id, { busy: op, error: "" });
  try {
    const reply = await shopActionsApi.call({ op, id: message.change.id, ...(picks ? { picks } : {}) });
    const now = reply.change || message.change;
    patch(id, { busy: undefined, change: now, next: undefined });
    if (op === "apply") void offer(id, afterChange(now));
    // Marketing › Search may be open beside the chat: it checks again.
    if (op !== "dismiss" && message.change.action === "search.words") window.dispatchEvent(new Event(SEARCH_WORDS_CHANGED));
  } catch (error) { patch(id, { busy: undefined, error: messageOf(error) }); }
}

/** Keeps the steps this shop can take now: not switched off by the platform, about products in the shop, and with nothing
 *  its own card would stop on. Anything that can't be read is left out: a step is an extra, never an error. */
async function offer(id: number, offers: Offer[]) {
  if (!offers.length) return;
  const off = await helperData.off().catch(() => null);
  if (!off) return;
  const kept = await Promise.all(offers.filter((o) => !o.needs || !off.includes(o.needs)).map(async ({ needs: _needs, checks, ...step }) => {
    try {
      const { action, products, product } = (step.request || {}) as { action?: string; products?: string[]; product?: string };
      if (action !== "product.publish" && (products?.length || product)) {
        const live = await helperData.live(products?.length ? products : [product!]);
        if (!live.length) return null;
        if (products?.length) step = { ...step, request: { ...step.request, products: live } };
      }
      return checks && (await FINISHERS[checks.run].check(checks.args)).stop ? null : step;
    } catch { return null; }
  }));
  const next = kept.filter((step): step is NextStep => !!step).slice(0, MOST_STEPS), m = messages.find((x) => x.id === id);
  // Undone while it was looking: there is nothing to follow up.
  const status = m?.change?.status || [m?.open, ...(m?.finish || [])].find((o) => o?.finish?.status === "done")?.finish?.status;
  if (next.length && (status === "done" || status === "partly")) patch(id, { next });
}

/** One of those buttons: its card, filled in here, or an answer from the shop's records. No AI either way. */
export function takeStep(id: number, step: NextStep) {
  if (thinking) return;
  const m = messages.find((x) => x.id === id);
  if (m?.next) patch(id, { next: m.next.filter((s) => s !== step) });
  if (step.say) return say(step.say);
  return job({ text: step.label }, async () => (step.op === "open"
    ? { open: (await shopActionsApi.call({ op: "open", request: step.request! })).open }
    : { change: (await shopActionsApi.call({ op: "propose", request: step.request! })).change }));
}

/** What the owner ticked or typed on a list of new Google words. */
export function reviewWords(id: number, { off, own }: { off?: string[]; own?: Record<string, string> }) {
  const message = messages.find((m) => m.id === id);
  if (message?.change?.status !== "proposed" || message.busy) return;
  patch(id, { review: { off: off || message.review?.off || [], own: { ...message.review?.own, ...own } } });
}

/** The card at `at` in a message (-1: the answer itself), and how to change its `finish`. */
function finishing(id: number, at: number) {
  const card = () => { const m = messages.find((x) => x.id === id); return at < 0 ? m?.open : m?.finish?.[at]; };
  const set = (part: Partial<HelperFinish>) => {
    const m = messages.find((x) => x.id === id), was = card();
    if (!m || !was?.finish) return;
    const now = { ...was, finish: { ...was.finish, ...part } };
    patch(id, at < 0 ? { open: now } : { finish: m.finish!.map((o, i) => (i === at ? now : o)) });
  };
  return { card, set };
}

/**
 * The owner's yes to a refund, a parcel, publishing, a newsletter or a delete. What the button said has to be what would
 * happen now; the shop writes the yes down (once: a second press is refused there); then the admin's own function does
 * it. Whatever went wrong, the card never offers the same press twice: money may already have moved.
 */
export async function finishIt(id: number, at: number, seen: Extract<FinishCheck, { yes: string }>) {
  const { card, set } = finishing(id, at);
  const finish = card()?.finish;
  if (!finish || finish.busy || finish.status) return;
  const { run, args, request } = finish, does = FINISHERS[run];
  set({ busy: "run", said: undefined });
  try {
    const now = await does.check(args);
    if (JSON.stringify(now) !== JSON.stringify(seen)) throw new Error(now.stop || "This has changed since I showed it to you. Ask me again.");
    await shopActionsApi.call({ op: "finishStart", id: finish.id, request, args, asked: messages.find((m) => m.id === id)?.asked || "" });
  } catch (error) { set({ busy: undefined, status: "failed", said: `Nothing was done. ${messageOf(error)}` }); return; }
  const wrote = (status: "done" | "failed") => shopActionsApi.call({ op: "finishEnd", id: finish.id, status }).catch(() => {});
  try {
    const said = await does.run(args, finish.id);
    set({ busy: undefined, status: "done", said });
    void offer(id, afterFinish(card()!.finish!, card()!.rows));
    await wrote("done");
  } catch (error) {
    set({ busy: undefined, status: "failed", said: `${messageOf(error)} Look on its page before you try again.` });
    await wrote("failed");
  }
}

export const finishLater = (id: number, at: number) => finishing(id, at).set({ status: "dismissed" });

export async function finishUndo(id: number, at: number) {
  const { card, set } = finishing(id, at);
  const finish = card()?.finish, undo = finish && FINISHERS[finish.run].undo;
  if (!finish || !undo || finish.busy || finish.status !== "done") return;
  set({ busy: "undo" });
  try {
    const said = await undo(finish.args, finish.id);
    set({ busy: undefined, status: "undone", said });
    patch(id, { next: undefined });
    await shopActionsApi.call({ op: "finishEnd", id: finish.id, status: "undone" }).catch(() => {});
  } catch (error) { set({ busy: undefined, said: messageOf(error) }); }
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

/** Remember it, Not now, or Forget again. */
export async function settleRemember(id: number, op: "apply" | "undo" | "dismiss") {
  const message = messages.find((m) => m.id === id);
  const card = message?.remember;
  if (!card || message.busy) return;
  if (op === "dismiss") { patch(id, { remember: { ...card, status: "dismissed" } }); return; }
  patch(id, { busy: op, error: "" });
  try {
    if (op === "apply") {
      const reply = await shopActionsApi.call({ op: "ruleAdd", rules: card.rules });
      const same = (a: HelperRule, b: HelperRule) => a.kind === b.kind && (a.kind === "note" ? a.text === b.text : a.productId === b.productId);
      const ids = (reply.rules || []).filter((saved) => card.rules.some((r) => same(saved, r))).map((r) => r.id!);
      patch(id, { busy: undefined, remember: { ...card, status: "done", ids } });
    } else {
      for (const ruleId of card.ids || []) await shopActionsApi.call({ op: "ruleRemove", id: ruleId });
      patch(id, { busy: undefined, remember: { ...card, status: "undone" } });
    }
  } catch (error) { patch(id, { busy: undefined, error: messageOf(error) }); }
}

/** One job: the owner's line, the dots while it is worked out, then the answer or what went wrong. */
async function job(you: Omit<HelperMessage, "id" | "from"> | null, work: () => Promise<Omit<HelperMessage, "id" | "from">>) {
  restore();
  if (thinking) return;
  if (you) add({ from: "you", ...you });
  thinking = true; emit();
  try { const reply = await work(); thinking = false; add({ from: "helper", ...reply }); }
  catch (error) { thinking = false; add({ from: "helper", error: messageOf(error) }); }
}

/** A new product from one to four photos. The photos are kept in the shop only when a draft comes of them. */
export function addPhotos(files: File[]) {
  const chosen = files.filter((f) => f.type.startsWith("image/")).slice(0, MAX_PHOTOS);
  if (!chosen.length) return Promise.resolve();
  return job({ text: "Add a product from these photos", photos: chosen.map((f) => URL.createObjectURL(f)) }, () => photosAnswer(chosen));
}

export function readSlip(file: File) {
  const photo = file.type.startsWith("image/") ? [URL.createObjectURL(file)] : undefined;
  return job({ text: "Read this packing slip", photos: photo }, () => slipAnswer(file));
}

export type ReportKind = "restock" | "orders" | "week" | "search" | "whyNot" | "links" | "ideas";
const REPORT_ASKS: Record<ReportKind, string> = { restock: "What should I restock?", orders: "Which orders need me?", week: "How was my week?", search: "What should I do for Google this week?", whyNot: "Why am I not on Google?", links: "Which links lead nowhere?", ideas: "What should I write about?" };
/** Words that plainly ask for a ready-made report. Anything more particular goes to the helper itself. */
export function reportFor(words: string): ReportDoes | null {
  const said = words.toLowerCase().replace(/[^a-z\s]/g, "").replace(/\s+/g, " ").trim().replace(/^((hey|hi|hello|ok|okay|so|please) )+/, "").replace(/( (please|thanks|thank you|right now))+$/, "");
  if (/^(what (should|do) i (need to )?(restock|reorder|order more of)|(show me |make |make me )?(a |the |my )?(restock|reorder) list|whats (running|getting) low|what is (running|getting) low)$/.test(said)) return "restock";
  if (/^what am i (low on|running (low on|out of))$|^(what|which products?) (is|are) (low|running (low|out)|(low|short) on stock)$|^whats (low|running out)$|^what (do i need to|should i) order$/.test(said)) return "restock";
  if (/^what (do i (need|have) to|should i|needs to be) (ship|send|pack|send out|shipped|sent|packed)( out)?( today)?$|^(is there )?anything to (ship|send|pack)( today)?$|^(which|what) orders (do i (need|have) to|should i) (ship|send|pack)( today)?$|^(which|what) orders are (late|waiting)$|^(show me )?(late orders|orders to (ship|send|pack))$/.test(said)) return "orders";
  if (/^(which|what) orders need (me|attention|sending)$|^(show me )?orders that need me$/.test(said)) return "orders";
  if (/^how was (my|last|the) week$|^how did (my|last|the) week go$|^(show me )?(my |the )?weekly (note|report|summary)$/.test(said)) return "week";
  if (/^(what should i do for google( this week)?|how am i doing on google|(show me )?(my )?weekly (look at google|google look))$/.test(said)) return "search";
  if (/^(why|am|is|are|cant|does)\b.*\bgoogle$/.test(said) && !/\b(ads?|analytics|calendar|reviews?|sign|pay|shopping|maps?|drive|mail)\b/.test(said)) return "whyNot";
  if (/^(which|what) (links|addresses|pages) (are broken|lead nowhere)$|^(show me |find |check |fix )?(my |the )?(broken|dead) links$|^(do i have|are there)( any)? (broken|dead) links$/.test(said)) return "links";
  if (/^what (should|can|could) i (write|blog)( a (blog )?post)? about$|^((give|show) me |i need |suggest )?(some |a few )?(((blog|post|blog post) )?ideas( for (a |my |the )?(blog|posts?|blog posts?))?|topics for my blog)$/.test(said) && /blog|post|write/.test(said)) return "ideas";
  if (/^(write|add) (an? )?(introductions?|intros?|descriptions?) (for|to) (all |each of )?(my |the |our )?collections?$/.test(said)) return "intros";
  if (/^(improve|fix|check|optimi[sz]e|do) (my |the |our )?(seo|google search|search words)$|^(help me )?(get|be) (found|seen) on google$|^how do i get found on google$/.test(said)) return "seo";
  if (/^(describe|write descriptions for|add descriptions to) (all )?(my |the |our )?(photos|pictures|images)$/.test(said)) return "alts";
  if (/^(plan|plan me|suggest) a sale( for me)?$|^what should i put on sale$/.test(said)) return "sale";
  return null;
}

/** One press or one plain ask, wherever it came from. */
export const start = (does: ReportDoes, asked?: string) => (does === "sale" ? planSale(asked) : does === "seo" ? improveSeo(asked) : does === "alts" ? describePhotos(asked || "Describe my photos")
  : does === "intros" ? writeIntros(asked) : does === "forward" ? forwardLinks(asked) : showReport(does, asked));

/** A ready-made report from the shop's own records: nothing is asked of the AI, and nothing changes. */
export function showReport(kind: ReportKind, asked = REPORT_ASKS[kind]) {
  return job({ text: asked }, async () => {
    if (kind === "orders") return { report: ordersReport(await helperData.orders()) };
    if (kind === "restock") return { report: restockReport(await helperData.reorder(), { reorderTab: helperData.reorderTab() }) };
    if (kind === "search") {
      const [books, pages, settings, answer, missed] = await Promise.all([helperData.books(), helperData.pages(), helperData.settings(), helperData.google(), missedPages().catch(() => [])]);
      return { report: searchWeekReport({ books, pages, settings, places: await helperData.places(settings) }, answer, undefined, missed) };
    }
    if (kind === "links") return { report: linksReport(await lostLinks()) };
    if (kind === "ideas") {
      const [books, pages, settings, answer] = await Promise.all([helperData.books(), helperData.pages(), helperData.settings(), helperData.google()]);
      return { report: postIdeasReport({ books, pages, settings }, answer) };
    }
    if (kind === "whyNot") {
      const [books, settings] = await Promise.all([helperData.books(), helperData.settings()]);
      const pages = indexPages(books, helperData.siteUrl()).slice(0, 12);
      return { report: whyNotReport({ closed: settings?.design?.showUnderConstruction === true, pages, answer: await helperData.inspect(pages.map((p) => p.url)), hidden: books.filter((b) => b.status === "published" && b.seoNoindex === true).map((b) => ({ id: b.id, title: String(b.title || "Untitled") })) }) };
    }
    const [orders, books, reorder] = await Promise.all([helperData.orders(), helperData.books(), helperData.reorder()]);
    return { report: weekReport({ orders, books, reorder }) };
  });
}

/** Picks what isn't selling, a discount and the days, and shows it as a change to say yes to. */
export function planSale(asked = "Plan a sale") {
  return job({ text: asked }, async () => {
    const [orders, books] = await Promise.all([helperData.orders(), helperData.books()]);
    const plan = salePlan(orders, books);
    if (!plan) return { text: "Nothing has sat unsold for 90 days, so there's nothing I'd mark down. To put something on sale anyway, tell me what and by how much." };
    const reply = await shopActionsApi.call({ op: "propose", request: plan.request });
    return { text: plan.why, change: reply.change };
  });
}

/** Pages whose Google words were already written in this conversation, so "the next 8" moves on. */
let seoWritten = new Set<string>();
/** The button on Marketing › Search: open the chat and start. */
export function showIdeasInChat() { restore(); wantsOpen = true; emit(); showReport("ideas"); }
export function improveSeoInChat() { restore(); wantsOpen = true; emit(); return improveSeo(); }
/** What each kind of page is called in the middle of a sentence. */
const SEO_NOUN = { home: "your home page", product: "one product", collection: "one collection", service: "one service", page: "one page", post: "one blog post" } as const;
/** Checks the shop as Marketing › Search does, writes Google words for the pages that need them most, and shows them as one change. */
export function improveSeo(asked = "Get found on Google") {
  return job({ text: asked }, async () => {
    const [books, pages, settings, orders, searched] = await Promise.all([helperData.books(), helperData.pages(), helperData.settings(), helperData.orders(), helperData.searched()]);
    const plan = seoPlan({ books, pages, settings, orders, searched, places: await helperData.places(settings) }, seoWritten);
    const report = seoReport(plan);
    if (!plan.picks.length) return { text: report.groups.length ? "There's nothing for me to write. Here's what's left." : "Everything Google can list is ready. Good words don't need changing.", report };
    const items: NonNullable<ReturnType<typeof seoItem>>[] = [];
    // The website adds the shop's name after every title but the home page's.
    const titleSuffix = plan.siteName.length + 3;
    // The AI running out stops the rest; what it did write is still worth showing.
    const { firstError } = await runPool(plan.picks, 3, async (pick) => {
      const facts: Record<string, any> = pick.book ? bookAiInput(pick.book) : { what: pick.kind, title: pick.kind === "home" ? plan.siteName : pick.name, text: pick.text };
      const out = pick.book ? await askAi("bookSeo", facts, { siteName: plan.siteName }) : await askAi("pageSeo", facts, { siteName: plan.siteName, titleSuffix: pick.kind === "home" ? 0 : titleSuffix });
      const item = seoItem(pick, { title: out.metaTitle ?? out.seoTitle, description: out.metaDescription }, facts, plan.siteName);
      seoWritten.add(seoKey(pick));
      if (item) items.push(item);
    }, () => true);
    if (!items.length) return firstError ? { text: `I couldn't write any words just now. ${messageOf(firstError)}`, report } : { text: "I couldn't write anything better than what's there, so I left it alone.", report };
    const order = plan.picks.map(seoKey);
    items.sort((a, b) => order.indexOf(seoKey(a)) - order.indexOf(seoKey(b)));
    const reply = await shopActionsApi.call({ op: "propose", request: { action: "search.words", items }, routine: "search-look" });
    // The home page keeps "{name}" in its words, or none at all while it starts out: show what Google really gets.
    const home = plan.picks.find((p) => p.kind === "home")?.now;
    const change = home && reply.change ? { ...reply.change, changes: reply.change.changes.map((l: HelperLine) => (l.key?.startsWith("home:") ? { ...l, show: { from: home[l.key.endsWith(":title") ? "title" : "description"].split("{name}").join(plan.siteName), to: String(l.to ?? "") } } : l)) } : reply.change;
    const seen = plan.picks.filter((p) => p.seen && items.some((i) => seoKey(i) === seoKey(p))).length;
    return { text: `I wrote new Google words for ${items.length === 1 ? SEO_NOUN[items[0].kind] : `${items.length} pages`}${seen ? `. Google already shows ${seen === items.length ? (seen === 1 ? "it" : "them") : `${seen} of them`} and hardly anyone opens ${seen === 1 ? "it" : "them"}` : ""}.`, change, report };
  });
}

const missedPages = async () => (await shopActionsApi.call({ op: "missed" })).missed || [];
async function lostLinks() {
  const [missed, books, pages, settings] = await Promise.all([missedPages(), helperData.books(), helperData.pages(), helperData.settings()]);
  return forwards(missed, { books, pages, settings });
}
const FORWARDED_AT_ONCE = 20;
/** Every address that leads nowhere with a page close enough to send it to, as one card to say yes to. */
export function forwardLinks(asked = "Send them to the right pages") {
  return job({ text: asked }, async () => {
    const lost = await lostLinks(), items = lost.flatMap((l) => (l.to ? [{ from: l.path, to: l.to }] : [])).slice(0, FORWARDED_AT_ONCE);
    if (!items.length) return lost.length ? { text: "None of these is close enough to a page of yours for me to choose. Tell me where each one should go.", report: linksReport(lost) } : { text: "Nothing leads nowhere just now." };
    return { open: (await shopActionsApi.call({ op: "forward", items })).open };
  });
}

/** How many introductions one round writes. */
const INTROS_AT_ONCE = 5;
/** Collections that open with nothing said about them get a few lines, written from the products inside. */
export function writeIntros(asked = "Write introductions for my collections") {
  return job({ text: asked }, async () => {
    const [books, settings] = await Promise.all([helperData.books(), helperData.settings()]);
    const all = introPicks({ books, settings }, insideCollection(settings)), picks = all.slice(0, INTROS_AT_ONCE);
    if (!picks.length) return { text: settings?.collections?.length ? "Every collection with products in it already has an introduction." : "You have no collections yet. Make one on the Collections page, put a few products in it, and I can write its introduction." };
    const written = new Map<string, string>(), siteName = String(settings?.info?.name || "");
    const { firstError } = await runPool(picks, 3, async (pick) => {
      const words = String((await askAi("collectionIntro", { title: pick.name, products: pick.products }, { siteName })).text || "").trim();
      if (words) written.set(pick.id, words);
    }, (err: any) => [412, 429].includes(err?.status));
    const items = picks.filter((p) => written.has(p.id)).map((p) => ({ id: p.id, description: written.get(p.id)! }));
    if (!items.length) return { text: `I couldn't write any just now. ${firstError ? messageOf(firstError) : ""}`.trim() };
    const reply = await shopActionsApi.call({ op: "propose", request: { action: "search.intros", items } }), left = all.length - items.length;
    return { text: `I wrote ${items.length === 1 ? "an introduction" : `${items.length} introductions`} from what is inside. Change any words you like.${left ? ` ${left} more to go: ask again for the next ones.` : ""}`, change: reply.change };
  });
}

/** How many photos one round describes: few enough to read each line before saying yes. */
const PHOTOS_AT_ONCE = 10;
/** Looks at the photos that have no description, on products, the website, pages and posts, and shows one for each. */
export function describePhotos(asked: string, productIds: string[] = [], shown = true) {
  return job(shown ? { text: asked } : null, async () => {
    const some = productIds.length > 0;
    const [all, settings, pages, schema] = await Promise.all([helperData.books(), some ? null : helperData.settings(), some ? [] : helperData.pages(), some ? null : helperData.photoSchema()]);
    const books = all.filter((b) => (some ? productIds.includes(b.id) : b.status === "published"));
    type Look = { url: string; place: Record<string, unknown>; ask: () => ReturnType<typeof askAi> };
    const ofProducts = books.flatMap((book) => (book.photos || []).map((photo: any, index: number) => ({ book, photo, index })))
      .filter(({ book, photo }) => photo?.id && needsDescribing(photo, book.title)).sort((a, b) => a.index - b.index)
      .map(({ book, photo, index }) => ({ main: index === 0, look: { url: photo.url, place: { productId: book.id, photoId: photo.id }, ask: () => askAi("photoAlt", { ...bookAiInput(book), imageUrl: photoAiUrl(photo), photoNumber: index + 1 }) } as Look }));
    const siteName = String(settings?.info?.name || "");
    const elsewhere = some ? [] : [...designPhotos(settings?.design, schema!), ...pagePhotos(pages)].map(({ place, words, ...where }): Look =>
      ({ url: where.url, place: where, ask: () => askAi("photoAlt", { title: where.on, place, words, imageUrl: where.url }, { siteName }) }));
    // What shoppers meet first: each product's main photo, then the website's, then the rest.
    const todo = [...ofProducts.filter((p) => p.main).map((p) => p.look), ...elsewhere, ...ofProducts.filter((p) => !p.main).map((p) => p.look)];
    if (!todo.length) return { text: some ? "Those photos already have descriptions." : books.some((b) => b.photos?.some((p: any) => p?.url)) ? "Every photo in your shop already has a description." : "Your products have no photos yet. Add some and I can describe them for Google and screen readers." };
    const round = todo.slice(0, PHOTOS_AT_ONCE), alts = new Map<Look, string>();
    const { firstError } = await runPool(round, 3, async (look) => {
      const alt = String((await look.ask()).alt || "").trim();
      if (alt) alts.set(look, alt);
    }, (err: any) => [412, 429].includes(err?.status));
    const items = round.filter((look) => alts.has(look)).map((look) => ({ ...look.place, alt: alts.get(look)! }));
    if (!items.length) return { text: `I couldn't describe any photos just now. ${firstError ? messageOf(firstError) : ""}`.trim() };
    const reply = await shopActionsApi.call({ op: "propose", request: { action: "photo.describe", items } });
    const left = todo.length - items.length;
    return { text: `I looked at ${items.length === 1 ? "one photo" : `${items.length} photos`}.${left ? ` ${left} more to go: ask again for the next ones.` : ""}`, change: reply.change };
  });
}

/** Products from a file. A spreadsheet opens in the Bring in products window; a photo or PDF is read into one first. */
export function readProductFile(file: File) {
  if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
    restore();
    add({ from: "you", text: `Add products from ${file.name}` });
    add({ from: "helper", text: "I opened your file so you can check each product. New ones are saved as drafts, so nothing shows in your shop yet." });
    importing = { file, kind: "products" }; emit();
    return Promise.resolve();
  }
  return job({ text: `Add products from ${file.name}`, photos: file.type.startsWith("image/") ? [URL.createObjectURL(file)] : undefined }, async () => {
    const { text, csv } = await priceListAnswer(file);
    if (csv) importing = { file: csv, kind: "products" };
    return { text };
  });
}
/** The window closed. `saved`: how many it brought in, or true when it doesn't count them. */
export function importClosed(saved?: number | boolean, error?: string) {
  const from = importing?.from, card = messages.find((m) => m.id === from)?.file;
  importing = null;
  if (error) { if (from !== undefined && card) patch(from, { error }); else add({ from: "helper", error }); return; }
  if (saved && from !== undefined && card) patch(from, { file: { ...card, waits: false, status: "in" } });
  if (typeof saved === "number" && saved) add({ from: "helper", text: `${saved} new product${saved === 1 ? " is" : "s are"} saved as ${saved === 1 ? "a draft" : "drafts"}. Publish ${saved === 1 ? "it" : "them"} from your products when you're ready.` });
  else emit();
}

const MOST_FILES = 10;
/** Files dropped, pasted or picked: each one is told apart and goes to its place, one answer at a time. */
export async function takeFiles(files: File[]) {
  restore();
  if (thinking || !files.length) return;
  const now = files.slice(0, MOST_FILES);
  add({ from: "you", text: now.map((f) => f.name).join(", ").slice(0, 400), photos: now.filter((f) => f.type.startsWith("image/")).map((f) => URL.createObjectURL(f)) });
  thinking = true; emit();
  const products: File[] = [];
  for (const file of now) {
    try {
      // Several pictures of one thing make one product: once the first is a product, the rest join it.
      if (products.length && products.length < MAX_PHOTOS && file.type.startsWith("image/")) { products.push(file); continue; }
      const got = await fileAnswer(file, undefined, undefined, now.length > 1 ? () => { products.push(file); } : undefined);
      got.forEach((m) => add({ from: "helper", ...m }));
    } catch (error) { add({ from: "helper", error: now.length > 1 ? `${file.name}: ${messageOf(error)}` : messageOf(error) }); }
  }
  if (products.length) try { add({ from: "helper", ...(await photosAnswer(products)) }); } catch (error) { add({ from: "helper", error: messageOf(error) }); }
  if (files.length > now.length) add({ from: "helper", text: `I took the first ${MOST_FILES}. Add the other ${files.length - now.length} next.` });
  thinking = false; emit();
}

/** The owner says what a file is, on its card: read again as that. */
export async function fileIs(id: number, kind: FileKind) {
  const card = messages.find((m) => m.id === id)?.file, file = card && heldFile(card.held);
  if (!card || thinking || kind === card.kind) return;
  if (!file) { patch(id, { error: "This page was reloaded, so add the file again." }); return; }
  thinking = true;
  const m = messages.find((x) => x.id === id)!;
  patch(id, { file: { ...card, waits: false, status: "dismissed" }, ...(m.open?.finish && !m.open.finish.status ? { open: { ...m.open, finish: { ...m.open.finish, status: "dismissed" } } } : {}), ...(m.stock?.status === "proposed" ? { stock: { ...m.stock, status: "dismissed" } } : {}) });
  try { (await fileAnswer(file, kind, card.held)).forEach((r) => add({ from: "helper", ...r })); }
  catch (error) { add({ from: "helper", error: messageOf(error) }); }
  thinking = false; emit();
}
/** Opens the window that reads this list. */
export function bringIn(id: number) {
  const card = messages.find((m) => m.id === id)?.file, file = card && heldFile(card.held);
  if (!card?.kind) return;
  if (!file) { patch(id, { error: "This page was reloaded, so add the file again." }); return; }
  importing = { file, kind: card.kind, from: id }; patch(id, { error: undefined });
}
export const fileLater = (id: number) => { const m = messages.find((x) => x.id === id); if (m?.file) patch(id, { file: { ...m.file, waits: false, status: "dismissed" } }); };

/** The owner says which product a line is ("" leaves it out). */
export function pickLine(id: number, index: number, key: string) {
  const message = messages.find((m) => m.id === id);
  const card = message?.stock;
  if (!card || message.busy || card.status !== "proposed") return;
  const choice = card.choices?.find((c) => `${c.bookId}:${c.variantId ?? ""}` === key);
  const lines = card.lines.map((l, i) => (i === index ? { name: l.name, qty: l.qty, ...choice, picked: true } : l));
  patch(id, { stock: { ...card, lines } });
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

async function answerTo(waiting: Waiting): Promise<Omit<HelperMessage, "id" | "from">> {
  const answer = await askAi("messageReply", { from: waiting.name, subject: waiting.subject || "", message: waiting.message });
  return { text: `Here's a reply for ${waiting.name}. Change anything you like.`, reply: { messageId: waiting.id, name: waiting.name, theirs: waiting.message, draft: String(answer.reply || "") } };
}

/** A reply to a message waiting; with several, the owner says which. The customer's words go only to the part that
 *  writes, which can change nothing. */
export function draftReply(shown = true) {
  return job(shown ? { text: "Reply to a customer" } : null, async () => {
    const waiting = (await helperData.messages()).filter((m) => m.status === "new" || m.status === "emailed" || m.status === "read")
      .map((m) => ({ id: m.id, name: m.name, subject: m.subject || "", message: m.message }));
    if (!waiting.length) return { text: "No messages are waiting for a reply." };
    if (waiting.length === 1) return answerTo(waiting[0]);
    return { text: "Which message should I answer?", waiting: waiting.slice(0, 6) };
  });
}

export function replyTo(waiting: Waiting) {
  return job({ text: `Reply to ${waiting.name}` }, () => answerTo(waiting));
}

/** Keeps what the owner has typed over the draft, so it survives closing the pop-up or a reload. */
export function editReply(id: number, draft: string) {
  const card = messages.find((m) => m.id === id)?.reply;
  if (card && !card.sent) patch(id, { reply: { ...card, draft } });
}

/** A writing button: open the chat and show what it would write. */
export function writeInChat(writeJob: WriteJob) {
  restore();
  wantsOpen = true; emit();
  return job({ text: writeJob.ask }, async () => ({ text: "Here's what I'd write. Nothing changes until you use it.", write: { job: writeJob, ...(await writeJob.draft()), status: "proposed" as const } }));
}
export function chatOpened() { if (wantsOpen) { wantsOpen = false; emit(); } }

export function settleWrite(id: number, op: "use" | "undo" | "dismiss") {
  const card = messages.find((m) => m.id === id)?.write;
  if (!card) return;
  if (op === "dismiss") patch(id, { write: { ...card, status: "dismissed" } });
  else if (op === "undo") { card.undo?.(); patch(id, { write: { ...card, undo: undefined, status: "undone" } }); }
  else {
    const undo = card.use();
    patch(id, { write: { ...card, undo: undo || undefined, status: undo ? "used" : "gone" } });
  }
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
