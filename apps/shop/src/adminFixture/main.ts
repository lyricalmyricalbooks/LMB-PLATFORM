// Development-only entry for admin-fixture.html: the real admin (signed in through the dev-only ?debug=true door) with
// sample orders and books. Every other admin call answers with nothing, as an offline shop would, so the check sees
// each screen's real empty and error states too. Nothing here reaches Firestore.
import { duplicateBookData } from "../app/admin/catalogList";
import { shopCollections } from "../app/features/site/categoryMembership.mjs";
import { shopFilterSettings } from "../app/features/site/catalogFilters";
import { adminApi } from "../app/admin/api";
import { tellCollections } from "../app/admin/settingsDirty";
import { ratesFromSetup } from "../shared/salesTaxSetup";
import { teamApi } from "../app/admin/teamApi";
import { rememberShopOwner } from "../app/lib/ownerDevice";
import { A11Y_BOOKS, A11Y_GOODS } from "../a11yFixture/books";
import { inventoryLinkApi } from "../app/admin/inventoryLinkApi";
import { addressKey } from "../app/admin/fulfillment";
import { googleConnectApi, readGoogleStatus } from "../app/admin/googleConnect";
import { appsApi } from "../app/admin/appActivity";
import { adPixelsApi } from "../app/admin/AdPixelsCard";
import { clarityApi } from "../app/admin/clarityAdmin";
import { tawkApi } from "../app/admin/tawkAdmin";
import { loadStockroom, stockroomApi, type StockroomRecords } from "../app/admin/stockroom/stockroomData";
import { MemoryStockroom } from "../app/admin/stockroom/stockroomMemory";
import { createStockroomWriter, stockroomWriteApi } from "../app/admin/stockroom/stockroomWrite";
import { recomputeAfters } from "@stockroom/recompute-afters.js";
import { stockistReceiptApi } from "../app/admin/stockroom/stockistReceipt"; // stockist-pay
import { invoiceCardPayApi } from "../app/admin/stockroom/invoiceCardPay";
import { stockistPagesApi, type StockistPageLink } from "../app/admin/stockroom/stockistPagesApi";
import { makerPagesApi } from "../app/admin/stockroom/makerPagesApi";
import { makerKey } from "../app/admin/stockroom/makerView";
import { qrCodesStore } from "../app/admin/stockroom/qrCodesStore";
import { sheetsStore } from "../app/admin/stockroom/sheetsStore";
import { customerGroupsStore } from "../app/admin/customerGroupsStore";
import { nightlyBackupApi } from "../app/admin/BackupsExportCard";
import { copiesIO, readManifest, snapshotOf } from "../app/admin/stockroom/stockroomCopies";
import { showReceiptBatch } from "./receiptBatch";
import { receiptInboxApi, type InboxView, type WaitingReceipt } from "../app/admin/stockroom/receiptInboxApi";
import { bankFeedApi } from "../app/admin/stockroom/bankFeedApi";
import { installBank } from "./bank";
import { bookingsData, type Booking, type PackRow } from "../app/admin/bookingsApi";
import { teamDeskData, type DeskClock } from "../app/admin/teamDeskApi";
import { cleanRotaShift, cleanTimeOff, type RotaShift, type TimeOff } from "../shared/teamRota";
import { cleanShift, clockState, clockStep, forgotten, shiftMinutes, type ClockStep, type Shift } from "../shared/timeClock";
import { cardTaken, DEFAULT_BOOKING_SETTINGS, addDays, cleanBlocks, dayOf, zonedTime, type BookingService, type BookingSettings } from "../shared/bookingTimes";
import { shopTimeZone } from "../shared/shopTimeZone";
import { waysData } from "../app/admin/waysApi";
import { featuresData } from "../app/admin/featuresApi";
import { extrasData } from "../app/admin/extrasApi";
import { EXTRA_FEATURES } from "../shared/extraFeatures";
import { startersData } from "../app/admin/platformStarters";
import { shopProfile } from "../lib/shopProfile";
import { typeApprovalData } from "../app/admin/typeApprovalApi";
import { takenDownData } from "../app/admin/takenDownApi";
import { clientVisitsData } from "../app/admin/clientVisitsApi";
import { clientFilesData } from "../app/admin/clientFilesApi";
import { messagesData } from "../app/admin/messagesApi";
import { savedRepliesStore } from "../app/admin/savedReplies";
import type { SavedReply } from "../app/admin/savedReplyRules";
import type { ContactMessage } from "../app/admin/Messages";
import { clientFileFolder, type ClientFile } from "../app/admin/clientFiles";
import { emailHash } from "../app/admin/emailHash";
import { clientPhotoFolder, photoFileName, type ClientVisit } from "../app/admin/clientVisits";
import { eventsData, type AdminEvent, type TicketOrder } from "../app/admin/eventsApi";
import { rentalsData, type AdminRental } from "../app/admin/rentalsApi";
import { cleanRentalItem, type RentalItem } from "../shared/rentalRules";
import { membersData, type AdminMember, type AdminPlan } from "../app/admin/membersApi";
import { cleanPlan, GIFT_MONTHS, giftPriceMinor } from "../shared/membershipRules";
import { givingData, type AdminFundraiser, type AdminGift, type FundraiserUpdate } from "../app/admin/givingApi";
import { cleanGivingSettings } from "../shared/givingRules";
import { cleanCharity, cleanReceiptAddress } from "../shared/charityReceipts";
import { cleanFundraiser, dayAfter } from "../shared/fundraiserRules";
import { refundMinorFor } from "../shared/eventTickets";
import { waysIn } from "../shared/waysToSell";
import { emailSenderData } from "../app/admin/emailSenderApi";
import { reviewQueueData } from "../app/admin/reviewQueue";
import { reviewPhotoFiles } from "../app/admin/ReviewDesk";
import { reviewsApi } from "../app/lib/reviews";

// Stockroom › To-do: two titles, one nearly sold out and one with nothing waiting (`?stock=empty`: nothing at all).
// Read at load: the fixture puts the address back to the page it opens, so later reads would miss it.
const SAMPLE_ALERTS = new URLSearchParams(window.location.search).has("alerts");
/** `&alerts=many`: test mode on and a dispute as well. */
const MANY_ALERTS = new URLSearchParams(window.location.search).get("alerts") === "many";
const EMPTY_STOCKROOM = new URLSearchParams(window.location.search).get("stock") === "empty";
stockroomApi.load = async (): Promise<StockroomRecords> => (EMPTY_STOCKROOM ? { books: [], states: {}, taxCenter: null } : {
  books: [{ id: "salt-hours", title: "Salt Hours", author: "Ada Example", maxPrint: 200, threshold: 10, listPrice: 20 }, { id: "night-songs", title: "Night Songs", author: "Ben Example", maxPrint: 150, threshold: 10, listPrice: 18 }],
  states: { "salt-hours": { hist: [{ id: 1, qty: 196, channel: "web", amount: 0 }] }, "night-songs": { hist: [{ id: 2, qty: 12, channel: "web", amount: 0 }, ...[["W-1041", 9, "Cleo Example"], ["W-1042", 4, "Dev Example"]].map(([num, days, name], i) => ({ id: 10 + i, num, qty: 1, price: 18, chan: "Website", date: new Date(Date.now() - Number(days) * 864e5).toISOString().slice(0, 10), shipName: name, shipAddr1: "1 Example St" }))], openCall: [{}, {}] } },
  taxCenter: null,
  // Author entries waiting on a title (the old stockroom's author inbox).
  submissions: { "night-songs": { sales: { s1: true }, expenses: { e1: true, e2: true } } },
});

// Read before the page tidies its address: `&newsletters=none` (nothing sent yet) or `paused` (one stopped half way).
const NEWSLETTERS = new URLSearchParams(window.location.search).get("newsletters");

/** Writing to everyone, ten a call like the server. "fail" in the subject: one person isn't reached. */
const writeSome = async (body: Record<string, unknown>, people: number, done: () => void = () => {}) => {
  await new Promise((r) => setTimeout(r, 500));
  if (body.test) return { ok: true };
  const key = String(body.messageId);
  const before = writeSent.get(key) || 0;
  const sent = Math.min(10, people - before);
  writeSent.set(key, before + sent);
  if (before + sent >= people) done();
  const miss = /fail/i.test(String(body.subject)) && before === 0;
  return { ok: true, sent: miss ? sent - 1 : sent, failed: miss ? [{ id: "x", name: "Ben Example" }] : [], left: people - before - sent, people };
};
const writeSent = new Map<string, number>();

// ── Settings › Email sender (`?page=settings/notifications`): a morning of deliveries with problems, a spam mark and one
// email waiting for another try. `&emails=empty`: nothing sent yet; `&emails=error`: the list doesn't load; `&emails=gmail`:
// the shop sends from its own Gmail. In memory; Retry and Stop answer at once. ──
{
  const mode = new URLSearchParams(window.location.search).get("emails") || "sample";
  const at = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000).toISOString();
  type Row = { id: string; at: string; to: string; subject: string; status: string; error?: string; outboxId?: string; keySource?: string; attempt?: number };
  let log: Row[] = mode === "empty" || mode === "error" ? [] : [
    { id: "l1", at: at(4), to: "ada@mail.example", subject: "Order confirmed: LM-98241", status: "failed", error: "552 Mailbox full", outboxId: "q1" },
    { id: "l2", at: at(33), to: "ben@mail.example", subject: "Your order is on the way!", status: "bounced", error: "550 No such user here" },
    { id: "l3", at: at(50), to: "cleo@mail.example", subject: "Did you forget something?", status: "complained" },
    { id: "l4", at: at(75), to: "dan@mail.example", subject: "Your order is on the way!", status: "sent", keySource: mode === "gmail" ? "gmail" : "platform" },
    { id: "l5", at: at(103), to: "eve@mail.example", subject: "Order confirmed: LM-98236", status: "sent" },
    { id: "l6", at: at(117), to: "finn@mail.example", subject: "Order confirmed: LM-98235", status: "failed", error: "Message rejected by the receiving provider's policy" },
    { id: "l7", at: at(155), to: "gia@mail.example", subject: "Order confirmed: LM-98233", status: "sent", attempt: 2 },
    { id: "l8", at: at(60 * 26), to: "hal@mail.example", subject: "How are you finding your book?", status: "sent" },
    { id: "l10", at: at(60 * 26.5), to: "ben@mail.example", subject: "Order confirmed: LM-98203", status: "sent" },
    { id: "l9", at: at(60 * 27), to: "ivy@mail.example", subject: "Order refunded: LM-98201", status: "sent" },
  ];
  let queue = mode === "empty" || mode === "error" ? [] : [
    { id: "q1", to: "ada@mail.example", subject: "Order confirmed: LM-98241", kind: "order_confirmation", status: "pending", attempts: 2, nextAttemptAt: at(-20), lastError: "552 Mailbox full", createdAt: at(30) },
  ];
  emailSenderData.readLog = async (count: number) => {
    if (mode === "error") throw new Error("offline");
    return log.slice(0, count);
  };
  emailSenderData.call = async (body: Record<string, unknown>) => {
    if (body.action === "emailQueue") return { entries: queue };
    if (body.action === "senderStatus") return { gmailAddress: mode === "gmail" ? "yourpress@gmail.example" : "", backup: "platform" };
    if (body.action === "retryEmail" || body.action === "cancelEmail") {
      const entry = queue.find((q) => q.id === body.id);
      queue = queue.filter((q) => q.id !== body.id);
      if (entry && body.action === "retryEmail") log = [{ id: `l${log.length + 1}`, at: at(0), to: entry.to, subject: entry.subject, status: "sent", outboxId: entry.id, attempt: entry.attempts + 1 }, ...log];
      return { status: body.action === "retryEmail" ? "sent" : "cancelled" };
    }
    if (body.email) { log = [{ id: `l${log.length + 1}`, at: at(0), to: String(body.email), subject: "Test: Order confirmed", status: "sent" }, ...log]; return { ok: true }; }
    return {};
  };
}

// ── Starter websites (platform/starters, control-room/starterSites.js): `?starters=aurel-editorial*,juniper-catalogue`
// offers those starters in that order, a trailing * marks one New; the rest are hidden. None without it (every starter). ──
{
  const listed = (new URLSearchParams(window.location.search).get("starters") || "").split(",").filter(Boolean);
  const order = listed.map((id) => id.replace(/\*$/, ""));
  const choice = listed.length ? { order, hidden: [], fresh: listed.filter((id) => id.endsWith("*")).map((id) => id.slice(0, -1)), known: order } : null;
  startersData.watch = (onChange) => { onChange(choice); return () => {}; };
}

// ── Settings › General › Ways to sell (beta): `?ways=events,classes` are the ways the platform turned on for the shop
// (none without it, so the section stays hidden). In memory. ──
{
  const allowed = waysIn(Object.fromEntries((new URLSearchParams(window.location.search).get("ways") || "").split(",").map((id) => [id, true])));
  waysData.watchAllowed = (onChange) => { onChange(allowed); return () => {}; };
  // The fixture's owner has switched on every way the platform offers, so each page shows.
  waysData.watchChosen = (onChange) => { onChange(allowed); return () => {}; };
}

// ── What the platform's control room has switched off: `?off=reviews,till` takes those pages away, `?kept=giftcards` keeps the
// page with its "nobody new" line, `?closed=events` does the same for a way to sell. `?on=trywebsites` gives it a feature
// a shop only has when told. Nothing is off without them. ──
{
  const list = (name: string) => (new URLSearchParams(window.location.search).get(name) || "").split(",").filter(Boolean);
  const features = { off: [...list("off"), ...list("kept")], kept: list("kept"), on: list("on"), closed: Object.fromEntries(list("closed").map((id) => [id, true])) };
  featuresData.watch = (onChange) => { onChange(features); return () => {}; };
}

// ── Settings › General › Extra features: all on, so each page shows; `?extras=none` is a new shop, `?extras=trade` just that one. ──
{
  const asked = new URLSearchParams(window.location.search).get("extras");
  const extras = Object.fromEntries(EXTRA_FEATURES.map((f) => [f.id, asked === null || asked.split(",").includes(f.id)]));
  extrasData.watch = (onChange) => { onChange({ extras, featuresOff: (new URLSearchParams(window.location.search).get("off") || "").split(",") }); return () => {}; };
  extrasData.leftover = async () => false;
}

// ── Donations (beta, `?ways=giving&page=giving`): four gifts, one refunded, and a few blocked tries (`&giving=new`: none
// yet). In memory; changes answer at once. ──
{
  const DAY = 86_400_000;
  const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
  const gift = (id: string, name: string, email: string, amountMinor: number, days: number, extra: Partial<AdminGift> = {}): AdminGift => ({
    id, status: "paid", name, email, anonymous: false, honour: null, note: "", amountMinor, feeMinor: 0, chargedMinor: amountMinor, currency: "CAD",
    createdAt: ago(days), paidAt: ago(days), refundedAt: "", test: false, ...extra,
  });
  let gifts: AdminGift[] = new URLSearchParams(window.location.search).get("giving") === "new" ? [] : [
    gift("g1", "Ada Example", "ada@example.com", 5000, 1, { feeMinor: 176, chargedMinor: 5176, note: "Your books got me through a long winter. Keep printing!", fundraiserId: "f1",
      reward: { id: "rw2", title: "Signed print", ships: true, when: "January", sentAt: "" },
      shipTo: { name: "Ada Example", street: "12 Example St", street2: "", city: "Toronto", state: "ON", zip: "M6G 3H1", country: "CA" } }),
    gift("g2", "Ben Example", "ben@example.com", 2500, 4, { anonymous: true, honour: { kind: "memory", name: "Grace Example" }, receiptAsked: true,
      receipt: { number: "2026-00002", year: 2026, issuedOn: ago(4).slice(0, 10), receivedOn: ago(4).slice(0, 10), eligibleMinor: 2500, currency: "CAD", name: "Ben Example",
        address: { street: "12 Sample St", street2: "", city: "Toronto", state: "ON", zip: "M5V 1A1", country: "CA" }, status: "issued", cancelledOn: "", replaces: "", test: false } }),
    gift("g3", "Cleo Example", "cleo@example.com", 1000, 12, { fundraiserId: "f1", reward: { id: "rw1", title: "Thank-you postcard", ships: false, when: "", sentAt: ago(10) } }),
    gift("g4", "Dev Example", "dev@example.com", 2500, 40, { status: "refunded", refundedAt: ago(39), receiptAsked: true,
      receipt: { number: "2026-00001", year: 2026, issuedOn: ago(40).slice(0, 10), receivedOn: ago(40).slice(0, 10), eligibleMinor: 2500, currency: "CAD", name: "Dev Example",
        address: { street: "3 Example Ave", street2: "", city: "Toronto", state: "ON", zip: "M6G 1A1", country: "CA" }, status: "cancelled", cancelledOn: ago(39).slice(0, 10), replaces: "", test: false } }),
  ];
  if (gifts.length && new URLSearchParams(window.location.search).get("busy")) {
    gifts = [...gifts, ...([["Priya Nair", 4000, 33], ["Tom Wells", 1500, 48], ["Jules Martin", 10000, 52], ["Priya Nair", 2500, 71], ["Hana Ito", 6000, 80], ["Ivo Marsh", 2000, 104], ["Lena Voss", 7500, 133]] as [string, number, number][])
      .map(([name, minor, days], i) => gift(`gb${i}`, name, `${name.split(" ")[0].toLowerCase()}@example.com`, minor, days))].sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  }
  let settings = cleanGivingSettings({ amounts: [1000, 2500, 5000, 10000],
    charity: { number: "123456789 RR 0001", name: "Sample Press Arts Society", address: "1 Sample St, Toronto ON M6G 1A1", signer: "Ada Example, Treasurer" } });
  const today = new Date().toISOString().slice(0, 10);
  const fund = (id: string, f: Partial<AdminFundraiser>): AdminFundraiser => ({
    id, title: "", story: "", goalMinor: 100000, raisedMinor: 0, supporters: 0, endsOn: dayAfter(today, 20), state: "live", status: "live",
    wall: [], showWall: true, rewards: [], createdAt: ago(10), startedAt: ago(10), endedAt: "", ...f,
  });
  let funds: AdminFundraiser[] = !gifts.length ? [] : [
    fund("f1", { title: "Reprint our first book", story: "Our first book sold out in a month. Help us print 500 more on the same paper.", goalMinor: 300000, raisedMinor: 187500, supporters: 42,
      wall: [{ name: "Ada Example", at: ago(1) }, { name: "Cleo Example", at: ago(3) }],
      rewards: [
        { id: "rw1", title: "Thank-you postcard", description: "A risograph postcard with a note from us.", minMinor: 1000, limit: 0, ships: false, when: "", taken: 18 },
        { id: "rw2", title: "Signed print", description: "An A4 print from the book, signed and numbered.", minMinor: 5000, limit: 25, ships: true, when: "January", taken: 21 },
        { id: "rw3", title: "Your name in the book", description: "", minMinor: 15000, limit: 10, ships: false, when: "Spring 2027", taken: 10 },
      ] }),
    fund("f0", { title: "A new risograph drum", goalMinor: 150000, raisedMinor: 162000, supporters: 51, state: "ended", status: "ended", endsOn: dayAfter(today, -60), endedAt: ago(60) }),
  ];
  // Updates to supporters (G2c): one sent on the running fundraiser and one on the past one.
  let updates: FundraiserUpdate[] = !gifts.length ? [] : [
    { id: "u1", fundraiserId: "f1", subject: "Halfway there, thank you!", status: "sent", audience: 30, sent: 30, failed: 0, createdAt: ago(6), finishedAt: ago(6), lastError: "" },
    { id: "u0", fundraiserId: "f0", subject: "The new drum is here", status: "sent", audience: 51, sent: 50, failed: 1, createdAt: ago(40), finishedAt: ago(40), lastError: "" },
  ];
  const updatesBy = () => updates.reduce<Record<string, FundraiserUpdate[]>>((all, u) => ({ ...all, [u.fundraiserId]: [...(all[u.fundraiserId] || []), u] }), {});
  givingData.admin = async (op, body) => {
    if (op === "updateCount") return { ok: true, audience: (funds.find((f) => f.id === body.fundraiserId)?.supporters || 0) };
    if (op === "updateTest" || op === "updateSend") {
      if (!String(body.subject || "").trim()) throw Object.assign(new Error("Give the update a subject line."), { code: "subject" });
      if (!String(body.body || "").trim()) throw Object.assign(new Error("Write something in the update before sending it."), { code: "body" });
      if (op === "updateTest") return { ok: true, to: "owner@example.com" };
      const audience = funds.find((f) => f.id === body.fundraiserId)?.supporters || 0;
      const update: FundraiserUpdate = { id: `u${Date.now()}`, fundraiserId: String(body.fundraiserId), subject: String(body.subject).trim(), status: "queued", audience, sent: 0, failed: 0, createdAt: new Date().toISOString(), finishedAt: "", lastError: "" };
      updates = [update, ...updates];
      return { ok: true, update };
    }
    if (op === "updateCancel" || op === "updateResume") {
      updates = updates.map((u) => (u.id === body.id ? { ...u, status: op === "updateCancel" ? "cancelled" as const : "queued" as const, lastError: "" } : u));
      return { ok: true, update: updates.find((u) => u.id === body.id) };
    }
    if (op === "saveFundraiser") {
      const before = funds.find((f) => f.id === body.id);
      const clean = cleanFundraiser(body.fundraiser, today, before?.rewards || []);
      if ("problem" in clean) throw Object.assign(new Error(clean.problem), { code: clean.field });
      const id = String(body.id || `f${Date.now()}`);
      const was = funds.find((f) => f.id === id);
      const status = body.start === true || was?.status === "live" ? "live" : "draft";
      const next = fund(id, { ...was, ...clean, showWall: clean.wall, wall: was?.wall || [], status, state: status, startedAt: status === "live" ? was?.startedAt || new Date().toISOString() : "" });
      funds = [next, ...funds.filter((f) => f.id !== id)];
      return { ok: true, fundraiser: next };
    }
    if (op === "endFundraiser") {
      const was = funds.find((f) => f.id === body.id);
      if (was?.state === "draft") { funds = funds.filter((f) => f.id !== body.id); return { ok: true, removed: true }; }
      const next = was && { ...was, state: "ended" as const, status: "ended" as const, endedAt: new Date().toISOString() };
      funds = funds.map((f) => (f.id === body.id && next ? next : f));
      return { ok: true, fundraiser: next };
    }
    if (op === "list") {
      const paid = gifts.filter((g) => g.status === "paid" && !g.test);
      const month = new Date().toISOString().slice(0, 7);
      return {
        currency: "CAD", settings, gifts, minMinor: 500, maxMinor: 1_000_000,
        totals: { givenMinor: paid.reduce((a, g) => a + g.amountMinor, 0), monthMinor: paid.filter((g) => g.paidAt.startsWith(month)).reduce((a, g) => a + g.amountMinor, 0), gifts: paid.length, givers: new Set(paid.map((g) => g.email)).size },
        blocked: gifts.length ? { tooSmall: 3, tooMany: 1, bot: 11, total: 15 } : { tooSmall: 0, tooMany: 0, bot: 0, total: 0 },
        fundraisers: funds, today, updates: updatesBy(),
      };
    }
    if (op === "rewardSent") {
      gifts = gifts.map((g) => (g.id === body.giftId && g.reward ? { ...g, reward: { ...g.reward, sentAt: body.sent === false ? "" : new Date().toISOString() } } : g));
      return { ok: true, gift: gifts.find((g) => g.id === body.giftId) };
    }
    if (op === "saveSettings") {
      const c = cleanCharity(body.settings && (body.settings as { charity?: unknown }).charity);
      if ("problem" in c) throw Object.assign(new Error(c.problem), { code: c.field });
      settings = cleanGivingSettings(body.settings); return { ok: true, settings };
    }
    if (op === "reissueReceipt") {
      const g = gifts.find((x) => x.id === body.giftId);
      if (!g?.receipt) throw new Error("Only a paid gift with a receipt can have it corrected.");
      const address = cleanReceiptAddress(body.address);
      if (!address) throw Object.assign(new Error("Fill in the giver's full address for the receipt."), { code: "address" });
      const next = { ...g.receipt, number: "2026-00003", replaces: g.receipt.number, name: String(body.name), address, issuedOn: new Date().toISOString().slice(0, 10) };
      gifts = gifts.map((x) => (x.id === g.id ? { ...x, receipt: next, receiptHistory: [{ ...g.receipt!, status: "cancelled" as const }] } : x));
      return { ok: true, gift: gifts.find((x) => x.id === g.id) };
    }
    if (op === "refund") {
      gifts = gifts.map((g) => (g.id === body.giftId ? { ...g, status: "refunded" as const, refundedAt: new Date().toISOString() } : g));
      return { ok: true, gift: gifts.find((g) => g.id === body.giftId) };
    }
    return { ok: true };
  };
}

// ── Members (beta, `?ways=memberships&page=memberships`): two plans and five members, one whose payment failed
// (`&members=new`: none yet; `&members=square`: card payments that can't take memberships). In memory. ──
{
  const DAY = 86_400_000;
  const at = (days: number) => new Date(Date.now() + days * DAY).toISOString();
  const query = new URLSearchParams(window.location.search).get("members") || "";
  let plans: AdminPlan[] = query === "new" ? [] : [
    { id: "plan-friends", name: "Friends of the press", description: "Keep the press running.", perks: ["A new print each season", "Early tickets to launches", "First look at new books"], interval: "month", priceMinor: 1500, trialDays: 14, currency: "CAD", hidden: false, members: 3, memberPercent: 10 },
    { id: "plan-patrons", name: "Patrons", description: "", perks: ["Every book we publish, posted to you", "Your name in the back of each book"], interval: "year", priceMinor: 25000, trialDays: 0, currency: "CAD", hidden: false, members: 1, memberPercent: 0, box: { items: [{ bookId: "b1", quantity: 1 }, { bookId: "b2", variantId: "v2", quantity: 1 }], cutoffDay: 15 } },
  ];
  const friends = { name: "Friends of the press", interval: "month" as const, priceMinor: 1500, trialDays: 14, currency: "CAD" };
  const member = (id: string, name: string, email: string, state: AdminMember["state"], extra: Partial<AdminMember> = {}): AdminMember => ({
    id, state, plan: friends, planId: "plan-friends", name, email, periodEnd: at(12), trialEnd: "", card: { brand: "visa", last4: "4242" },
    startedAt: at(-80), endedAt: "", createdAt: at(-80), checkedAt: at(0), test: false, cardPending: false, ...extra,
  });
  let members: AdminMember[] = query === "new" ? [] : [
    member("m1", "Ada Example", "ada@example.com", "active"),
    member("m2", "Ben Example", "ben@example.com", "pastDue", { card: { brand: "visa", last4: "0341" } }),
    member("m3", "Cleo Example", "cleo@example.com", "trial", { trialEnd: at(9), startedAt: at(-5), periodEnd: at(9) }),
    member("m4", "Dev Example", "dev@example.com", "ending", { plan: { name: "Patrons", interval: "year", priceMinor: 25000, trialDays: 0, currency: "CAD" }, planId: "plan-patrons", periodEnd: at(40), card: { brand: "mastercard", last4: "4444" }, box: true, address: { name: "Dev Example", line1: "12 Sample Street", line2: "", city: "Toronto", state: "ON", postalCode: "M5V 2T6", country: "CA" }, lastBoxMonth: "2026-10", lastBoxOrder: "BOX-m4-2026-10", boxProblem: { month: "2026-11", text: "One of the box's products is sold out.", at: at(-1) } }),
    member("m6", "Fay Example", "fay@example.com", "paused"),
    member("m7", "Gus Example", "gus@example.com", "active", { card: null, periodEnd: at(85), startedAt: at(-5), gift: { months: 3, from: "Ada Example" } }),
    member("m5", "Eli Example", "eli@example.com", "ended", { endedAt: at(-20), startedAt: at(-200) }),
  ];
  const live = (m: AdminMember) => ["trial", "active", "ending", "pastDue"].includes(m.state) && !m.test;
  let memberPosts = [
    { id: "post-2", title: "Winter print run", body: "We're printing the winter books this week.\n\nMembers get first pick: watch your inbox on Friday.", planIds: [] as string[], publishedAt: at(-2), updatedAt: at(-2), emailedTo: 4, emailedAt: at(-2) },
    { id: "post-1", title: "A studio visit for patrons", body: "Come and see the press running, on the first Saturday of December.", planIds: ["plan-patrons"], publishedAt: at(-12), updatedAt: at(-12), emailedTo: 0, emailedAt: "" },
  ];
  membersData.admin = async (op, body) => {
    if (op === "list") {
      const counted = members.filter(live);
      return {
        currency: "CAD", ready: query !== "square", members,
        plans: plans.map((p) => ({ ...p, members: counted.filter((m) => m.planId === p.id).length })),
        boxWarnings: query === "new" ? [] : [{ planId: "plan-patrons", planName: "Patrons", cutoffDay: 15, members: 1, month: "2026-11", short: [{ bookId: "b2", variantId: "v2", title: "Second book (Signed)", need: 1, have: 0 }] }],
        totals: { members: counted.length, monthlyMinor: counted.reduce((a, m) => a + (m.plan ? (m.plan.interval === "year" ? Math.round(m.plan.priceMinor / 12) : m.plan.priceMinor) : 0), 0), pastDue: counted.filter((m) => m.state === "pastDue").length },
      };
    }
    if (op === "savePlan") {
      const clean = cleanPlan(body.plan);
      if ("problem" in clean) throw Object.assign(new Error(clean.problem), { code: clean.field });
      const id = String(body.id || `plan-${Date.now()}`);
      const was = plans.find((p) => p.id === id);
      if (was && (was.priceMinor !== clean.plan.priceMinor || was.interval !== clean.plan.interval)) throw Object.assign(new Error("A plan's price and how often it is paid can't change after it is made."), { code: "price" });
      const { gifts, ...rest } = clean.plan;
      const next: AdminPlan = { ...rest, id, currency: "CAD", members: was?.members || 0, ...(gifts ? { gifts: GIFT_MONTHS.map((months) => ({ months, priceMinor: giftPriceMinor(rest, months) })) } : {}) };
      plans = was ? plans.map((p) => (p.id === id ? next : p)) : [...plans, next];
      return { ok: true, id };
    }
    if (op === "payments") {
      const paid = (id: string, plan: string, amountMinor: number, days: number) => ({ id, membershipId: "m1", plan, amountMinor, currency: "CAD", paidAt: at(days), test: false });
      return { currency: "CAD", payments: query === "new" ? [] : [paid("in_f1", "Friends of the press", 1500, -50), paid("in_f2", "Friends of the press", 1500, -20), paid("in_p1", "Patrons", 25000, -40)] };
    }
    if (op === "writeMember") return writeSome(body, 1);
    if (op === "posts") return { posts: query === "new" ? [] : memberPosts };
    if (op === "savePost") {
      const p = body.post as { title: string; body: string; planIds: string[]; email: boolean };
      const was = memberPosts.find((x) => x.id === body.id);
      const next = { id: String(body.id || `post-${Date.now()}`), title: p.title, body: p.body, planIds: p.planIds, publishedAt: was?.publishedAt || new Date().toISOString(), updatedAt: new Date().toISOString(), emailedTo: was?.emailedTo || (p.email ? 4 : 0), emailedAt: was?.emailedAt || (p.email ? new Date().toISOString() : "") };
      memberPosts = was ? memberPosts.map((x) => (x.id === next.id ? next : x)) : [next, ...memberPosts];
      return { ok: true, post: next };
    }
    if (op === "deletePost") { memberPosts = memberPosts.filter((x) => x.id !== body.id); return { ok: true }; }
    if (op === "endNow" || op === "refresh") {
      members = members.map((m) => (m.id === body.id && op === "endNow" ? { ...m, state: "ended" as const, endedAt: new Date().toISOString() } : m));
      return { ok: true, member: members.find((m) => m.id === body.id) };
    }
    return { ok: true, membershipsLive: true };
  };
}

// ── Rentals (beta, `?ways=rentals&page=rentals`): a camera kit by the hour and two kayaks by the day, with rentals
// coming up, one out now and one late (`&rentals=new`: none yet). In memory. ──
{
  const H = 3_600_000;
  const day0 = new Date(new Date().toDateString()).getTime();
  const fresh = new URLSearchParams(window.location.search).get("rentals") === "new";
  let items: RentalItem[] = fresh ? [] : [
    cleanRentalItem({ name: "Camera kit", description: "Body, two lenses, batteries and a bag.", units: 2, basis: "hour", hourMinor: 2000, dayMinor: 9000, minLength: 2, maxLength: 8, cleanMinutes: 30, opens: "09:00", closes: "18:00", chargeTax: true, depositMinor: 30000, lateFeeMinor: 1500 }, "kit00001") as RentalItem,
    cleanRentalItem({ name: "Kayak", units: 4, basis: "day", dayMinor: 4500, weekMinor: 22000, minLength: 1, maxLength: 14, opens: "08:00", closes: "19:00", repair: [3], gone: [4] }, "kayak001") as RentalItem,
  ];
  const r = (id: string, itemId: string, unit: number, startMs: number, endMs: number, status: AdminRental["status"], name: string, chargedMinor: number): AdminRental => ({
    id, status, itemId, itemName: itemId === "kit00001" ? "Camera kit" : "Kayak", unit, startMs, endMs, length: itemId === "kit00001" ? Math.round((endMs - startMs) / H) : Math.round((endMs - startMs) / (24 * H)) + 1,
    basis: itemId === "kit00001" ? "hour" : "day", name, email: `${name.split(" ")[0].toLowerCase()}@example.com`, totalMinor: chargedMinor, taxMinor: itemId === "kit00001" ? Math.round(chargedMinor * 0.115) : 0, chargedMinor, currency: "CAD",
    refundedMinor: 0, test: false, createdAt: new Date(day0 - 3 * 24 * H).toISOString(), paidAt: new Date(day0 - 2 * 24 * H).toISOString(), pickedUpAt: "", returnedAt: "", holdUntil: "",
  });
  let rentals: AdminRental[] = fresh ? [] : [
    r("r1", "kit00001", 1, day0 + 10 * H, day0 + 14 * H, "out", "Ada Example", 8000),
    r("r2", "kit00001", 2, day0 + 24 * H + 9 * H, day0 + 24 * H + 17 * H, "paid", "Ben Example", 9000),
    r("r3", "kayak001", 1, day0 - 2 * 24 * H + 8 * H, day0 - 24 * H + 9 * H, "out", "Cleo Example", 9000),
    r("r4", "kayak001", 2, day0 + 2 * 24 * H + 8 * H, day0 + 5 * 24 * H + 19 * H, "paid", "Dev Example", 18000),
    r("r5", "kit00001", 1, day0 + 3 * 24 * H + 12 * H, day0 + 3 * 24 * H + 14 * H, "paid", "Eli Example", 4000),
    // R2: a kit brought back three hours late yesterday, its card kept for the deposit, one fee already charged.
    { ...r("r6", "kit00001", 2, day0 - 24 * H + 10 * H, day0 - 24 * H + 13 * H, "returned", "Fay Example", 6000), returnedAt: new Date(day0 - 24 * H + 16 * H).toISOString(),
      depositMinor: 30000, lateFeeMinor: 1500, card: "Visa ending 4242", feeRoomMinor: 25000, lateBy: 3, suggestedLateMinor: 4500,
      fees: [{ amountMinor: 5000, reason: "damage", note: "Cracked lens hood", at: new Date(day0 - 20 * H).toISOString(), by: "owner@example.com" }], extrasPaid: [], payLinks: [] },
  ];
  rentalsData.admin = async (op, body) => {
    if (op === "list") return { zone: "America/Toronto", currency: "CAD", items, rentals };
    if (op === "saveItem") {
      const id = String((body.item as { id?: string })?.id || `item${Date.now()}`);
      const clean = cleanRentalItem(body.item, id);
      if ("problem" in clean) throw new Error(clean.problem);
      items = items.some((i) => i.id === id) ? items.map((i) => (i.id === id ? clean : i)) : [...items, clean];
      return { ok: true, item: clean };
    }
    if (op === "deleteItem") { items = items.filter((i) => i.id !== body.id); return { ok: true }; }
    if (op === "pickedUp" || op === "returned" || op === "cancel") {
      const status = op === "pickedUp" ? "out" : op === "returned" ? "returned" : "cancelled";
      rentals = rentals.map((x) => (x.id === body.id ? { ...x, status, ...(op === "cancel" ? { refundedMinor: x.chargedMinor } : {}) } : x));
      return { ok: true, rental: rentals.find((x) => x.id === body.id) };
    }
    if (op === "writeRenter") return writeSome(body, 1);
    if (op === "chargeFee" || op === "payLink") return { ok: true, url: "https://pay.example/sample" };
    if (op === "unitState") {
      // Like the server: a unit's coming rentals need another unit; a gone unit with one waits for the owner's say.
      const unit = Number(body.unit);
      const coming = rentals.filter((x) => x.itemId === body.itemId && x.unit === unit && x.status === "paid" && x.startMs > Date.now());
      if (body.state !== "ok" && coming.length && body.state === "gone" && !body.cancelStuck) throw Object.assign(new Error("A rental can't move."), { code: "stuck", stuck: coming });
      items = items.map((i) => {
        if (i.id !== body.itemId) return i;
        const repair = (i.repair || []).filter((n) => n !== unit);
        const gone = (i.gone || []).filter((n) => n !== unit);
        if (body.state === "repair") repair.push(unit);
        if (body.state === "gone") gone.push(unit);
        return { ...i, repair, gone, goneWhy: { ...((i as { goneWhy?: object }).goneWhy || {}), ...(body.state === "gone" ? { [unit]: { why: body.why } } : {}) } } as RentalItem;
      });
      const cancelled = body.cancelStuck ? coming.length : 0;
      if (cancelled) rentals = rentals.map((x) => (coming.includes(x) ? { ...x, status: "cancelled", refundedMinor: x.chargedMinor } : x));
      return { ok: true, moved: body.state === "repair" ? coming.length : 0, cancelled, failed: [] };
    }
    return { ok: true, rentalsLive: true };
  };
}

// ── Events (beta, `?ways=events&page=events`): three coming events and one past, with a guest list (`&events=new`:
// none yet). In memory; changes answer at once. ──
{
  const DAY = 86_400_000;
  const at = (days: number, hour: number) => { const d = new Date(Date.now() + days * DAY); d.setUTCHours(hour, 0, 0, 0); return d.toISOString(); };
  const kind = (id: string, name: string, priceMinor: number, places: number) => ({ id, name, priceMinor, places, maxPerOrder: 10 });
  const made = (id: string, title: string, start: string, venue: string, status: AdminEvent["status"], tickets: AdminEvent["tickets"], sold: Record<string, number>): AdminEvent => {
    const soldTotal = Object.values(sold).reduce((a, b) => a + b, 0);
    return {
      id, title, description: "Doors half an hour before. Drinks and a short reading.", start, end: "", venue, address: "12 Sample Street", onlineUrl: "", photo: "", status, chargeTax: false, tickets,
      sold, soldTotal, placesTotal: tickets.reduce((a, t) => a + t.places, 0), left: Object.fromEntries(tickets.map((t) => [t.id, t.places - (sold[t.id] || 0)])),
      paidMinor: tickets.reduce((a, t) => a + t.priceMinor * (sold[t.id] || 0), 0), orders: Math.ceil(soldTotal / 2),
    };
  };
  let events: AdminEvent[] = new URLSearchParams(window.location.search).get("events") === "new" ? [] : [
    { ...made("evt-launch", "Autumn launch party", at(9, 23), "The shop", "live", [kind("g", "General", 1500, 60), kind("s", "Supporter", 3000, 20)], { g: 34, s: 9 }), photo: "/samples/home/banner.webp",
      extras: [{ id: "prog", name: "Printed programme", priceMinor: 500, maxPerOrder: 10 }, { id: "drink", name: "Welcome drink", priceMinor: 800, maxPerOrder: 4 }], feeMinor: 100 },
    { ...made("evt-workshop", "Zine-making workshop", at(16, 18), "Back room", "live", [kind("g", "Place at the table", 4500, 12)], { g: 12 }), photo: "/samples/books/story.webp" },
    made("evt-reading", "Winter reading night", at(30, 0), "Online", "draft", [kind("g", "Free place", 0, 100)], {}),
    made("evt-market", "Summer market day", at(-40, 15), "Market hall", "live", [kind("g", "Entry", 500, 200)], { g: 143 }),
  ];
  const guests: TicketOrder[] = [
    ["Ada Example", "ada@example.com", 2, "g"], ["Ben Example", "ben@example.com", 1, "s"], ["Cleo Example", "cleo@example.com", 3, "g"],
  ].map(([name, email, count, ticketId], i) => ({
    id: `ord-${i}`, status: "paid" as const, eventId: "evt-launch", name: String(name), email: String(email),
    lines: [{ ticketId: String(ticketId), name: ticketId === "s" ? "Supporter" : "General", qty: Number(count), priceMinor: ticketId === "s" ? 3000 : 1500 }],
    ticketCount: Number(count), totalMinor: Number(count) * (ticketId === "s" ? 3000 : 1500), taxMinor: 0, chargedMinor: Number(count) * (ticketId === "s" ? 3000 : 1500), currency: "CAD",
    tickets: Array.from({ length: Number(count) }, (_, n) => ({ code: `${"KRTW MPQZ HNDB".split(" ")[i]}-${"2345 6789 ABCD".split(" ")[n]}`, ticketId: String(ticketId), name: ticketId === "s" ? "Supporter" : "General" })),
    createdAt: at(-2, 14), paidAt: at(-2, 14), test: false,
    ...(i === 0 ? { extras: [{ extraId: "prog", name: "Printed programme", qty: 1, priceMinor: 500 }, { extraId: "drink", name: "Welcome drink", qty: 2, priceMinor: 800 }], extrasMinor: 2100, feeMinor: 200, totalMinor: 5300, chargedMinor: 5300 } : {}),
    ...(i === 2 ? { discount: { code: "EARLY", amountMinor: 900 }, totalMinor: 3600, chargedMinor: 3600 } : {}),
  }));
  // Forty more tickets sold over the last seven weeks, so an event's own page has something to draw.
  const FIRST = "Dana Eli Fay Gus Hana Ivo Jun Kit Lea Milo Nora Omar Pia Quin Rosa Sam Tess".split(" ");
  FIRST.forEach((name, i) => guests.push({
    ...guests[0], id: `ord-more-${i}`, name: `${name} Example`, email: `${name.toLowerCase()}@example.com`, extras: undefined, extrasMinor: undefined, feeMinor: undefined, discount: null,
    ...(i % 3 === 1 ? { lines: [{ ticketId: "s", name: "Supporter", qty: 2, priceMinor: 3000 }], ticketCount: 2, totalMinor: 6000, chargedMinor: 6000, tickets: [0, 1].map((n) => ({ code: `W${"ABCDEFGHJKLMNPQRST"[i]}${n}K-7QM2`, ticketId: "s", name: "Supporter" })) }
      : { lines: [{ ticketId: "g", name: "General", qty: 2, priceMinor: 1500 }], ticketCount: 2, totalMinor: 3000, chargedMinor: 3000, tickets: [0, 1].map((n) => ({ code: `W${"ABCDEFGHJKLMNPQRST"[i]}${n}K-7QM2`, ticketId: "g", name: "General" })) }),
    createdAt: at(-[48, 45, 41, 39, 33, 30, 26, 24, 20, 17, 13, 11, 9, 6, 4, 3, 1][i], 14), paidAt: at(-[48, 45, 41, 39, 33, 30, 26, 24, 20, 17, 13, 11, 9, 6, 4, 3, 1][i], 14),
    notes: [{ id: "note-1", at: at(-10, 15), subject: "Doors open at half past six" }],
  }));
  // One past event's guests, all let in, for the thank-you note.
  if (events.some((e) => e.id === "evt-market")) guests.push(...["Uma", "Vic", "Wren"].map((name, i) => ({ ...guests[0], id: `ord-past-${i}`, eventId: "evt-market", name: `${name} Example`, email: `${name.toLowerCase()}@example.com`, extras: undefined, feeMinor: undefined, chargedMinor: 1000, totalMinor: 1000, paidAt: at(-50 + i * 3, 14), tickets: [0, 1].map((n) => ({ code: `P${i}${n}K-7QM2`, ticketId: "g", name: "Entry", usedAt: at(-40, 16) })) })));
  eventsData.admin = async (op, body) => {
    if (op === "list") return { zone: "America/Toronto", currency: "CAD", events };
    if (op === "saveEvent") {
      const e = body.event as AdminEvent;
      const old = events.find((x) => x.id === e.id);
      const next = { ...made(e.id || `evt-${Date.now()}`, e.title, e.start, e.venue, e.status, e.tickets, old?.sold || {}), extras: e.extras ?? [], feeMinor: e.feeMinor, photo: e.photo, description: e.description, address: e.address, onlineUrl: e.onlineUrl };
      events = old ? events.map((x) => (x.id === next.id ? next : x)) : [...events, next];
      return { ok: true, event: next };
    }
    if (op === "deleteEvent") { events = events.filter((x) => x.id !== body.id); return { ok: true }; }
    if (op === "orders") return { orders: guests.filter((g) => g.eventId === body.eventId) };
    if (op === "writeGuests") {
      const all = guests.filter((g) => g.eventId === body.eventId && (!body.orderIds || (body.orderIds as string[]).includes(g.id)));
      return writeSome(body, all.length, () => all.forEach((g) => { g.notes = [...(g.notes || []).filter((n) => n.id !== body.messageId), { id: String(body.messageId), at: new Date().toISOString(), subject: String(body.subject) }]; }));
    }
    if (op === "moveOrder") {
      const order = guests.find((g) => g.id === body.orderId);
      const target = events.find((e) => e.id === body.toEventId);
      if (!order || !target) throw Object.assign(new Error("Choose another event to move them to."), { code: "event" });
      const kinds = body.kinds as Record<string, string>;
      const nameOf = (id: string) => target.tickets.find((k) => k.id === id)?.name || "";
      const shift = (e: AdminEvent, counts: Record<string, number>, sign: number) => {
        const sold = { ...e.sold }; const left = { ...e.left };
        for (const [id, n] of Object.entries(counts)) { sold[id] = (sold[id] || 0) + sign * n; left[id] = (left[id] || 0) - sign * n; }
        const n = Object.values(counts).reduce((a, b) => a + b, 0);
        return { ...e, sold, left, soldTotal: e.soldTotal + sign * n, orders: e.orders + sign, paidMinor: e.paidMinor + sign * order.chargedMinor };
      };
      const leaving: Record<string, number> = {}; const arriving: Record<string, number> = {};
      for (const t of order.tickets) { leaving[t.ticketId] = (leaving[t.ticketId] || 0) + 1; arriving[kinds[t.ticketId]] = (arriving[kinds[t.ticketId]] || 0) + 1; }
      const from = order.eventId;
      events = events.map((e) => (e.id === from ? shift(e, leaving, -1) : e.id === target.id ? shift(e, arriving, 1) : e));
      Object.assign(order, { eventId: target.id, tickets: order.tickets.map((t) => ({ code: t.code, ticketId: kinds[t.ticketId], name: nameOf(kinds[t.ticketId]) })) });
      await new Promise((r) => setTimeout(r, 400));
      return { ok: true, told: true, order: { ...order } };
    }
    if (op === "checkIn") {
      const code = String(body.code || "");
      const order = guests.find((g) => g.tickets.some((t) => t.code === code));
      if (!order) throw Object.assign(new Error("No ticket has that code. Check the letters and try again."), { code: "unknown_code" });
      const index = order.tickets.findIndex((t) => t.code === code);
      const ticket = order.tickets[index];
      const undo = body.value === false;
      const already = !undo && !!ticket.usedAt;
      if (undo) ticket.usedAt = ""; else if (!already) ticket.usedAt = new Date().toISOString();
      const arrived = guests.reduce((sum, g) => sum + g.tickets.filter((t) => t.usedAt).length, 0);
      events = events.map((e) => (e.id === "evt-launch" ? { ...e, arrived } : e));
      return { ok: true, already, arrived, ticket: { code, kind: ticket.name, usedAt: ticket.usedAt || "", orderId: order.id, eventId: order.eventId, eventTitle: "Autumn launch party", name: order.name, number: index + 1, of: order.tickets.length, arrivedOfOrder: order.tickets.filter((t) => t.usedAt).length } };
    }
    if (op === "cancelEvent") {
      events = events.map((e) => (e.id === body.id ? { ...e, status: "cancelled" as const } : e));
      const open = guests.filter((g) => g.eventId === body.id && g.status === "paid").slice(0, 2);
      let amountMinor = 0;
      for (const g of open) {
        const back = body.money === false ? 0 : Math.max(0, g.chargedMinor - (g.refundedMinor || 0));
        amountMinor += back;
        Object.assign(g, { refundedTickets: (g.refundedTickets || 0) + g.tickets.length, tickets: [], refundedMinor: (g.refundedMinor || 0) + back, status: "refunded", refundedAt: new Date().toISOString() });
      }
      await new Promise((r) => setTimeout(r, 500));
      return { ok: true, done: open.length, amountMinor, failed: [], left: guests.filter((g) => g.eventId === body.id && g.status === "paid").length };
    }
    if (op === "refund") {
      const order = guests.find((g) => g.id === body.orderId);
      if (!order || order.status !== "paid") throw Object.assign(new Error("That order has no tickets to refund."), { code: "not_found" });
      const codes = (body.codes as string[] | undefined) || order.tickets.map((t) => t.code);
      const counts: Record<string, number> = {};
      for (const t of order.tickets) if (codes.includes(t.code)) counts[t.ticketId] = (counts[t.ticketId] || 0) + 1;
      const tickets = order.tickets.filter((t) => !codes.includes(t.code));
      const amountMinor = body.money === false ? 0 : refundMinorFor(order, counts, tickets.length);
      Object.assign(order, {
        tickets, refundedMinor: (order.refundedMinor || 0) + amountMinor, refundedTickets: (order.refundedTickets || 0) + codes.length,
        ...(tickets.length ? {} : { status: "refunded", refundedAt: new Date().toISOString() }),
      });
      return { ok: true, amountMinor, order: { ...order } };
    }
    return { ok: true };
  };
}

// ── Stockroom › QR codes (?page=stockroom/qrcodes): two items with a card payment link, one without, and one own code
// kept in memory (nothing reaches Firestore). ──
if (/page=stockroom(\/|%2F)qrcodes/.test(window.location.search) && !EMPTY_STOCKROOM) {
  stockroomApi.load = async (): Promise<StockroomRecords> => ({
    books: [
      { id: "salt-hours", title: "Salt Hours", author: "Ada Example", listPrice: 20, stripeLink: "https://buy.stripe.com/test_salt" },
      { id: "night-songs", title: "Night Songs", author: "Ben Example", listPrice: 18, paymentLink: "https://paypal.me/yourpress/18" },
      { id: "ink-maps", title: "Ink Maps", author: "Cleo Example", listPrice: 22 },
    ],
    states: { "salt-hours": { hist: [] }, "night-songs": { hist: [] }, "ink-maps": { hist: [] } }, taxCenter: null,
  });
  let own = [{ id: "c1", name: "Join the mailing list", url: "https://example.com/newsletter" }];
  qrCodesStore.load = async () => own;
  qrCodesStore.save = async (codes) => { own = codes; };
}

// ── Bookkeeping › Receipts › Receipts by email (beta): `?receipts=soon|off|code|batch|reading|none` (default: on, three waiting; receiptBatch.ts). In memory. ──
{
  const mode = new URLSearchParams(window.location.search).get("receipts") || "on";
  const address = "receipts+yourpress.kqmtrwzd@colophon.example";
  const waiting: WaitingReceipt[] = [
    { id: "msg-print-1", from: '"Example Print Co." <billing@print.example>', subject: "Invoice 2291 for your print run", receivedAt: "2026-11-11T15:02:00.000Z", facts: { vendor: "Example Print Co.", what: "Print run, 200 copies", date: "2026-11-10", total: "412.50", tax: "47.45", currency: "CAD", number: "2291" }, looksLike: true, hasFile: true, fileName: "invoice-2291.pdf", snippet: "Thank you for your order. Your invoice 2291 is attached" },
    { id: "msg-post-2", from: "Example Post <no-reply@post.example>", subject: "Your receipt", receivedAt: "2026-11-12T09:40:00.000Z", facts: { vendor: "Example Post", what: "Postage", date: "2026-11-12", total: "18.20", currency: "CAD" }, looksLike: true, hasFile: false, fileName: "", snippet: "Receipt for 2 parcels sent today. Total paid 18.20" },
    { id: "msg-news-3", from: "Paper Fair News <hello@fair.example>", subject: "Table bookings open next week", receivedAt: "2026-11-12T11:15:00.000Z", facts: {}, looksLike: false, hasFile: false, fileName: "", snippet: "Bookings for the spring fair open on Monday" },
  ];
  let view: InboxView = {
    available: mode !== "soon", on: mode === "on" || mode === "code" || mode === "none", address: mode === "soon" || mode === "off" ? "" : address,
    checkedAt: new Date(Date.now() - 4 * 60000).toISOString(), gmailCode: mode === "code" ? { code: "482913076", from: "owner@example.com" } : null,
    waiting: mode === "on" ? waiting : [],
  };
  const set = (patch: Partial<InboxView>) => (view = { ...view, ...patch });
  receiptInboxApi.status = async () => view;
  receiptInboxApi.check = async () => set({ checkedAt: new Date().toISOString() });
  receiptInboxApi.start = async () => set({ on: true, address });
  receiptInboxApi.stop = async () => set({ on: false });
  receiptInboxApi.newAddress = async () => set({ address: "receipts+yourpress.hvbnxcpl@colophon.example", gmailCode: null });
  receiptInboxApi.codeSeen = async () => set({ gmailCode: null });
  receiptInboxApi.done = async (id) => { set({ waiting: view.waiting.filter((w) => w.id !== id) }); };
  receiptInboxApi.file = async () => new File(["%PDF-1.4"], "receipt.pdf", { type: "application/pdf" });
  if (mode === "batch" || mode === "reading") showReceiptBatch(receiptInboxApi, address, mode === "reading");
}

// ── Orders › Bookings (beta): on, with three services and a week of sample bookings (`?bookings=off`: the platform hasn't
// turned it on; `?bookings=new`: on, nothing set up yet). In memory; changes answer at once. ──
{
  const mode = new URLSearchParams(window.location.search).get("bookings") || "on";
  const service = (id: string, name: string, minutes: number, priceMinor: number, order: number, extra: Partial<BookingService> = {}): BookingService => ({
    id, name, description: "", minutes, gapAfter: 15, priceMinor, payment: priceMinor ? "full" : "free", depositMinor: 0, depositPercent: 0, location: "456 Example Ave", active: true, order, questions: [], places: 1, classTimes: [], holdCard: false, lateFeeMinor: 0, meet: false, packVisits: 0, packPriceMinor: 0, packDays: 0, chargeTax: false, roomId: "", ...extra,
  });
  const CLASSES = (new URLSearchParams(window.location.search).get("ways") || "").split(",").includes("classes");
  const monday = (() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
  const COURSE_DAYS = [0, 7, 14, 21].map((n) => addDays(monday, 2 + n));
  // Sample service pictures (Service groups and photos): plain shapes drawn here, so the fixture needs no image files.
  const samplePhoto = (a: string, b: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="${a}"/><circle cx="78" cy="46" r="30" fill="${b}"/><rect x="14" y="70" width="70" height="36" fill="${b}" opacity=".7"/></svg>`)}`;
  let services: BookingService[] = mode === "new" ? [] : [
    service("review", "Portfolio review", 30, 0, 0, { group: "Advice", description: "Bring your zine or dummy for honest notes.", holdCard: true, lateFeeMinor: 2000, meet: true }),
    service("riso", "Risograph printing session", 60, 4500, 1, { group: "Printing", photo: samplePhoto("#ff48b0", "#0078bf"), location: "Print room", costMinor: 600, gapBefore: 15, chargeTax: true, packVisits: 5, packPriceMinor: 18000, packDays: 365, questions: [{ id: "q1", label: "What are you printing?", long: true, required: true }, { id: "q2", label: "How many copies?", long: false, required: false }] }),
    // With Classes on (`?ways=classes&page=classes`) the class is live and a second one runs two evenings a week.
    service("binding", "Bookbinding class", 90, 3000, 2, { active: CLASSES, places: 6, classTimes: [{ weekday: 6, time: "14:00" }] }),
    service("workshop", "Half-day workshop", 180, 12000, 3, { group: "Printing", payment: "deposit", depositPercent: 25, processAfter: 60, processMinutes: 60 }),
    // Sold in three lengths (Lengths and prices): the first is the service's own time and price.
    service("consult", "Studio consultation", 30, 3000, 4, { group: "Advice", photo: samplePhoto("#ffe800", "#00a95c"), payment: "atShop", lengths: [{ id: "l30", name: "", minutes: 30, priceMinor: 3000 }, { id: "l60", name: "", minutes: 60, priceMinor: 5500 }, { id: "l90", name: "Full studio walk-through", minutes: 90, priceMinor: 8000 }] }),
    ...(CLASSES ? [service("letterpress", "Letterpress evening", 120, 5500, 4, { places: 8, location: "Print room", classTimes: [{ weekday: 2, time: "18:30" }, { weekday: 4, time: "18:30" }] })] : []),
    // A four-week course on Wednesday mornings, starting this week: one sign-up holds a place on every date.
    ...(CLASSES ? [service("wheel", "Four-week wheel course", 120, 18000, 5, { places: 6, location: "Studio", courseDates: COURSE_DAYS.map((d) => `${d}T10:00`) })] : []),
  ];
  // `?team=1`: a shop with two people and a print room (Team & rooms, the "With" pickers, names on the week's cards).
  const TEAM = new URLSearchParams(window.location.search).get("team") === "1" || new URLSearchParams(window.location.search).has("desk");
  let settings = { ...DEFAULT_BOOKING_SETTINGS, live: mode !== "new", tips: mode === "on", askToConfirm: mode === "on", textReminders: mode === "on", textReplies: mode === "on",
    // Loyalty points (plan 4, 5.5): on in the full sample, with one double-points week.
    ...(mode === "on" ? { promoTexts: true, loyalty: { on: true, perDollar: 1, perVisit: 5, onOrders: true, rewardPoints: 100, rewardMinor: 1000, rewardDays: 180, bonusWeeks: [{ from: "2026-12-14", to: "2026-12-20", times: 2 }] } } : {}),
    // Emails and texts to clients (plan 4, 3.5): the owner changed the confirmation's words.
    ...(mode === "on" ? { awayReply: true, awayWords: "Thanks for writing! We're at the print fair this weekend and back at the studio soon." } : {}),
    ...(mode === "on" ? { messages: { en: { booked: { subject: "You're in, {client}: {service}, {when}", lead: "We can't wait to see you. Come ten minutes early for a cup of tea." } } } } : {}),
    // Holiday hours (plan 4, 1.7): shorter hours two days this week, and closed on Christmas Day.
    specialHours: [
      { id: "short", label: "Stocktake", from: addDays(dayOf(Date.now(), shopTimeZone()), 2), to: addDays(dayOf(Date.now(), shopTimeZone()), 3), hours: [{ start: "12:00", end: "16:00" }] },
      { id: "xmas", label: "Christmas Day", from: "2026-12-25", to: "2026-12-25", hours: [] },
    ],
    // Forms before a visit (plan 4, 3.1): a health form for everyone and a yearly waiver for the workshop.
    intakeForms: [
      { id: "main", on: true, title: "Health form", text: "Please tell us about anything that could affect your visit.", questions: [{ id: "allergies", label: "Any allergies?", long: false, required: true }], serviceIds: [], renewMonths: 0 },
      { id: "waiver", on: true, title: "Workshop waiver", text: "I understand the studio has inks, a press and a guillotine, and I take part at my own risk.", questions: [], serviceIds: ["workshop"], renewMonths: 12 },
    ],
    ...(TEAM ? {
      rooms: [{ id: "printroom", name: "Print room", units: 2 }, { id: "chair1", name: "Chair by the window" }],
      staff: [
        { id: "ana", name: "Ana Example", active: true, serviceIds: [], ownHours: false, hours: DEFAULT_BOOKING_SETTINGS.hours, daysOff: [], email: "ana@example.com", commissionPercent: 40, commissionSteps: [{ overMinor: 300000, percent: 50 }], photo: samplePhoto("#f4d9c6", "#c25d3b"), bio: "Ten years at the press. Ask her about paper." },
        { id: "ben", name: "Ben Example", active: true, hourlyMinor: 2250, serviceIds: ["riso", "workshop"], ownHours: true, hours: [[], [{ start: "12:00", end: "18:00" }], [{ start: "12:00", end: "18:00" }], [], [{ start: "10:00", end: "14:00" }], [], []], daysOff: [], email: "" },
        { id: "cy", name: "Cy Example", active: false, serviceIds: ["review"], ownHours: false, hours: DEFAULT_BOOKING_SETTINGS.hours, daysOff: [], email: "" },
      ],
      // Blocked time (plan 4, 1.3): a weekly team lunch, and one afternoon Ana is out.
      blocks: [
        { id: "lunch", title: "Team lunch", staffId: "", day: addDays(dayOf(Date.now(), shopTimeZone()), -7), start: "12:30", end: "13:15", weekly: true, until: "" },
        { id: "ana-out", title: "Dentist", staffId: "ana", day: addDays(dayOf(Date.now(), shopTimeZone()), 1), start: "14:00", end: "16:00", weekly: false, until: "" },
      ],
    } : {}) } as BookingSettings;
  if (TEAM) services = services.map((s) => (s.id === "riso" ? { ...s, roomId: "printroom" } : s));
  // Times on the shop's own days (its time zone), as the pages read them: on the computer's date, "today" went missing on
  // the evening runs when the computer had already moved to tomorrow (7 PM to midnight in Toronto).
  const at = (days: number, hour: number, minute = 0) =>
    new Date(zonedTime(addDays(dayOf(Date.now(), shopTimeZone()), days), `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`, shopTimeZone())).toISOString();
  // A weekday (0 Sunday … 6 Saturday) of the week that holds today, Monday first.
  const thisWeek = (weekday: number, hour: number, minute = 0) => at(((weekday + 6) % 7) - ((new Date().getDay() + 6) % 7), hour, minute);
  const plus = (iso: string, minutes: number) => new Date(Date.parse(iso) + minutes * 60_000).toISOString();
  const booking = (id: string, s: BookingService, start: string, customer: string, extra: Partial<Booking> = {}): Booking => ({
    id, serviceId: s.id, serviceName: s.name, minutes: s.minutes, location: s.location, start, end: plus(start, s.minutes),
    customer: { name: customer, email: `${customer.split(" ")[0].toLowerCase()}@example.com` }, status: "confirmed",
    payment: s.priceMinor ? "card" : "free", priceMinor: s.priceMinor, currency: "CAD", paid: s.priceMinor > 0, source: "website",
    ...(s.processMinutes ? { processAfter: s.processAfter, processMinutes: s.processMinutes } : {}),
    ...(s.gapBefore ? { gapBefore: s.gapBefore } : {}),
    ...(TEAM ? (s.id === "riso" || s.id === "workshop" ? { staffId: "ben", staffName: "Ben Example" } : { staffId: "ana", staffName: "Ana Example" }) : {}),
    ...(TEAM && s.roomId ? { roomId: s.roomId, roomName: "Print room" } : {}),
    // Where it came from (plan 4, 2.7), spread over the ready links so Figures has something to show.
    ...(["instagram", "", "qr", "google", "instagram", ""][id.charCodeAt(id.length - 1) % 6] ? { cameFrom: ["instagram", "", "qr", "google", "instagram", ""][id.charCodeAt(id.length - 1) % 6] } : {}),
    ...extra,
  });
  let rows: Booking[] = mode === "on" ? [
    booking("bk-1", services[0], at(0, 11), "Ada Example", { meetUrl: "https://meet.google.com/abc-defg-hij", checkInCode: "K7QM-2XPA" }),
    booking("bk-2", services[1], at(0, 14, 30), "Ben Example", { priceMinor: 5085, taxMinor: 585, taxLines: [{ name: "HST ON", cents: 585 }], tip: { amountMinor: 800, at: at(0, 15, 40) }, note: "First time on a riso.", answers: [{ label: "What are you printing?", answer: "A two-colour zine, 16 pages, A5." }, { label: "How many copies?", answer: "60" }] }),
    booking("bk-3", services[0], at(1, 10), "Cy Example", { source: "admin", series: { id: "run_bk-3", visit: 2, visits: 6, everyWeeks: 5 }, reminderSentAt: at(0, 10) }),
    // Made before the team was listed: names nobody, so the Team day shows its Not assigned column.
    ...(TEAM ? [booking("bk-14", services[0], at(0, 12), "Nia Example", { staffId: undefined, staffName: undefined })] : []),
    booking("bk-4", services[1], at(2, 13), "Dee Example", { status: "cancelled", refund: { amountMinor: 4500, at: at(0, 9) } }),
    booking("bk-5", services[2], at(3, 15), "Eve Example", { payment: "atShop", paid: false }),
    booking("bk-6", services[3], at(0, 9), "Flo Example", { payment: "deposit", depositMinor: 3000, depositPaid: true, paid: false, checkInCode: "FLQW-HERE", checkedInAt: at(0, 8, 52) }),
    // Inside Flo's ink drying (10:00 to 11:00): processing time leaves room for a short visit (plan 4, 1.5).
    booking("bk-15", services[0], at(0, 10, 15), "Gus Example"),
    booking("bk-13", services[3], at(0, 16), "Rue Example", { payment: "deposit", depositMinor: 3000, depositPaid: true, paid: false, checkInCode: "RUE5-TQDA", note: "Bringing my own paper." }),
    // Confirm requests (plan 4, 3.3): Cy hasn't answered the reminder yet, Hal tapped "Yes, I'll be there".
    booking("bk-8", services[1], at(1, 13), "Hal Example", { reminderSentAt: at(0, 13), clientConfirmedAt: at(0, 13, 20) }),
    // Several services in one visit (plan 4, 2.1): a review, then a riso session straight after, paid once.
    (() => {
      const first = booking("bk-16", services[0], at(3, 10), "Lea Example");
      const partStart = first.end;
      const part = { serviceId: services[1].id, serviceName: services[1].name, minutes: services[1].minutes, gapAfter: 0, priceMinor: services[1].priceMinor,
        staffId: TEAM ? "ben" : "", staffName: TEAM ? "Ben Example" : "", roomId: "", roomName: "", start: partStart, end: plus(partStart, services[1].minutes) };
      return { ...first, end: part.end, minutes: first.minutes + part.minutes, priceMinor: first.priceMinor + part.priceMinor,
        leadPriceMinor: first.priceMinor, gapAfter: 0, parts: [part], paid: true, payment: "card" as const };
    })(),
    booking("bk-12", services[1], at(2, 10), "Kai Example", { payment: "pack", priceMinor: 0, listPriceMinor: 4500, paid: true, pack: { id: "p".repeat(40), last4: "K7QD", visit: 2, visits: 5 } }),
    booking("bk-9", services[2], at(1, 13), "Ivy Example", { status: "held", paid: false }),
    // A request waiting for the owner's answer (plan 4, 2.5).
    booking("bk-17", services[0], at(2, 15), "Max Example", { status: "requested", answerBy: new Date(Date.now() + 20 * 3600_000).toISOString(), note: "Could we look at my portfolio for the residency?" }),
    booking("bk-10", services[2], at(1, 13), "Jo Example"),
    // Started two hours ago, so Charge fee shows whatever the time of day.
    booking("bk-11", services[0], new Date(Date.now() - 2 * 3_600_000).toISOString(), "Fay Example", { noShow: true, cardHold: true, lateFeeMinor: 2000, card: { customer: "cus_example", paymentMethod: "pm_example", brand: "visa", last4: "4242" } }),
    booking("bk-7", services[1], at(1, 15), "Gus Example", { status: "held", paid: false, clearing: true }),
    // Classes on: people in this week's two classes (Saturday's bookbinding is full, with one still paying).
    ...(CLASSES ? [
      ...["Ada", "Ben", "Cy", "Dee", "Eve"].map((n, i) => booking(`cl-b${i}`, services[2], thisWeek(6, 14), `${n} Example`, i === 0 ? { checkedInAt: thisWeek(6, 13, 52) } : {})),
      booking("cl-b5", services[2], thisWeek(6, 14), "Flo Example", { status: "held", paid: false }),
      ...["Gus", "Hal", "Ivy"].map((n, i) => booking(`cl-t${i}`, services[4], thisWeek(2, 18, 30), `${n} Example`, i === 1 ? {} : { checkedInAt: thisWeek(2, 18, 24) })),
      ...["Jo", "Kai", "Lea", "Mo", "Ned"].map((n, i) => booking(`cl-h${i}`, services[4], thisWeek(4, 18, 30), `${n} Example`, i === 4 ? { payment: "atShop", paid: false } : {})),
      ...["Oz", "Pia", "Quin", "Rae"].map((n, i) => { const starts = COURSE_DAYS.map((d) => new Date(zonedTime(d, "10:00", shopTimeZone())).toISOString()); return booking(`cl-c${i}`, services[5], starts[0], `${n} Example`, { course: { starts, days: COURSE_DAYS } }); }),
    ] : []),
    // A services shop (`?sells=…`): Ben is a regular, for the client card (Customers › Ben): visits, a missed one with a
    // saved card and its fee, answers and a pack.
    ...(new URLSearchParams(window.location.search).get("sells") ? [
      booking("bk-ben-1", services[1], at(-60, 14), "Ben Example", { customer: { name: "Ben Example", email: "ben@example.com", phone: "416 555 0100" } }),
      booking("bk-ben-2", services[1], at(-32, 14), "Ben Example", { noShow: true, cardHold: true, lateFeeMinor: 2000, fee: { amountMinor: 2000, at: at(-32, 16) }, card: { customer: "cus_example", paymentMethod: "pm_example", brand: "visa", last4: "4242" } }),
      booking("bk-ben-3", services[1], at(-12, 14), "Ben Example"),
    ] : []),
  ] : [];
  // With Classes on, the class keeps to its timetable: the Bookings samples at other times are left out.
  if (CLASSES) rows = rows.filter((b) => b.serviceId !== "binding" || b.id.startsWith("cl-"));
  // Two people waiting for tomorrow's full class (the first holding a freed place) and one for a booked-up day (held its first free time).
  const dayAhead = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return d.toLocaleDateString("en-CA"); };
  let waiting = mode === "on" ? [
    { id: "a".repeat(32), serviceId: "binding", serviceName: "Bookbinding class", day: dayAhead(1), start: at(1, 13), name: "Kit Example", email: "kit@example.com", createdAt: at(-1, 9), heldUntil: new Date(Date.now() + 42 * 60_000).toISOString(), heldStart: at(1, 13) },
    { id: "b".repeat(32), serviceId: "binding", serviceName: "Bookbinding class", day: dayAhead(1), start: at(1, 13), name: "Lou Example", email: "lou@example.com", createdAt: at(-1, 12) },
    { id: "c".repeat(32), serviceId: "review", serviceName: "Portfolio review", day: dayAhead(1), start: null, name: "Max Example-Longername", email: "max.longername@example.com", createdAt: at(0, 8), heldUntil: new Date(Date.now() + 100 * 60_000).toISOString(), heldStart: at(1, 16) },
  ] : [];
  // Six months of older bookings for the Figures tab: busier each month, Saturdays busiest, a few no-shows and one kept deposit.
  const history: Booking[] = mode === "on" ? Array.from({ length: 64 }, (_, i) => {
    const s = services[i % 3];
    const days = -(8 + Math.round((63 - i) * 2.6) + (i % 5 === 0 ? 0 : (6 - new Date(Date.now() - (8 + Math.round((63 - i) * 2.6)) * 86_400_000).getDay()) % 3));
    return booking(`old-${i}`, s, at(days, 10 + (i % 6)), `Guest ${i + 1}`, {
      // The riso session charges 13% HST on top of its $45 price.
      ...(s.chargeTax ? { priceMinor: 5085, taxMinor: 585, taxLines: [{ name: "HST ON", cents: 585 }] } : {}),
      ...(i % 11 === 0 ? { noShow: true } : {}),
      ...(i % 13 === 5 ? { status: "cancelled" as const, refund: s.priceMinor ? { amountMinor: s.priceMinor - 1000, at: at(days - 1, 9) } : null } : {}),
    });
  }) : [];
  // Packs of visits for the Packs tab: one running out, one fresh, one ending soon, one used up and one closed.
  const pk = (id: string, name: string, left: number, extra: Partial<PackRow> = {}): PackRow => ({
    id: id.repeat(40).slice(0, 40), last4: name.slice(0, 2).toUpperCase() + "7Q", serviceId: "riso", serviceName: "Risograph printing session", name, email: `${name.split(" ")[0].toLowerCase()}@example.com`,
    visits: 5, left, status: "active", priceMinor: 18000, currency: "CAD", expiresOn: dayAhead(300), paidAt: at(-20, 10), refundMinor: 0, uses: [], ...extra,
  });
  // Send bookings to other apps (plan 4, 5.8): one address that works.
  let fixtureHooks: Array<Record<string, unknown>> = [
    { id: "h1", url: "https://hooks.example.com/catch/48213/abcdef", secret: "whsec_sample-key-for-the-fixture", events: ["booking.created", "booking.moved", "booking.cancelled"], on: true, paused: false, lastAt: "2026-11-24T13:20:00.000Z", lastStatus: 200, problem: "" },
  ];
  // Other calendars (plan 4, 5.7): one Outlook calendar for the whole shop and one Apple calendar that stopped answering.
  let fixtureFeeds: Array<Record<string, unknown>> = [
    { id: "f1", kind: "outlook", name: "Work calendar", who: "", ok: true, problem: "", readAt: "2026-11-24T14:45:00.000Z", count: 12, addedAt: "2026-11-20T15:00:00.000Z" },
    { id: "f2", kind: "apple", name: "", who: "", ok: false, problem: "The calendar can't be read. Check it's still shared or published, then copy its link again.", readAt: "2026-11-23T10:00:00.000Z", count: 0, addedAt: "2026-11-21T15:00:00.000Z" },
  ];
  const fixturePromos: Array<Record<string, unknown>> = [{ id: "p1", text: "Two openings this Saturday morning. Book online any time.", group: "recent", serviceId: "", at: "2026-11-17T15:00:00.000Z", status: "sent", people: 9, sent: 9, failed: 0, stopped: 0 }];
  const fixturePoints: Record<string, number> = {};
  let packRows: PackRow[] = mode === "on" ? [
    pk("p", "Kai Example", 3), pk("q", "Lea Example", 1), pk("r", "Mo Example", 5, { paidAt: at(-1, 9) }), pk("s", "Ned Example", 2, { expiresOn: dayAhead(9) }),
    pk("t", "Oda Example", 0, { paidAt: at(-90, 9) }), pk("u", "Pat Example", 2, { status: "closed", refundMinor: 7200, paidAt: at(-60, 9) }),
    ...(new URLSearchParams(window.location.search).get("sells") ? [pk("v", "Ben Example", 2)] : []),
  ] : [];
  const watchers = new Set<() => void>();
  const changed = () => watchers.forEach((w) => w());
  const readerMode = new URLSearchParams(window.location.search).get("readers") || "";
  const textsSoon = new URLSearchParams(window.location.search).get("texts") === "soon";
  const DECLINE = new URLSearchParams(window.location.search).get("reader") === "decline";
  let readerList: { id: string; label: string; online: boolean | null; device: string }[] = readerMode === "empty" ? [] : readerMode === "square" ? [
    { id: "sqdev_fixture1", label: "Test reader", online: true, device: "Square Terminal" },
  ] : [
    { id: "tmr_fixture1", label: "Front desk", online: true, device: "WisePOS E" },
    { id: "tmr_fixture2", label: "Back room", online: false, device: "Reader S700" },
  ];
  bookingsData.watchOn = (onChange) => { onChange(mode !== "off"); return () => {}; };
  bookingsData.readSetup = async () => ({ services: [...services], settings, saved: mode !== "new" });
  bookingsData.follow = (from, to, onRows) => {
    const send = () => onRows([...rows, ...history].filter((b) => b.start >= from && b.start < to).sort((a, b) => a.start.localeCompare(b.start)));
    watchers.add(send); send();
    return () => void watchers.delete(send);
  };
  bookingsData.followCourse = (days, onRows) => {
    const send = () => onRows(rows.filter((b) => b.course?.days.some((d) => days.includes(d))));
    watchers.add(send); send();
    return () => void watchers.delete(send);
  };
  bookingsData.followRequests = (onRows) => {
    const send = () => onRows(rows.filter((b) => b.status === "requested"));
    watchers.add(send); send();
    return () => void watchers.delete(send);
  };
  bookingsData.range = async (from, to) => [...rows, ...history].filter((b) => b.start >= from && b.start < to);
  // The rota (plan 4, 4.3): this week planned for Ben and Sam, Ana's day off approved, and two asks to answer.
  const rotaMonday = (() => { const d = dayOf(Date.now(), shopTimeZone()); const wd = new Date(`${d}T12:00:00Z`).getUTCDay(); return addDays(d, wd === 0 ? -6 : 1 - wd); })();
  const rotaPeople = [{ email: "ana@example.com", name: "Ana Example", staffId: "ana" }, { email: "ben@example.com", name: "Ben Example", staffId: "ben" }, { email: "sam@example.com", name: "Sam Example", staffId: "" }];
  let rotaRows: (RotaShift & { id: string })[] = TEAM ? [
    ...[1, 2, 4].map((i) => ({ id: `rb${i}`, email: "ben@example.com", name: "Ben Example", staffId: "ben", day: addDays(rotaMonday, i), start: "12:00", end: "18:00" })),
    ...[0, 1, 2, 3, 4].map((i) => ({ id: `rs${i}`, email: "sam@example.com", name: "Sam Example", day: addDays(rotaMonday, i), start: "09:00", end: i === 4 ? "13:00" : "17:00", ...(i === 0 ? { note: "Opening" } : {}) })),
    ...[0, 1, 3].map((i) => ({ id: `ra${i}`, email: "ana@example.com", name: "Ana Example", staffId: "ana", day: addDays(rotaMonday, i), start: "10:00", end: "16:00" })),
  ] : [];
  let offRows: (TimeOff & { id: string; clashes?: number })[] = TEAM ? [
    { id: "t1", email: "ana@example.com", name: "Ana Example", staffId: "ana", from: addDays(rotaMonday, 4), to: addDays(rotaMonday, 4), status: "approved", answer: "Enjoy!" },
    { id: "t2", email: "ben@example.com", name: "Ben Example", staffId: "ben", from: addDays(rotaMonday, 9), to: addDays(rotaMonday, 11), note: "Visiting my sister", status: "waiting", clashes: 2 },
    { id: "t3", email: "sam@example.com", name: "Sam Example", from: addDays(rotaMonday, 8), to: addDays(rotaMonday, 8), start: "14:00", end: "17:00", note: "Dentist", status: "waiting", clashes: 0 },
  ] : [];
  // Shifts on the clock (plan 4, 4.2): Ben's month so far, Sam on the front desk, and one clock-out Ana forgot.
  const shiftAt = (days: number, hour: number, minute = 0) => at(-days, hour, minute);
  let shiftRows: (Shift & { id: string })[] = TEAM ? [
    ...[1, 2, 4, 7, 8].map((d, i) => ({ id: `sb${i}`, email: "ben@example.com", name: "Ben Example", staffId: "ben", day: dayOf(Date.parse(shiftAt(d, 12)), shopTimeZone()), in: shiftAt(d, 10, 2), out: shiftAt(d, 18, 5), breaks: [{ start: shiftAt(d, 13), end: shiftAt(d, 13, 30) }], by: "self" as const })),
    ...[1, 3].map((d, i) => ({ id: `ss${i}`, email: "sam@example.com", name: "Sam Example", day: dayOf(Date.parse(shiftAt(d, 12)), shopTimeZone()), in: shiftAt(d, 9), out: shiftAt(d, 13), breaks: [], by: "self" as const })),
    { id: "sa0", email: "ana@example.com", name: "Ana Example", staffId: "ana", day: dayOf(Date.parse(shiftAt(2, 12)), shopTimeZone()), in: shiftAt(2, 9, 55), out: null, breaks: [], by: "self" as const },
  ] : [];
  const shiftOut = (x: Shift & { id: string }) => ({ ...x, minutes: shiftMinutes(x, Date.now()), forgotten: forgotten(x, Date.now()) });
  bookingsData.admin = async (op, body) => {
    const id = String(body.id ?? "");
    if (op === "saveService") { const s = body.service as BookingService; services = [...services.filter((x) => x.id !== s.id), { ...s, id: s.id || `svc-${services.length + 1}` }]; }
    if (op === "deleteService") services = services.filter((x) => x.id !== id);
    if (op === "saveSettings") settings = { ...settings, ...(body.settings as object) };
    if (op === "setLive") settings = { ...settings, live: body.live === true };
    if (op === "addBlock") {
      const [made] = cleanBlocks([{ ...(body.block as object), id: `blk-${Date.now().toString(36)}` }]);
      if (!made) throw new Error("Pick a day and a start before the end.");
      settings = { ...settings, blocks: [...(settings.blocks || []), made] };
      return { ok: true, id: made.id, blocks: settings.blocks };
    }
    if (op === "updateBlock") {
      const [made] = cleanBlocks([{ ...(body.block as object), id }]);
      if (!made) throw new Error("Pick a day and a start before the end.");
      settings = { ...settings, blocks: (settings.blocks || []).map((b) => (b.id === id ? made : b)) };
      return { ok: true, blocks: settings.blocks };
    }
    if (op === "removeBlock") { settings = { ...settings, blocks: (settings.blocks || []).filter((b) => b.id !== id) }; return { ok: true, blocks: settings.blocks }; }
    if (op === "accept") rows = rows.map((b) => (b.id === id ? { ...b, status: "confirmed", answerBy: null } : b));
    if (op === "writePeople") return writeSome(body, (body.ids as string[]).length);
    if (op === "decline") rows = rows.map((b) => (b.id === id ? { ...b, status: "cancelled", declined: true, answerBy: null } : b));
    // Hours worked (plan 4, 4.2): this month's shifts, with one forgotten clock-out.
    if (op === "shifts") return { shifts: shiftRows.filter((x) => (x.day >= String(body.from) && x.day <= String(body.to)) || !x.out).map(shiftOut) };
    if (op === "saveShift") {
      const made = cleanShift({ ...(body.shift as object), by: "owner" });
      if ("error" in made) throw new Error(made.error);
      const sid = String((body.shift as { id?: string }).id || `s${Date.now().toString(36)}`);
      shiftRows = [...shiftRows.filter((x) => x.id !== sid), { ...made.shift, id: sid }];
      return { ok: true };
    }
    if (op === "removeShift") { shiftRows = shiftRows.filter((x) => x.id !== id); return { ok: true }; }
    // Shifts and time off (plan 4, 4.3): a planned week and two asks waiting.
    if (op === "rota") return { shifts: rotaRows.filter((x) => x.day >= String(body.from) && x.day <= String(body.to)), timeOff: offRows.filter((t) => t.status === "approved"), people: rotaPeople };
    if (op === "saveRota") {
      const made = cleanRotaShift(body.shift);
      if ("error" in made) throw new Error(made.error);
      const rid = String((body.shift as { id?: string }).id || `r${Date.now().toString(36)}`);
      rotaRows = [...rotaRows.filter((x) => x.id !== rid), { ...made.shift, id: rid }];
      return { ok: true };
    }
    if (op === "removeRota") { rotaRows = rotaRows.filter((x) => x.id !== id); return { ok: true }; }
    if (op === "copyRota") {
      const moved = rotaRows.filter((x) => x.day >= String(body.from) && x.day <= addDays(String(body.from), 6)).map((x) => ({ ...x, id: `r${Math.random().toString(36).slice(2, 9)}`, day: addDays(x.day, 7) }));
      rotaRows = [...rotaRows, ...moved];
      return { copied: moved.length };
    }
    if (op === "timeOff") return { timeOff: [...offRows].reverse() };
    if (op === "answerTimeOff") { offRows = offRows.map((t) => (t.id === id ? { ...t, status: body.yes ? "approved" : "declined", answer: String(body.answer || "") || undefined } : t)); return { ok: true }; }
    if (op === "cancel") rows = rows.map((b) => (b.id === id ? { ...b, status: "cancelled", ...(b.pack && body.packBack !== false ? { pack: { ...b.pack, returned: true } } : {}) } : b));
    if (op === "clientSummary") {
      const theirs = rows.filter((b) => b.customer.email === body.email && b.status !== "cancelled");
      return { email: body.email, visits: theirs.length, noShows: 0, upcoming: 0, spentMinor: theirs.reduce((sum, b) => sum + (b.priceMinor || 0), 0), loyaltyPoints: 0, hasSavedCard: false, rule: { email: body.email, requireCard: false, blockOnline: false, note: "", updatedAt: "" } };
    }
    if (op === "waitlist") return { waiting: waiting.filter((w) => w.day >= String(body.from) && w.day <= String(body.to)) };
    if (op === "packs") return { packs: packRows };
    // The form before the first visit: the fixture's first client signed it.
    if (op === "clientForm") {
      const forms = (settings as { intakeForms?: Array<{ id: string; on: boolean; title: string; text: string; renewMonths?: number }> }).intakeForms || [];
      const first = rows[0]?.customer?.email;
      const signed = (f: { title: string; text: string; renewMonths?: number }) => ({ signedName: rows[0].customer.name, signedAt: "2026-11-10T15:00:00.000Z", title: f.title, text: f.text, answers: [{ label: "Allergies", answer: "None" }], current: true,
        ...(f.renewMonths ? { runsOut: "2027-11-10T15:00:00.000Z", ranOut: false } : {}) });
      const list = forms.filter((f) => f.on).map((f, i) => ({ id: f.id, title: f.title, on: true, signed: body.email === first && i === 0 ? signed(f) : null }));
      return { asks: list.length > 0, forms: list, form: list[0]?.signed || null };
    }
    // Loyalty points: the fixture's first client has some; `?loyalty=1` turns points on in the sample settings.
    if (op === "points" || op === "pointsAdjust") {
      const loyal = (settings as { loyalty?: { on?: boolean; rewardPoints?: number; rewardMinor?: number } }).loyalty;
      const step = loyal?.rewardPoints || 100;
      const first = body.email === rows[0]?.customer?.email;
      fixturePoints[String(body.email)] ??= first ? 65 : 0;
      if (op === "pointsAdjust") fixturePoints[String(body.email)] = Math.max(0, fixturePoints[String(body.email)] + Number(body.points || 0));
      const points = fixturePoints[String(body.email)];
      const sample = first ? [{ id: "visit_1", kind: "visit", points: 65, at: "2026-11-11T15:00:00.000Z", note: "Cut", code: "" }] : [];
      return { on: loyal?.on === true, points: points % step, earned: points, rewards: Math.floor(points / step), toNext: step - (points % step), rewardPoints: step, rewardMinor: loyal?.rewardMinor || 1000, rows: sample, rewardsSent: 0 };
    }
    // Promo texts: one sent last week; sending records it (always open in the fixture, whatever the hour).
    if (op === "promoAudience") return { available: !textsSoon, price: "1.6¢", count: body.group === "recent" ? 9 : body.group === "service" ? 4 : 14, open: true, lastAt: fixturePromos[0]?.at || null, nextAt: null };
    if (op === "promoSend") { fixturePromos.unshift({ id: `p${fixturePromos.length + 1}`, text: String(body.text || ""), group: String(body.group || "all"), serviceId: String(body.serviceId || ""), at: new Date().toISOString(), status: "sent", people: 14, sent: 13, failed: 0, stopped: 1 }); return { sent: 13, failed: 0, stopped: 1 }; }
    if (op === "promoHistory") return { promos: fixturePromos };
    if (op === "bookingHooks") {
      const id = String(body.id || "");
      if (body.step === "add") fixtureHooks = [...fixtureHooks, { id: `h${fixtureHooks.length + 1}`, url: String(body.url || ""), secret: "whsec_sample", events: body.events || [], on: true, paused: false, lastAt: null, lastStatus: null, problem: "" }];
      if (body.step === "remove") fixtureHooks = fixtureHooks.filter((h) => h.id !== id);
      if (body.step === "switch") fixtureHooks = fixtureHooks.map((h) => (h.id === id ? { ...h, on: body.on === true } : h));
      if (body.step === "test") fixtureHooks = fixtureHooks.map((h) => (h.id === id ? { ...h, lastAt: new Date().toISOString(), lastStatus: 200, problem: "" } : h));
      return { hooks: fixtureHooks, ok: true, problem: "" };
    }
    if (op === "otherCalendars") {
      if (body.step === "add") {
        const url = String(body.url || "");
        const kind = /icloud/i.test(url) ? "apple" : /google/i.test(url) ? "google" : /outlook|office|live\./i.test(url) ? "outlook" : "other";
        fixtureFeeds = [...fixtureFeeds, { id: `f${fixtureFeeds.length + 1}`, kind, name: String(body.name || ""), who: String(body.who || ""), ok: true, problem: "", readAt: new Date().toISOString(), count: 5, addedAt: new Date().toISOString() }];
      }
      if (body.step === "remove") fixtureFeeds = fixtureFeeds.filter((f) => f.id !== body.id);
      return { feeds: fixtureFeeds };
    }
    if (op === "packClose") { packRows = packRows.map((p) => (p.id === id ? { ...p, status: "closed", refundMinor: Number(body.refundMinor || 0) } : p)); return { ok: true }; }
    if (op === "removeWaiting") { waiting = waiting.filter((w) => w.id !== id); return { ok: true }; }
    if (op === "calendarFeed") return { path: `/calendar/${"c".repeat(48)}.ics` };
    // A person's own Google Calendar: Ana's is linked; `?teamcal=soon` is a platform without the later Google round.
    if (op === "teamCalendar") {
      if (new URLSearchParams(window.location.search).get("teamcal") === "soon") return { available: false };
      if (body.step === "status") return { available: true, people: { ana: { linked: true, accountEmail: "ana@example.com" } } };
      if (body.step === "link") return { available: true, url: "https://accounts.google.com/o/oauth2/v2/auth?state=example", sent: body.send === true };
      return { ok: true };
    }
    // Text reminders: open with a price, or ?texts=soon for a platform without the text company's keys.
    if (op === "deskTax") return { taxPpm: 130000, products: { rates: [{ country: "Canada", region: "ON", rate: 13 }, { country: "Canada", region: "ON", rate: 5, kinds: ["book"] }], country: "Canada", state: "ON" } };
    if (op === "textStatus") return textsSoon ? { available: false, price: "" } : { available: true, price: "1.6¢", replies: true };
    if (op === "walkIn") {
      const s = services.find((x) => x.id === body.serviceId) || services[0];
      const walk = booking(`walk-${rows.length + 1}`, s, new Date().toISOString(), String(body.name), { payment: "atShop", paid: false, priceMinor: Number(body.priceMinor ?? s.priceMinor), source: "admin", customer: { name: String(body.name), email: String(body.email || "") } });
      rows = [...rows, walk];
      changed();
      return { ok: true, id: walk.id, url: `https://press.example/book?booking=${walk.id}&key=${"e".repeat(48)}`, dueMinor: walk.priceMinor };
    }
    // Card readers (?readers=none for no card payments, ?readers=empty for none added yet, ?readers=square for Square
    // Terminals paired by code, ?reader=decline to decline the test card). Add and Remove answer as the server does.
    if (op === "readers" || op === "readerAdd" || op === "readerRemove") {
      if (readerMode === "none") return { available: false, readers: [] };
      const square = readerMode === "square";
      if (op === "readerAdd") {
        readerList = [...readerList, square
          ? { id: `sqdev_fixture${readerList.length + 1}`, label: String(body.label || "Front desk"), online: null, device: "Square Terminal" }
          : { id: `tmr_fixture${readerList.length + 1}`, label: String(body.label || "Front desk"), online: true, device: "WisePOS E" }];
        return square ? { ok: true, pairing: { code: "EBCARJ", pairBy: new Date(Date.now() + 5 * 60_000).toISOString() } } : { ok: true, reader: readerList.at(-1) };
      }
      if (op === "readerRemove") { readerList = readerList.filter((r) => r.id !== body.readerId); return { ok: true }; }
      return { available: true, testMode: true, pairsWithCode: square, readers: readerList };
    }
    if (op === "readerCharge" || op === "readerCheck" || op === "readerCancel" || op === "readerTest") {
      const b = rows.find((x) => x.id === id);
      if (b && op === "readerCharge") rows = rows.map((x) => (x.id === id ? { ...x, readerOpen: true, readerError: "", readerCharge: { readerId: String(body.readerId), amountMinor: x.priceMinor, at: new Date().toISOString() } } : x));
      if (b && op === "readerCancel") rows = rows.map((x) => (x.id === id ? { ...x, readerOpen: false, readerCharge: null } : x));
      if (b && op === "readerTest") rows = rows.map((x) => (x.id !== id ? x : DECLINE
        ? { ...x, readerOpen: false, readerCharge: null, readerError: "The card was declined. Ask for another card, or try again." }
        : { ...x, readerOpen: false, readerCharge: null, rest: { amountMinor: x.priceMinor, at: new Date().toISOString(), reader: true } }));
      changed();
      const now = rows.find((x) => x.id === id);
      return { ok: true, state: now?.readerOpen ? "waiting" : now?.rest?.reader ? "paid" : "idle", error: now?.readerOpen ? "" : now?.readerError || "", dueMinor: now?.priceMinor || 0 };
    }
    if (op === "payLink") return { ok: true, url: `https://press.example/book?booking=${id}&key=${"d".repeat(48)}`, sent: body.send === true };
    if (op === "noShow") rows = rows.map((b) => (b.id === id ? { ...b, noShow: true } : b));
    if (op === "checkIn") {
      // As the server: by code or id, today only, once; the answer says who it was.
      const code = String(body.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      const b = rows.find((r) => (code ? (r.checkInCode || "").replace("-", "") === code : r.id === id));
      if (!b) throw Object.assign(new Error("No booking has that check-in code. Check the letters, or find them in Bookings."), { code: "unknown_code" });
      const card = (x: Booking) => ({ id: x.id, name: x.customer.name, serviceName: x.serviceName, start: x.start, end: x.end, minutes: x.minutes, status: x.status,
        dueMinor: x.payment === "deposit" && !x.paid ? x.priceMinor - (x.depositMinor || 0) : x.payment === "atShop" && !x.paid ? x.priceMinor : 0, currency: x.currency, note: x.note || "", checkedInAt: x.checkedInAt || null, checkInCode: x.checkInCode || "" });
      if (body.value === false) { rows = rows.map((r) => (r.id === b.id ? { ...r, checkedInAt: null } : r)); changed(); return { ok: true, booking: card({ ...b, checkedInAt: null }) }; }
      if (new Date(b.start).toDateString() !== new Date().toDateString()) throw Object.assign(new Error("This booking is for another day, not today."), { code: "not_today", answer: { booking: card(b) } });
      if (b.checkedInAt) return { ok: true, already: true, booking: card(b) };
      const next = { ...b, checkedInAt: new Date().toISOString() };
      rows = rows.map((r) => (r.id === b.id ? next : r));
      changed();
      return { ok: true, booking: card(next) };
    }
    if (op === "chargeFee") rows = rows.map((b) => (b.id === id ? { ...b, fee: { amountMinor: Number(body.amountMinor ?? b.lateFeeMinor), at: new Date().toISOString(), reason: "missed booking" } } : b));
    if (op === "paidAtShop") rows = rows.map((b) => (b.id === id ? { ...b, paid: true } : b));
    if (op === "move") {
      // A taken time is refused until the owner says to book over it (plan 4, 1.4).
      const self = rows.find((b) => b.id === id);
      const startMs = Date.parse(String(body.start));
      const endMs = startMs + Number(body.minutes ?? self?.minutes ?? 60) * 60_000;
      const clash = rows.some((b) => b.id !== id && b.status === "confirmed" && Date.parse(b.start) < endMs && Date.parse(b.end) > startMs
        && (!b.staffId || !self?.staffId || b.staffId === (typeof body.staffId === "string" ? body.staffId : self.staffId)));
      if (clash && body.over !== true) throw Object.assign(new Error("That time clashes with another booking."), { code: "taken" });
      const to = typeof body.staffId === "string" ? settings.staff.find((p) => p.id === body.staffId) : undefined;
      rows = rows.map((b) => (b.id === id ? { ...b, start: String(body.start), end: plus(String(body.start), b.minutes), ...(to ? { staffId: to.id, staffName: to.name } : {}) } : b));
    }
    if (op === "runCheck") {
      // Every date of the run at the picked time; the third is taken, so the warning can be seen.
      const run = body.run as { everyWeeks: number; visits: number };
      const first = Date.parse(String(body.start));
      return { visits: Array.from({ length: run.visits }, (_, n) => ({ start: new Date(first + n * run.everyWeeks * 7 * 86_400_000).toISOString(), free: n !== 2 })) };
    }
    // Free times per day, as op `times` below: fewer on some days, none on Sundays.
    const freeOn = (day: string) => { const d = new Date(`${day}T12:00:00Z`); return d.getUTCDay() === 0 ? [] : [10, 10.5, 11, 13, 14.5, 15].slice(d.getUTCDate() % 3); };
    if (op === "freeDays") {
      const from = String(body.from || new Date().toLocaleDateString("en-CA"));
      const later = Array.from({ length: 60 }, (_, i) => addDays(from, i)).flatMap((d) => freeOn(d).slice(0, 1).map((h) => new Date(`${d}T${String(Math.floor(h)).padStart(2, "0")}:${h % 1 ? "30" : "00"}:00`))).find((t) => t.getTime() > Date.now());
      return { days: Array.from({ length: Number(body.days) || 7 }, (_, i) => ({ day: addDays(from, i), free: freeOn(addDays(from, i)).length })), first: later?.toISOString() || "" };
    }
    if (op === "create") {
      const s = services.find((x) => x.id === body.serviceId) || services[0];
      const made = booking(`new-${rows.length + 1}`, s, String(body.start), String(body.name), { payment: s.priceMinor ? "atShop" : "free", paid: false, source: "admin", customer: { name: String(body.name), email: String(body.email || ""), phone: String(body.phone || "") } });
      rows = [...rows, made];
      changed();
      return { ok: true, id: made.id };
    }
    if (op === "times") {
      const day = String(body.day || new Date().toLocaleDateString("en-CA"));
      return { times: freeOn(day).map((h) => new Date(`${day}T${String(Math.floor(h)).padStart(2, "0")}:${h % 1 ? "30" : "00"}:00`).toISOString()) };
    }
    changed();
    return { ok: true };
  };
  // The team desk (?desk=frontDesk|provider, plan 4, 4.1): the same sample day, trimmed the way the server's
  // handleDesk trims it. Sam is the front desk; as a provider the page signs in as Ben and sees only his bookings.
  const deskRole = new URLSearchParams(window.location.search).get("desk") === "provider" ? "provider" : "frontDesk";
  const deskNotes = new Map<string, string>();
  teamDeskData.day = async (day) => {
    const staff = (settings.staff || []).filter((p) => p.active !== false).map((p) => ({ id: p.id, name: p.name }));
    const me = deskRole === "provider" ? { id: "ben", name: "Ben Example" } : null;
    const zone = shopTimeZone();
    const bookings = rows.filter((b) => dayOf(Date.parse(b.start), zone) === day && b.status !== "held")
      .filter((b) => !me || b.staffId === me.id)
      .sort((a, b) => a.start.localeCompare(b.start));
    // My day (plan 4, 4.6): notes written at the desk, and a note from last time on the day's first client.
    const notes = bookings.map((b, n) => ({ ...b, visitNote: deskNotes.get(b.id) || "",
      ...(n === 0 ? { lastVisit: { day: dayOf(Date.now() - 28 * 86_400_000, zone), note: "Root touch-up, 6N + 20 vol, 35 min. Next time try 7N, a little dark." } } : {}) }));
    return { role: deskRole, day, days: 60, zone, me, staff,
      services: deskRole === "provider" ? [] : services.filter((s) => s.active !== false).map((s) => ({ id: s.id, name: s.name, minutes: s.minutes, places: s.places || 1 })),
      bookings: notes };
  };
  // The desk person's own clock: Sam is on a break, Ben is working.
  let deskShift: Shift | null = deskRole === "provider"
    ? { email: "ben@example.com", name: "Ben Example", staffId: "ben", day: dayOf(Date.now(), shopTimeZone()), in: new Date(Date.now() - 200 * 60_000).toISOString(), out: null, breaks: [] }
    : { email: "sam@example.com", name: "Sam Example", day: dayOf(Date.now(), shopTimeZone()), in: new Date(Date.now() - 140 * 60_000).toISOString(), out: null, breaks: [{ start: new Date(Date.now() - 12 * 60_000).toISOString(), end: null }] };
  const deskClock = () => ({ ...clockState(deskShift), minutes: deskShift ? shiftMinutes(deskShift, Date.now()) : 0 }) as DeskClock;
  const deskDay = teamDeskData.day;
  teamDeskData.day = async (day) => ({ ...(await deskDay(day)), clock: deskClock(),
    rota: rotaRows.filter((x) => x.email === (deskRole === "provider" ? "ben@example.com" : "sam@example.com") && x.day >= dayOf(Date.now(), shopTimeZone())).sort((a, b) => a.day.localeCompare(b.day)),
    timeOff: offRows.filter((t) => t.email === (deskRole === "provider" ? "ben@example.com" : "sam@example.com")) });
  teamDeskData.act = async (op, body) => {
    if (op === "askTimeOff") {
      const made = cleanTimeOff({ ...(body.ask as object), email: "sam@example.com", name: "Sam Example" }, dayOf(Date.now(), shopTimeZone()));
      if ("error" in made) throw new Error(made.error);
      offRows = [...offRows, { ...made.ask, id: `t${Date.now().toString(36)}` }];
      return { ok: true };
    }
    if (op === "visitNote") { const note = String(body.note || "").trim(); if (note) deskNotes.set(String(body.id), note); else deskNotes.delete(String(body.id)); return { ok: true, note }; }
    if (op === "withdrawTimeOff") { offRows = offRows.map((t) => (t.id === body.id ? { ...t, status: "withdrawn" } : t)); return { ok: true }; }
    if (op !== "clock") return bookingsData.admin(op as never, body);
    const next = clockStep(deskShift, body.step as ClockStep, new Date().toISOString(), { email: "sam@example.com", name: "Sam Example", day: dayOf(Date.now(), shopTimeZone()) });
    if ("error" in next) throw new Error(next.error);
    deskShift = next.shift.out ? null : next.shift;
    return { ok: true, clock: deskClock() };
  };
}

// ── Customers › a client › Visit notes and photos (services shops, `?sells=hair`): Ben has two visits, one with
// before and after photos. Kept in memory; photos are drawn pictures, uploads become the picked file itself.
{
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000);
  const dayOf = (d: Date) => d.toLocaleDateString("en-CA");
  const picture = (label: string, hue: number) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="hsl(${hue},45%,72%)"/><circle cx="300" cy="250" r="120" fill="hsl(${hue},40%,52%)"/><rect x="150" y="380" width="300" height="160" rx="70" fill="hsl(${hue},40%,52%)"/><text x="300" y="80" font-family="sans-serif" font-size="44" text-anchor="middle" fill="#1d1b17">${label}</text></svg>`)}`;
  const files = new Map<string, string>();
  let visits: ClientVisit[] = [];
  let made = false;
  const seed = async (client: string) => {
    if (made || client !== await emailHash("ben@example.com")) return;
    made = true;
    const p = (name: string) => `${clientPhotoFolder(client)}/${name}`;
    files.set(p("before-1-a.jpg"), picture("Before", 28));
    files.set(p("after-1-b.jpg"), picture("After", 280));
    files.set(p("after-1-c.jpg"), picture("After", 300));
    visits = [
      { id: "v-1", client, email: "ben@example.com", day: dayOf(ago(12)), note: "Root touch-up. 6N + 20 vol, 35 min. Toner 9V on the ends, 10 min.\nNext time: try 7N, he found it a little dark.", photos: [{ path: p("before-1-a.jpg"), kind: "before" }, { path: p("after-1-b.jpg"), kind: "after" }, { path: p("after-1-c.jpg"), kind: "after" }], createdAt: ago(12).toISOString(), updatedAt: ago(12).toISOString() },
      { id: "v-2", client, email: "ben@example.com", day: dayOf(ago(60)), note: "First visit. Allergy patch test clear. Full colour 6N.", photos: [], createdAt: ago(60).toISOString(), updatedAt: ago(60).toISOString() },
    ];
  };
  clientVisitsData.list = async (client) => { await seed(client); return visits.filter((v) => v.client === client).sort((a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt)); };
  clientVisitsData.write = async (id, record) => { const vid = id || `v-${Date.now()}`; visits = [{ ...record, id: vid }, ...visits.filter((v) => v.id !== vid)]; return vid; };
  clientVisitsData.erase = async (id) => { visits = visits.filter((v) => v.id !== id); };
  clientVisitsData.upload = async (client, kind, file) => { const path = `${clientPhotoFolder(client)}/${photoFileName(kind, Date.now(), Math.random().toString(36).slice(2, 8))}`; files.set(path, URL.createObjectURL(file)); return path; };
  clientVisitsData.photoUrl = async (path) => { const url = files.get(path); if (!url) throw new Error("missing"); return url; };
  clientVisitsData.removeFiles = async (paths) => { for (const p of paths) files.delete(p); };
}

// ── Customers › a client › Files (services shops, `?sells=hair`): Ben has a signed waiver, a brief and a picture.
// Kept in memory; opening a sample file shows a small made-up document.
{
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  const blobs = new Map<string, Blob>();
  let kept: ClientFile[] = [];
  let made = false;
  const seed = async (client: string) => {
    if (made || client !== await emailHash("ben@example.com")) return;
    made = true;
    const p = (name: string) => `${clientFileFolder(client)}/${name}`;
    const doc = (title: string) => new Blob([`${title}\n\nA sample file in the admin preview.`], { type: "text/plain" });
    blobs.set(p("file-1-a.pdf"), doc("Signed waiver"));
    blobs.set(p("file-2-b.docx"), doc("Colour brief"));
    blobs.set(p("file-3-c.jpg"), doc("Inspiration picture"));
    kept = [
      { id: "cf-1", client, email: "ben@example.com", name: "Signed waiver.pdf", path: p("file-1-a.pdf"), size: 182_000, type: "application/pdf", addedAt: ago(40) },
      { id: "cf-2", client, email: "ben@example.com", name: "Colour brief from Ben.docx", path: p("file-2-b.docx"), size: 46_000, type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", addedAt: ago(14) },
      { id: "cf-3", client, email: "ben@example.com", name: "The look he wants.jpg", path: p("file-3-c.jpg"), size: 2_400_000, type: "image/jpeg", addedAt: ago(13) },
    ];
  };
  clientFilesData.list = async (client) => { await seed(client); return kept.filter((f) => f.client === client).sort((a, b) => b.addedAt.localeCompare(a.addedAt)); };
  clientFilesData.write = async (record) => { const id = `cf-${Date.now()}-${kept.length}`; kept = [{ ...record, id }, ...kept]; return id; };
  clientFilesData.rename = async (id, name) => { kept = kept.map((f) => (f.id === id ? { ...f, name } : f)); };
  clientFilesData.erase = async (id) => { kept = kept.filter((f) => f.id !== id); };
  clientFilesData.upload = async (client, file) => { const path = `${clientFileFolder(client)}/file-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${(/\.([a-z0-9]+)$/i.exec(file.name)?.[1] || "bin").toLowerCase()}`; blobs.set(path, file); return path; };
  clientFilesData.blob = async (path) => { const b = blobs.get(path); if (!b) throw new Error("missing"); return b; };
  clientFilesData.removeFiles = async (paths) => { for (const p of paths) blobs.delete(p); };
}

// ── Messages: three sample messages in memory. Mia asks for a studio consultation, so with Bookings on her message offers
// Book a time with that service picked (plan 4, 3.6).
{
  const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000);
  let kept: ContactMessage[] = [
    { id: "msg-1", name: "Mia Example", email: "mia@example.com", phone: "416 555 0142", subject: "Studio consultation next week?", message: "Hi! Could I book a studio consultation one evening next week? I'm free after 5 most days.\n\nThanks, Mia", status: "new", createdAt: ago(2) },
    { id: "msg-2", name: "Ola Example", email: "ola@example.com", subject: "Gift card question", message: "Do your gift cards work on the website too?", status: "read", createdAt: ago(26) },
    { id: "msg-3", name: "Sam Example", email: "sam@example.com", subject: "Thank you", message: "Loved the workshop, thank you.", status: "replied", replies: [{ at: ago(40).toISOString(), body: "So glad you came!" }], createdAt: ago(48) },
  ];
  if (new URLSearchParams(location.search).get("busy")) kept = [
    { id: "msg-4", name: "Jules Martin", email: "jules@example.com", subject: "Is there a set of four plates?", message: "I love the dinner plates from my last order. Could I get four more in the same glaze, and could they come together?", status: "new", createdAt: ago(20) },
    { id: "msg-5", name: "Priya Nair", email: "priya@example.com", subject: "Gift wrap", message: "Thank you for wrapping the mugs so nicely!", status: "replied", replies: [{ at: ago(24 * 11).toISOString(), body: "It was a pleasure. Say hello to your sister from us." }], createdAt: ago(24 * 11 + 5) },
    ...kept,
  ];
  messagesData.counts = async () => ({ all: kept.length, unread: kept.filter((m) => m.status === "new" || m.status === "emailed").length, archived: kept.filter((m) => m.status === "archived").length });
  messagesData.page = async () => ({ messages: kept, cursor: null, more: false });
  messagesData.setStatus = async (id, status) => { kept = kept.map((m) => (m.id === id ? { ...m, status } : m)); };
  messagesData.erase = async (id) => { kept = kept.filter((m) => m.id !== id); };
  messagesData.from = async (emails) => kept.filter((m) => emails.includes(m.email));
  messagesData.reply = async (id, body) => { const reply = { at: new Date().toISOString(), body }; kept = kept.map((m) => (m.id === id ? { ...m, status: "replied", replies: [...(m.replies || []), reply] } : m)); return reply; };
  let replies: SavedReply[] = [{ id: "r-1", name: "Opening hours", body: "Hi {name},\n\nWe're open Wednesday to Sunday, 11 to 6." }];
  savedRepliesStore.load = async () => replies;
  savedRepliesStore.save = async (list) => { replies = list; };
  // Everyone's orders, from the same sample orders the rest of the preview shows.
  messagesData.ordersFor = async (email) => ({ docs: (await adminApi.getFulfillmentOrders()).filter((o: any) => String(o.customer?.email || "").toLowerCase() === email), full: false });
}

// Tax & Bookkeeping › Money in and out: the bank's lines (`?bank=…`, see bank.ts).
installBank();

// --- Stockroom money pages (Tax centre, Expenses, Ask about your sales): sample records, only for those pages ---
if (/page=stockroom(\/|%2F)(tax[a-z]+|expenses|intel|books|reconcile|receipts|artists|bkreports)/.test(window.location.search) && !EMPTY_STOCKROOM) {
  stockroomApi.load = async (): Promise<StockroomRecords> => ({
    books: [
      { id: "salt-hours", title: "Salt Hours", author: "Ada Example", currency: "CA$", maxPrint: 200, threshold: 10, listPrice: 20, productionCost: 0, profitTiers: [{ revenueUpTo: null, artistPct: 50 }] },
      { id: "night-songs", title: "Night Songs", author: "Ben Example", currency: "€", maxPrint: 150, threshold: 10, listPrice: 18 },
    ],
    states: {
      "salt-hours": {
        hist: [
          { id: 1, date: "2026-03-04", num: "A1", qty: 2, price: 20, chan: "Direct", shippingPaid: 6 },
          { id: 2, date: "2025-11-02", num: "A0", qty: 1, price: 20, chan: "Website" },
          { id: 3, date: "2026-05-01", num: "V1", qty: 1, price: 20, chan: "Direct", voided: true },
          { id: 4, date: "2026-06-12", num: "A2", qty: 4, price: 20, chan: "Book fair" },
          { id: 6, date: "2026-10-18", num: "P1", qty: 5, price: 20, chan: "Book Fair" },
          { id: 7, date: "2026-11-02", num: "C1", qty: 3, price: 12, chan: "Consignment" },
          { id: 8, date: "2026-11-05", num: "F2", qty: 4, price: 20, chan: "Book fair", artistPending: true },
        ],
        expenses: [
          { id: 11, date: "2026-02-10", desc: "Print run", cat: "Printing", amount: 300, currency: "CAD", baseAmount: 300, receipt: "cloud://receipts/print-run.pdf" },
          { id: 12, date: "2026-04-01", desc: "Freight to warehouse", cat: "Shipping & Postage", amount: 64.5, currency: "CAD", baseAmount: 64.5 },
        ],
        artistPayouts: [{ id: 21, date: "2026-07-01", amount: 50, method: "e-transfer" }],
      },
      "night-songs": {
        hist: [{ id: 5, date: "2026-03-09", num: "B1", qty: 3, price: 10, chan: "Direct" }],
        expenses: [{ id: 13, date: "2026-03-15", desc: "Cover design", cat: "Design", amount: 120, currency: "EUR", received: false }],
      },
    },
    taxCenter: {
      settings: { baseCurrency: "CAD", rates: { EUR_CAD: 1.5, USD_CAD: 1.35 } },
      trips: [{ name: "Toronto Book Fair", destination: "Toronto", startDate: "2026-06-11", endDate: "2026-06-13" }],
      businessExpenses: [
        { id: 31, date: "2026-06-11", desc: "Booth fee", cat: "Booths & Fairs", amount: 250, currency: "CAD", baseAmount: 250, trip: "Toronto Book Fair", receipt: "cloud://receipts/booth.pdf" },
        { id: 32, date: "2026-06-12", desc: "Team lunch", cat: "Meals & Entertainment", amount: 80, currency: "CAD", baseAmount: 80, trip: "Toronto Book Fair" },
        { id: 33, date: "2026-08-02", desc: "Mailing supplies", cat: "Supplies", amount: 40, currency: "USD", baseAmount: 54 },
        { id: 34, date: "2025-09-09", desc: "Website hosting", cat: "Software", amount: 20, currency: "CAD", baseAmount: 20 },
        // Bank feed (beta): the print run the sample bank line matches, logged with its receipt two days ago.
        { id: 35, date: new Date(Date.now() - 3 * 86_400_000).toLocaleDateString("en-CA"), desc: "Print run, 200 copies", vendor: "Example Print Co.", cat: "Printing & Production", amount: 412.5, currency: "CAD", origCurrency: "CAD", origAmount: 412.5, baseAmount: 412.5, receipt: "cloud://receipts/print-run-2.pdf" },
      ],
      expenseRules: [{ id: "rule-canva", match: "Canva", cat: "Software & Subscriptions", createdAt: "2026-10-01T12:00:00.000Z" }],
      recurring: [{ id: "r1", desc: "Website hosting", vendor: "Host Example", cat: "Software", amount: 20, currency: "CAD", frequency: "monthly", startDate: "2026-01-01", day: 1 }],
    },
  });
}
// Each maker's private page (Shares and royalties): one open, the other not; kept while the page is open.
{
  let open = [{ key: "ada example", url: "https://shop.example/track?maker=0123456789abcdef0123456789abcdef0123456789abcdef", payday: "2027-01-15" }];
  makerPagesApi.list = async () => open;
  makerPagesApi.open = async (name) => { const page = { key: makerKey(name), url: `https://shop.example/track?maker=${"ab".repeat(24)}`, payday: "" }; open = [...open.filter((p) => p.key !== page.key), page]; return page; };
  makerPagesApi.payday = async (name, payday) => { open = open.map((p) => (p.key === makerKey(name) ? { ...p, payday } : p)); };
  makerPagesApi.close = async (name) => { open = open.filter((p) => p.key !== makerKey(name)); };
}
// Stockists' own pages (?page=stockroom/consignment): with &counted=1 one shop has counted and another wants more.
{
  const busy = new URLSearchParams(window.location.search).get("counted") === "1";
  const link = (n: string) => `https://shop.example/track?stockist=${n.repeat(24)}`;
  const line = (bookId: string, title: string, had: number, sold: number, price: number) => ({ bookId, title, had, sold, price, rate: 40, currency: "CAD", sales: sold * price, due: sold * price * 0.6 });
  let pages: StockistPageLink[] = busy ? [
    { key: "corner books", url: link("ab"), countedAt: new Date(Date.now() - 2 * 3_600_000).toISOString(), more: null, count: { id: 1_766_000_000_000, at: new Date(Date.now() - 2 * 3_600_000).toISOString(), copies: 5, unpriced: false, paid: true, payLink: "", lines: [line("salt-hours", "Salt Hours", 6, 3, 20), line("night-songs", "Night Songs", 4, 2, 15)], totals: [{ currency: "CAD", sales: 90, keep: 36, due: 54 }] } },
    { key: "harbour gifts", url: link("cd"), countedAt: "2026-11-02T14:00:00.000Z", count: null, more: { at: "2026-12-22T15:00:00.000Z", lines: [{ bookId: "salt-hours", title: "Salt Hours", qty: 4 }] } },
  ] : [];
  const edit = (name: string, change: Partial<StockistPageLink>) => { pages = pages.map((p) => (p.key === name.toLowerCase() ? { ...p, ...change } : p)); };
  stockistPagesApi.list = async () => pages;
  stockistPagesApi.open = async (name) => { const page = { key: name.toLowerCase(), url: link("ef"), countedAt: "", count: null, more: null }; pages = [...pages.filter((p) => p.key !== page.key), page]; return page; };
  stockistPagesApi.close = async (name) => { pages = pages.filter((p) => p.key !== name.toLowerCase()); };
  stockistPagesApi.take = async (name) => ({ paid: pages.find((p) => p.key === name.toLowerCase())?.count?.paid === true });
  stockistPagesApi.done = async (name) => edit(name, { count: null });
  stockistPagesApi.clear = async (name) => edit(name, { count: null });
  stockistPagesApi.moreDone = async (name) => edit(name, { more: null });
}
// --- end of the stockroom money pages block ---
// ── Stockroom › Stock and sales fixture (only for ?page=stockroom/dashboard): four items, one with a stale saved count,
// a voided sale, a store holding copies, a write-off and a held artist payment; one sold out.
if (new URLSearchParams(window.location.search).get("page") === "stockroom/dashboard" && !EMPTY_STOCKROOM) {
  stockroomApi.load = async (): Promise<StockroomRecords> => ({
    books: [
      { id: "salt-hours", title: "Salt Hours", author: "Ada Example", maxPrint: 200, threshold: 10, listPrice: 20, currency: "$" },
      { id: "night-songs", title: "Night Songs", author: "Ben Example", maxPrint: 150, threshold: 10, listPrice: 18, currency: "$" },
      { id: "tide-tables", title: "Tide Tables", author: "Cleo Example", maxPrint: 60, threshold: 8, listPrice: 12, currency: "€" },
      { id: "last-light", title: "Last Light", author: "Dev Example", maxPrint: 40, threshold: 5, listPrice: 25, currency: "$" },
    ],
    states: {
      "salt-hours": { stock: 999, hist: [{ id: 1, qty: 120, price: 20, chan: "Website", date: "2026-10-01" }, { id: 2, qty: 5, price: 20, chan: "Fair", date: "2026-10-04" }, { id: 3, qty: 9, price: 20, chan: "Website", voided: true }], ledger: [], stores: [] },
      "night-songs": {
        hist: [{ id: 1, qty: 40, price: 18, chan: "Website", date: "2026-10-02" }, { id: 2, qty: 6, price: 18, chan: "Consignment", consignmentLink: true, notes: "Corner Books", date: "2026-10-09" }],
        ledger: [{ id: "s1", type: "Shipment", storeId: "st1", storeName: "Corner Books", qty: 30, date: "2026-10-05" }, { id: "s2", type: "Sale", storeId: "st1", storeName: "Corner Books", qty: 6, amountDue: 108, date: "2026-10-09" }, { id: "w1", type: "Inventory Disposal", qty: 4, date: "2026-10-11", status: "written off" }],
        stores: [{ id: "st1", name: "Corner Books", sent: 0, sold: 0, returned: 0, outstanding: 0 }],
      },
      "tide-tables": { authorStock: 10, hist: [{ id: 1, qty: 38, price: 12, chan: "Website" }, { id: 2, qty: 2, price: 0, chan: "Gift", gratuity: true }], artistTransfers: [{ chan: "Fair", qty: 4, price: 12, total: 48 }], ledger: [], stores: [] },
      "last-light": { hist: [{ id: 1, qty: 40, price: 25, chan: "Website" }], ledger: [], stores: [] },
    },
    taxCenter: null,
  });
}

// ── Stockroom › Sales records + Customers sample (sales worker): a third title with real-shaped sales (order number,
// channel, price, date, email), a voided one, a gift, one recorded in US dollars, a consignment shipment, repeat buyers,
// and enough rows to page. Added on top of whatever the block above loaded.
{
  const base = stockroomApi.load;
  stockroomApi.load = async (): Promise<StockroomRecords> => {
    const records = await base();
    if (EMPTY_STOCKROOM) return records;
    const people = [["Ada Example", "ada@example.com"], ["Ben Example", "ben@example.com"], ["Cleo Example", "cleo@example.com"], ["Dee Example", "dee@example.com"]];
    const hist: Array<Record<string, unknown>> = Array.from({ length: 64 }, (_, i) => {
      const [name, email] = people[i % people.length];
      const day = String(1 + (i % 28)).padStart(2, "0");
      return { num: `${1100 + i}`, chan: ["Website", "POS", "Direct", "Book Fair"][i % 4], qty: 1 + (i % 3), price: 22, date: `2026-10-${day}`, shipName: name, shipEmail: email, notes: i % 9 === 0 ? "Signed copy" : "", enteredBy: "Publisher" };
    });
    hist.push(
      { num: "1200", chan: "Website", qty: 2, price: 22, date: "2026-10-30", shipName: "Eve Example", shipEmail: "eve@example.com", voided: true, voidedAt: Date.parse("2026-10-31T12:00:00Z") },
      { num: "1201", chan: "Gratuity", qty: 1, price: 0, date: "2026-10-29", notes: "Gift to a reviewer", gratuity: true },
      { num: "1202", chan: "Website", qty: 1, price: 25, date: "2026-10-28", cur: "USD", shipName: "Fay Example", shipEmail: "fay@example.com", payment: { currency: "USD", amount: 25, convertedTotal: 25 } },
    );
    return {
      ...records,
      books: [...records.books, { id: "paper-moons", title: "Paper Moons", author: "Cleo Example", maxPrint: 400, threshold: 20, listPrice: 22, currency: "CAD" }],
      states: { ...records.states, "paper-moons": { hist, ledger: [{ type: "Shipment", storeName: "Corner Books", qty: 20, date: "2026-10-05", notes: "First delivery" }] } },
    };
  };
}

// ── Stockists / Shipping / Open call samples (block of the stockists page; adds to the records above) ──
{
  const base = stockroomApi.load;
  const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
  stockroomApi.load = async () => {
    const r = await base();
    if (!r.books.length) return r;
    r.books = r.books.map((b) => ({ currency: "CAD", ...b }));
    const [salt, night] = ["salt-hours", "night-songs"];
    const sale = (id: number, storeId: number, storeName: string, ago: number, qty: number, status: string) => ({ id, type: "Sale", storeId, storeName, date: day(ago), qty, rate: 40, amountDue: qty * 12, status, sheetsId: `s${id}` });
    const ship = (id: number, storeId: number, storeName: string, ago: number, qty: number) => ({ id, type: "Shipment", storeId, storeName, date: day(ago), qty, amountDue: 0, status: "OK", sheetsId: `s${id}` });
    const web = (num: string, ago: number, extra: object = {}) => ({ id: Number(num.slice(4)), chan: "Website", num, date: day(ago), qty: 1, shipName: `Customer ${num}`, shipAddr1: "1 Example St", shipCity: "Toronto", shipCountry: "Canada", shippingPaid: 8, ...extra });
    r.states[salt] = {
      ...r.states[salt],
      stores: [
        { id: 1, name: "Corner Books", city: "Toronto", region: "ON", country: "Canada", rate: 40, sent: 10, sold: 4, returned: 0, outstanding: 6, amountOwed: 48 },
        { id: 2, name: "Harbour Gifts", city: "Halifax", region: "NS", country: "Canada", rate: 40, sent: 6, sold: 6, returned: 0, outstanding: 0, amountOwed: 0 },
        { id: 3, name: "Lakeside Co-op", city: "Kingston", region: "ON", country: "Canada", rate: 35, sent: 8, sold: 2, returned: 0, outstanding: 5, amountOwed: 24 },
      ],
      ledger: [ship(1, 1, "Corner Books", 90, 10), sale(2, 1, "Corner Books", 40, 4, "pending"), ship(3, 2, "Harbour Gifts", 80, 6), sale(4, 2, "Harbour Gifts", 30, 6, "paid"), ship(5, 3, "Lakeside Co-op", 60, 8), sale(6, 3, "Lakeside Co-op", 20, 2, "pending")],
      invoices: [
        { id: "i1", num: "INV-2026-001", status: "sent", date: day(60), dueDate: day(20), total: 48, currency: "CAD", storeName: "Corner Books", storeId: 1, storeEmail: "shop@example.com", items: [{ _ledgerId: 2 }], reminders: [{ status: "sent", at: Date.now() - 5 * 86_400_000, kind: "auto" }] },
        { id: "i2", num: "INV-2026-002", status: "paid", date: day(70), dueDate: day(40), total: 72, currency: "CAD", storeName: "Harbour Gifts", storeId: 2 },
        { id: "i3", num: "INV-2026-003", status: "sent", date: day(10), dueDate: day(-20), total: 24, currency: "CAD", storeName: "Lakeside Co-op", storeId: 3 },
      ],
      // Quotes and repeating invoices (?page=stockroom/quotes, stockroom/recurring).
      quotes: [
        { id: "q1", num: "Q-2026-001", kind: "quote", status: "sent", date: day(6), validUntil: day(-24), total: 180, subtotal: 180, currency: "CAD", currencyCode: "CAD", storeName: "Corner Books", storeId: 1, storeEmail: "shop@example.com", billTo: "store", items: [{ description: "Salt Hours", qty: 15, unitPrice: 12 }] },
        { id: "q2", num: "Q-2026-002", kind: "quote", status: "accepted", date: day(20), validUntil: day(-10), total: 96, subtotal: 96, currency: "CAD", currencyCode: "CAD", storeName: "Harbour Gifts", storeId: 2, billTo: "store", acceptedAt: Date.now() - 12 * 86_400_000, invoiceId: "i2", invoiceNum: "INV-2026-002", items: [{ description: "Salt Hours", qty: 8, unitPrice: 12 }] },
        { id: "q3", num: "Q-2026-003", kind: "quote", status: "sent", date: day(45), validUntil: day(15), total: 60, subtotal: 60, currency: "CAD", currencyCode: "CAD", storeName: "Lakeside Co-op", storeId: 3, billTo: "store", items: [{ description: "Salt Hours", qty: 5, unitPrice: 12 }] },
        { id: "q4", num: "Q-2026-004", kind: "quote", status: "draft", date: day(1), validUntil: day(-29), total: 240, subtotal: 240, currency: "CAD", currencyCode: "CAD", storeName: "Fern Reading Room", billTo: "person", items: [{ description: "Salt Hours, signed", qty: 12, unitPrice: 20 }] },
      ],
      recurringInvoices: [
        { id: "rep-a", kind: "recurring", status: "active", every: "month", nextDate: day(-9), anchorDay: Number(day(-9).slice(8)), dueDays: 14, autoEmail: true, total: 120, subtotal: 120, currency: "CAD", currencyCode: "CAD", storeName: "Corner Books", storeId: 1, storeEmail: "shop@example.com", billTo: "store", items: [{ description: "Monthly restock", qty: 10, unitPrice: 12 }], made: [{ date: day(21), invoiceId: "i1", num: "INV-2026-001" }] },
        { id: "rep-b", kind: "recurring", status: "active", every: "quarter", nextDate: day(-40), anchorDay: 1, dueDays: 30, autoEmail: false, total: 45, subtotal: 45, currency: "CAD", currencyCode: "CAD", storeName: "Fern Reading Room", billTo: "person", items: [{ description: "Subscription", qty: 3, unitPrice: 15 }], made: [] },
        { id: "rep-c", kind: "recurring", status: "paused", every: "week", nextDate: day(-3), dueDays: 7, autoEmail: true, total: 24, subtotal: 24, currency: "CAD", currencyCode: "CAD", storeName: "Lakeside Co-op", storeId: 3, billTo: "store", items: [{ description: "Weekly zines", qty: 2, unitPrice: 12 }], made: [] },
      ],
      hist: [...((r.states[salt] as { hist?: unknown[] }).hist || []), web("WEB-1041", 9), web("WEB-1042", 4), web("WEB-1043", 1), web("WEB-1044", 12, { trackingNumber: "7023110000451" }), web("WEB-1045", 6, { shipName: "Ben Example" })],
    };
    r.states[night] = {
      ...r.states[night],
      stores: [{ id: 11, name: "Corner Books", city: "Toronto", region: "ON", country: "Canada", rate: 40, sent: 5, sold: 1, returned: 0, outstanding: 4, amountOwed: 12 }],
      ledger: [ship(21, 11, "Corner Books", 50, 5), sale(22, 11, "Corner Books", 15, 1, "pending")],
      openCall: [
        { id: "c1", name: "Mira Example", email: "mira@example.com", selectionSent: true, creditReceived: false, createdAt: new Date(Date.now() - 20 * 86_400_000).toISOString() },
        { id: "c2", name: "Theo Example", email: "theo@example.com", selectionSent: false, createdAt: new Date(Date.now() - 3 * 86_400_000).toISOString() },
        { id: "c3", name: "Noor Example", email: "", selectionSent: true, creditReceived: true, cmykSent: false, createdAt: new Date(Date.now() - 12 * 86_400_000).toISOString() },
        { id: "c4", name: "Ana Example", email: "ana@example.com", selectionSent: true, creditReceived: true, cmykSent: true, filesReceived: true, preorderSent: true, createdAt: new Date(Date.now() - 40 * 86_400_000).toISOString() },
      ],
    };
    const postage = (num: string, amount: number) => ({ id: `p${num}`, cat: "Shipping & Postage", desc: "Canada Post label", amount, baseAmount: amount, shippingMatchStatus: "matched", shippingOrderNumber: num });
    const kept = ((r.taxCenter as Record<string, any> | null)?.businessExpenses || []) as Record<string, unknown>[];
    // Bills to pay (?page=stockroom/bills): one late, one due soon, one later, one paid.
    const bill = (id: string, supplier: string, desc: string, amount: number, due: number, extra: object = {}) => ({ id, supplier, desc, cat: "Printing & Production", amount, currency: "CAD", billDate: day(due + 30), dueDate: day(due), ref: `B-${id}`, status: "open", createdAt: Date.now(), ...extra });
    const bills = [
      bill("201", "Riso Print Co", "Cover run, Salt Hours", 640, 4),
      bill("202", "Paper Mill Supply", "Cream text stock", 212.4, -2),
      bill("203", "Northern Bindery", "Saddle stitching", 180, -21),
      bill("204", "Ink & Drum", "Drums and ink", 96, 12, { status: "paid", paidDate: day(10), paidAt: Date.now() - 10 * 86_400_000, expenseId: 77 }),
    ];
    r.taxCenter = { ...(r.taxCenter || {}), businessExpenses: [...kept, postage("WEB-1044", 14.5), postage("WEB-1045", 8.2)], bills };
    return r;
  };
}

// ── Stockroom › Till: six titles, one sold out (?page=stockroom/pos) ──
if (/page=stockroom(\/|%2F)pos/.test(window.location.search) && !EMPTY_STOCKROOM) {
  const titles: Array<[string, string, number, number]> = [
    ["salt", "Salt Almanac", 18, 38], ["tide", "Tidewrack", 12, 22], ["ferry", "The Ferry Poems", 10, 40],
    ["lantern", "Lantern Season", 22, 0], ["weather", "Small Weather", 7, 60], ["atlas", "Harbour Atlas", 28, 14],
  ];
  stockroomApi.load = async (): Promise<StockroomRecords> => ({
    books: titles.map(([id, title, listPrice, stock]) => ({ id, title, listPrice, currency: "CA$", maxPrint: stock })),
    states: Object.fromEntries(titles.map(([id, , , stock]) => [id, { stock, hist: [] }])),
    taxCenter: null,
  });
}

// ── Stockroom writes (record a sale / void, sales worker): the records above go into an in-memory stockroom
// (stockroomMemory.ts) the first time a page reads them, and every page reads and saves through it from then on, so
// ?page=stockroom/history can record and void sales with nothing reaching Firestore. `?stocksave=offline` makes every
// save fail as an unreachable server does; `window.__stockroomMemory` is the stockroom, for checks. ──
{
  const base = stockroomApi.load;
  let memory: MemoryStockroom | null = null;
  const offline = new URLSearchParams(window.location.search).get("stocksave") === "offline";
  const ready = async () => {
    if (memory) return memory;
    const records = await base();
    const mem = new MemoryStockroom();
    mem.putCatalog(records.books);
    for (const [id, state] of Object.entries(records.states)) {
      const book = records.books.find((b) => b.id === id) ?? null;
      const copy = JSON.parse(JSON.stringify(state)) as Record<string, unknown>;
      // Ids the old app gives every sale (its first load adds any missing), and its totals, as a stored book has them.
      if (Array.isArray(copy.hist)) (copy.hist as Array<Record<string, unknown>>).forEach((h, i) => { h.sheetsId ??= `fixture-${id}-${i}`; });
      recomputeAfters(copy, book);
      mem.putBook(id, copy);
    }
    (window as unknown as { __stockroomMemory?: MemoryStockroom }).__stockroomMemory = mem;
    return (memory = mem);
  };
  stockroomApi.load = async () => {
    if (EMPTY_STOCKROOM) return base();
    const records = await base();
    const fresh = await loadStockroom((await ready()).device());
    return { ...records, states: { ...records.states, ...fresh.states }, invoiceSettings: fresh.invoiceSettings ?? records.invoiceSettings ?? null };
  };
  const writer = async () => createStockroomWriter((await ready()).device({ offline }));
  stockroomWriteApi.saveBookState = async (bookId, mutate, opts) => (await writer()).saveBookState(bookId, mutate, opts);
  stockroomWriteApi.commitBookState = async (pending) => createStockroomWriter((await ready()).device()).commitBookState(pending);
  // The Tax centre's own record isn't in this memory until its first save, which then starts from what the page shows.
  stockroomWriteApi.updateSetting = async (key, mutate) => {
    const seed = key === "taxCenter" ? (await stockroomApi.load()).taxCenter : null;
    return (await writer()).updateSetting(key, (current) => mutate(current ?? seed));
  };
  stockroomWriteApi.saveSetting = async (key, value, opts) => (await writer()).saveSetting(key, value, opts);

  // Exchange rates: no rate services are asked from the fixture. A logged expense in another currency takes 1.4, and
  // the Tax centre's background refresh finds nothing to do.
  const { taxRatesApi } = await import("../app/admin/stockroom/taxRates");
  taxRatesApi.expenseRatesFor = async (items) => Object.fromEntries(items.map((i) => [`${i.currency.toUpperCase()}@${i.date}`, 1.4]));
  taxRatesApi.refreshTaxRates = async () => null;

  // Website orders (Stock and sales › Website orders): the website's inbox in memory, with one paid order for the
  // first book, brought in through the same write layer. `window.__websiteLink` is the inbox, for checks.
  const { websiteLinkApi } = await import("../app/admin/stockroom/WebsiteOrders");
  const { MemoryWebsiteLink } = await import("../app/admin/stockroom/websiteLinkMemory");
  const { loadLinkBooks } = await import("../app/admin/stockroom/stockroomData");
  const { onStockroomSaved } = await import("../app/admin/stockroom/stockroomWrite");
  websiteLinkApi.deps = () => {
    let link: InstanceType<typeof MemoryWebsiteLink> | null = null;
    const linked = async () => {
      if (link) return link;
      const mem = await ready();
      link = new MemoryWebsiteLink(mem);
      (window as unknown as { __websiteLink?: unknown }).__websiteLink = link;
      const first = [...mem.parts.keys()][0];
      if (first) link.push({
        v: 1, orderId: "WEB-2001", number: "#2001", hash: "f1", test: false, paidAt: new Date().toISOString(), paidDay: new Date().toISOString().slice(0, 10),
        paymentMethod: "Stripe", paymentStatus: "paid", refundState: "none", refund: null,
        totals: { subtotal: 20, discount: 0, discountCode: "", shipping: 8, tax: 0, total: 28, giftCard: 0 }, charged: { currency: "CAD", amountMinor: 2800 },
        customer: { name: "Sam Reader", email: "sam@example.com", phone: "", address: { city: "Toronto", state: "ON", country: "CA" } },
        fulfillment: { method: "shipping", status: "paid", trackingNumber: "", trackingCarrier: "", trackingUrl: "", shippedDay: null, labelSource: null },
        books: { [first]: { net: 1, sold: 1, restocked: 0, unitCAD: 20, merchCAD: 20, preorder: false, titles: [] } }, firstBook: first, unlinked: [],
      });
      return link;
    };
    const lazyIO = {
      watchPending: (cb: any, onError: any) => { let stop = () => {}; void linked().then((l) => { stop = l.io().watchPending(cb, onError); }); return () => stop(); },
      watchStatus: (cb: any, onError: any) => { let stop = () => {}; void linked().then((l) => { stop = l.io().watchStatus(cb, onError); }); return () => stop(); },
      markSwitchedOn: async (at: string) => (await linked()).io().markSwitchedOn(at),
      publish: async (args: any) => (await linked()).io().publish(args),
    };
    return {
      link: lazyIO,
      loadBooks: async () => loadLinkBooks((await ready()).device()),
      // Straight into the in-memory stockroom (a later sample block swaps stockroomWriteApi for its own save).
      saveBook: async (id, mutate) => createStockroomWriter((await ready()).device()).saveBookState(id, mutate),
      rate: async () => null,
      rates: () => ({}),
      chargeIntents: () => ({}),
      onSaved: onStockroomSaved,
    };
  };
  // The runner is mounted for the shop's owner only; `?weblink=1` starts it for the fixture's own user.
  if (new URLSearchParams(location.search).get("weblink") === "1") {
    const { createWebsiteLinkRunner } = await import("../app/admin/stockroom/websiteLinkRun");
    createWebsiteLinkRunner(websiteLinkApi.deps()).start();
  }
}

// ── Stockists › Mark paid (block of the stockist-pay page): saves into memory, receipts are only recorded ──
const saved: Record<string, any> = {};
{
  const load = stockroomApi.load;
  stockroomApi.load = async () => { const r = await load(); Object.assign(r.states, saved); return r; };
  stockroomWriteApi.saveBookState = async (bookId: string, mutate: (s: any) => any) => {
    const r = await stockroomApi.load();
    const before = r.states[bookId];
    if (!before) return { status: "refused", reason: "unknown-book", message: "That book isn't in the stockroom." } as any;
    try {
      const state = (await mutate(structuredClone(before))) ?? before;
      saved[bookId] = state;
      return { status: "saved", state, merged: false, conflicts: [], written: ["invoices", "ledger", "stores"] } as any;
    } catch (error) {
      return { status: "refused", reason: "no-permission", message: (error as Error).message } as any;
    }
  };
  stockistReceiptApi.send = async (receipt) => { ((window as any).__fixtureReceipts ||= []).push(receipt); return { to: receipt.to }; };
  // Card pay links: made in memory. ?links=unconnected, off (Stripe can't be reached) shows the other answers.
  const links = new URLSearchParams(location.search).get("links");
  Object.assign(invoiceCardPayApi, {
    ready: async () => ({ on: true, ready: links !== "unconnected" }),
    make: async (link: { ref: string }) => {
      if (links === "off") throw new Error("Stripe didn't answer. Try again in a minute.");
      if (links === "unconnected") throw Object.assign(new Error("Connect Stripe first."), { code: "not_available" });
      const token = [...link.ref].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(16).padStart(32, "0");
      return { token, url: `https://yourpress.example/track?invoicePay=${token}` };
    },
    status: async () => ({}), update: async () => undefined,
    close: async () => ({ paid: false, paidAt: null, amountMinor: 0, currency: "" }),
  });
  stockistReceiptApi.sendNote = async (note) => { ((window as any).__fixtureReceipts ||= []).push(note); return { to: note.to }; };
}

const order = (n: number, status: string, name: string) => ({
  id: `o${n}`, orderId: `FIXTURE-${n}`, status, paymentStatus: "paid", createdAt: new Date(Date.now() - n * 3_600_000).toISOString(),
  customer: { name, email: `buyer${n}@example.com` },
  items: [{ id: "b1", title: "Salt Hours", quantity: n, price: 20 }], total: 20 * n, subtotal: 20 * n, currency: "CAD",
  // Sales tax and the card fee as the server records them (Stockroom › Tax centre reads these).
  tax: 2.6 * n, taxLines: [{ name: "HST ON", cents: 260 * n }], fee: 88 * n, payoutId: n < 3 ? "po_fixture" : "po_fixture_2", payoutDate: new Date(Date.now() - (n < 3 ? 2 : 9) * 86_400_000).toISOString(), ...(n === 3 ? { net: 6000 - 264 - 1500 } : {}),
  shippingAddress: { street: "1 Example St", city: "Toronto", state: "ON", zip: "M5V 1A1", country: "Canada" },
  trackingKey: `key${n}`, fulfillmentStatus: status === "shipped" ? "shipped" : "unfulfilled",
});
const ORDERS = [order(1, "paid", "Ada Example"), { ...order(2, "paid", "Ben Example"), locale: "fr-CA" } as any, order(3, "shipped", "Cleo Example")];

// Read once here: opening a page rewrites the address.
const RETURN_SAMPLE = new URLSearchParams(location.search).get("return");
// One open order with its address reviewed, two lines and a parcel already sent ahead (Send part now, plan 24.5).
function orderDetail(id: string) {
  const base: any = ORDERS.find((o) => o.id === id);
  if (!base) return null;
  const o: any = {
    ...base, customer: { ...base.customer, address: base.shippingAddress },
    items: [...base.items, { id: "b2", title: "Night Songs", quantity: 1, price: 18 }],
    ...(id === "o2" ? { partShipments: [{ id: "p1", lines: [{ line: 0, title: "Salt Hours", quantity: 1 }], trackingCarrier: "Canada Post", trackingNumber: "7023 1100 0045", trackingUrl: "", shippedAt: new Date(Date.now() - 86_400_000).toISOString() }] } : {}),
  };
  o.operations = { addressReviewed: addressKey(o) };
  // `?return=asked` (or `approved`) opens the shipped order with a return on it: what went wrong, the wish and the label row.
  const asked = RETURN_SAMPLE;
  if (id === "o3" && asked) {
    const at = new Date(Date.now() - 86_400_000).toISOString();
    o.customerRequest = { type: "return", status: asked === "asked" ? "open" : "handled", createdAt: at, items: [{ index: 0, quantity: 2 }], reason: "damaged", wants: "gift_card", message: "The corner was bent when I opened the box." };
    if (asked !== "asked") {
      const label = { path: "return-labels/o3/label-sample.pdf", type: "application/pdf" };
      o.returnProgress = { state: "approved", approvedAt: at, updatedAt: at, instructions: "Wrap it well and use the label.", label: { addedAt: at } };
      o.operations.returnCase = { state: "approved", instructions: o.returnProgress.instructions, label };
    }
  }
  return o;
}

const known: Record<string, (...a: any[]) => any> = {
  getOrderById: async (id: string) => orderDetail(id),
  // Marketing › Discounts as in the mockup: two live codes, one automatic offer and one that ended.
  getDiscounts: async () => [
    { id: "d1", code: "WINTER10", method: "code", type: "percentage", value: 10, minOrderAmount: 30, isActive: true, usageCount: 4 },
    { id: "d2", code: "LAUNCH", method: "code", type: "freeship", isActive: true, expiryDate: "2026-11-01", usageCount: 31 },
    { id: "d3", method: "automatic", title: "Two zines for $12", type: "fixed", value: 4, minQuantity: 2, isActive: true },
    { id: "d4", code: "FRIENDS", method: "code", type: "fixed", value: 5, isActive: false },
  ],
  // Settings › Shipping › Profiles (`?page=settings/shipping`): the General profile with two zones, so "New profile" opens.
  getShippingProfiles: async () => [{ id: "general-profile", name: "General", zones: [
    { id: "z-ca", name: "Canada", countries: ["CA"], rates: [{ id: "r1", name: "Standard", firstItem: 8, additionalItem: 3, deliveryDays: "3–5" }] },
    { id: "z-us", name: "United States", countries: ["US"], rates: [{ id: "r2", name: "Standard", firstItem: 12, additionalItem: 4, deliveryDays: "" }] },
  ] }],
  // Marketing › Gift cards as in the mockup: an unspent card, a part-spent one and one you turned off.
  getGiftCards: async () => [
    { id: "g1", last4: "4F2A", balanceMinor: 2500, initialMinor: 2500, source: "order", orderId: "o1", recipientName: "Cleo Example", createdAt: "2026-11-09T10:00:00.000Z" },
    { id: "g2", last4: "77B1", balanceMinor: 850, initialMinor: 3000, source: "manual", createdAt: "2026-11-02T10:00:00.000Z" },
    { id: "g3", last4: "0C9D", balanceMinor: 5000, initialMinor: 5000, source: "manual", enabled: false, createdAt: "2026-10-20T10:00:00.000Z" },
  ],
  // o2's customer added a book after paying (plan 24.6): an open payment-link order that ships with it.
  getOrdersShippingWith: async (id: string) => (id === "o2" ? [{ id: "o2-add", orderId: "ADD-2", shipsWith: "o2", paymentStatus: "unpaid", status: "pending_payment", items: [{ id: "b2", title: "Night Songs", quantity: 1 }], paymentLink: { expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString() } }] : []),
  getOrders: async () => ORDERS,
  getAllOrders: async () => ORDERS,
  getFulfillmentOrders: async () => ORDERS,
  getRecentFulfillmentOrders: async () => ORDERS,
  getBooks: async () => A11Y_BOOKS,
  // Books › edit › More details: own details, one only for books, a yes or no, a photo and a file (phase 4 shots).
  getBookFields: async () => [
    { key: "series", label: "Series", kind: "text", details: true },
    { key: "signed", label: "Signed by the author", kind: "yesno", groups: ["books"], details: true },
    { key: "size_chart", label: "Size chart", kind: "image", groups: ["clothing"], details: true },
    { key: "reading_guide", label: "Reading guide", kind: "file", details: true },
  ],
  saveBookFields: async (fields: any[]) => fields,
  // A screenshot of the post composer sets __fixtureWebPhotos: the composer only offers web (https) photos, which the
  // check's own page.route answers; every other check keeps the offline pictures.
  getAllBooks: async () => ((window as any).__fixtureWebPhotos
    ? A11Y_BOOKS.map((b: any, i: number) => ({ ...b, photos: (b.photos || []).map((p: any) => ({ ...p, url: `https://photos.example/cover-${i + 1}.jpg` })) }))
    : A11Y_BOOKS),
  getSettings: async () => ({}),
  // Settings › Customer accounts and Customers: every second customer has an account, and two who haven't bought yet.
  getAccountEmails: async () => new Set<string>([...new Set<string>((await (adminApi as any).getOrders()).map((o: any) => String(o.customer?.email || "").toLowerCase()).filter(Boolean))].filter((_, i) => i % 2 === 0).concat("new1@example.com", "new2@example.com")),
  saveCustomerAccounts: async () => undefined,
  saveCheckoutQuestions: async (questions: any[]) => questions,
  // Analytics: the shop's own visit counter for every day asked, with a steady made-up pattern (no Google here).
  getDailyAnalyticsBetween: async (from: string, to: string) => {
    const rows: any[] = [];
    for (let k = from, i = 0; k <= to && i < 900; i++, k = new Date(Date.parse(`${k}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)) {
      const visits = 18 + ((i * 7) % 23) + (new Date(`${k}T12:00:00Z`).getUTCDay() === 6 ? 14 : 0);
      rows.push({ id: k, date: k, visits,
        sources: { instagram: Math.round(visits * 0.4), direct: Math.round(visits * 0.3), "google com": Math.round(visits * 0.2), newsletter: Math.round(visits * 0.1) },
        devices: { phone: Math.round(visits * 0.7), computer: Math.round(visits * 0.25), tablet: Math.round(visits * 0.05) },
        bookViews: { b1: Math.round(visits * 0.3), b2: Math.round(visits * 0.2), b3: Math.round(visits * 0.1) },
        bookAdds: { b1: Math.round(visits * 0.04), b2: Math.round(visits * 0.03) },
        funnel: { view: Math.round(visits * 0.6), add_to_cart: Math.round(visits * 0.12), checkout_start: Math.round(visits * 0.06), purchase: i % 5 === 0 ? 1 : 0 },
        searches: { poetry: 2, riso: 1, ...(i % 3 === 0 ? { "night songs": 1 } : {}) }, noResults: i % 4 === 0 ? { "cook book": 1 } : {},
        checkout: { email: Math.round(visits * 0.05), address: Math.round(visits * 0.04), delivery: Math.round(visits * 0.03), pay: Math.round(visits * 0.03), fields: i % 6 ? 0 : 1, declined: i % 9 ? 0 : 1 },
        vitals: { phone_ggg: Math.round(visits * 0.4), phone_ogg: Math.round(visits * 0.2), computer_ggg: Math.round(visits * 0.25) } });
    }
    return rows;
  },
  // A list, though its name doesn't end like one: the Overview's alerts read it on the way back from an order.
  // `&alerts=1`: two emails that didn't go through and one waiting to send again, so the Alerts page has tiles.
  getStripeWebhookStatus: async () => null,
  getBackupStatus: async () => undefined,
  getClientErrors: async () => [],
  getRecentEmailLog: async () => SAMPLE_ALERTS ? [
    { id: "e1", status: "failed", at: new Date(Date.now() - 3_600_000).toISOString(), to: "reader@example.com" },
    { id: "e2", status: "bounced", at: new Date(Date.now() - 7_200_000).toISOString(), to: "fan@example.com" },
    { id: "e3", status: "queued", outboxId: "q1", at: new Date(Date.now() - 600_000).toISOString() },
  ] : [],
  getAdminBadgeCounts: async () => ({ pendingReviews: 0, unreadMessages: 1, openPrivacyRequests: 0 }),
  listNewsletterIssues: async () => {
    const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
    const kind = NEWSLETTERS;
    const items = A11Y_BOOKS.slice(0, 3).map((b: any) => ({ id: b.id, title: b.title, photo: b.photos?.[0]?.url }));
    if (kind === "none") return [];
    const nine = new Date(Date.now() + 86_400_000); nine.setUTCHours(14, 0, 0, 0);
    return [
      { id: "n5", subject: "Three new books", body: "Mina Cole wrote Salt Hours on a ferry over one winter. We printed it in two blues.", buttonText: "Read the first pages", buttonUrl: "https://example.com/books/salt", items, to: "list", status: "scheduled", sendAt: nine.toISOString(), audience: 412, sent: 0, tracked: true, createdAt: day(-0.1) },
      ...(kind === "paused" ? [{ id: "n4", subject: "Where to find us", status: "paused", audience: 42, sent: 18, tracked: true, lastError: "Sending stopped after 5 failed tries in a row. Check Settings › Email sender, then press Resume.", createdAt: day(-0.2) }] : []),
      { id: "n3", subject: "Spring list is here", body: "Three books, two prints and a very good tote bag. Everything ships from the studio this week.", to: "list", buttonText: "Read the first pages", buttonUrl: "https://example.com/a", items, status: "sent", audience: 412, sent: 412, tracked: true, createdAt: day(-9), startedAt: day(-9), finishedAt: day(-9),
        results: { opened: 231, clicked: 64, bought: 21, sold: 486, items: [{ id: items[0].id, title: items[0].title, quantity: 9, amount: 216 }, { id: items[1].id, title: items[1].title, quantity: 6, amount: 150 }, { id: "gone", title: "Tote bag", quantity: 4, amount: 120 }], links: [{ label: items[0].title, count: 38 }, { label: "“Read the first pages”", count: 17 }, { label: "Fair dates", count: 9 }] } },
      { id: "n2", subject: "The winter fair, and a box set", status: "sent", audience: 398, sent: 398, tracked: true, createdAt: day(-40), startedAt: day(-40), finishedAt: day(-40), results: { opened: 243, clicked: 48, bought: 11, sold: 312.5, items: [], links: [] } },
      { id: "n1", subject: "Winter sale", status: "sent", audience: 40, sent: 40, createdAt: "2026-10-01T15:00:00Z", finishedAt: "2026-10-01T15:30:00Z" },
    ];
  },
  // Sales channels and Social posts (plan 27.5, 27.6): Facebook & Instagram and Pinterest connected, TikTok not, and a
  // post of each kind in the list.
  social: async (step: string) => {
    const img = (A11Y_BOOKS[0] as any).photos[0].url;
    if (step === "status") return { enabled: true, networks: [
      { network: "meta", name: "Facebook & Instagram", available: true, connected: true, problem: null, accountName: "Ada Example", canSendCatalog: true,
        places: [{ id: "fb:111", kind: "facebookPage", name: "Example Press" }, { id: "ig:222", kind: "instagram", name: "@examplepress" }],
        catalog: { sentAt: new Date(Date.now() - 86_400_000).toISOString(), feedUrl: "https://example.web.app/social-product-feed.csv" } },
      { network: "pinterest", name: "Pinterest", available: true, connected: true, problem: null, accountName: "examplepress", canSendCatalog: true,
        places: [{ id: "pin:900", kind: "pinterestBoard", name: "New books" }], catalog: null },
      { network: "tiktok", name: "TikTok", available: true, connected: false, problem: null, accountName: null, places: [], catalog: null, canSendCatalog: false },
      { network: "tiktokads", name: "TikTok product list", available: true, connected: false, problem: null, accountName: null, places: [], catalog: null, canSendCatalog: true, canPost: false },
      { network: "snapchat", name: "Snapchat", available: true, connected: true, problem: null, accountName: "Example Press", canSendCatalog: true, canPost: false,
        places: [{ id: "snap:1", kind: "business", name: "Example Press" }, { id: "snap:2", kind: "business", name: "Example Events" }],
        catalog: { sentAt: new Date(Date.now() - 86_400_000).toISOString(), feedUrl: "https://example.web.app/social-product-feed.csv", placeId: "snap:1" } },
      { network: "reddit", name: "Reddit", available: true, connected: false, problem: null, accountName: null, places: [], catalog: null, canSendCatalog: true, canPost: false },
    ] };
    if (step === "posts") return { posts: [
      { id: "p1", bookId: "b1", bookTitle: "Salt Hours", imageUrl: img, caption: "Salt Hours, new this week.\n\n$20.00. Link in the post.", status: "scheduled",
        sendAt: new Date(Date.now() + 2 * 86_400_000).toISOString(), createdAt: new Date().toISOString(), results: {},
        places: [{ id: "fb:111", kind: "facebookPage", name: "Example Press" }, { id: "ig:222", kind: "instagram", name: "@examplepress" }] },
      { id: "p2", bookId: "b2", bookTitle: "Night Songs", imageUrl: img, caption: "Night Songs is back in stock.", status: "partly",
        sendAt: new Date(Date.now() - 3_600_000).toISOString(), createdAt: new Date(Date.now() - 3_600_000).toISOString(),
        places: [{ id: "fb:111", kind: "facebookPage", name: "Example Press" }, { id: "pin:900", kind: "pinterestBoard", name: "New books" }],
        results: { "fb:111": { state: "posted" }, "pin:900": { state: "failed", message: "Pinterest turned that down. Check the photo and the words, then try again." } } },
    ] };
    return {};
  },
  digitalUpdate: async (op: string) => (op === "send"
    ? { ok: true, latest: { id: "u1", status: "queued", audience: 12, sent: 0, failed: 0, createdAt: new Date().toISOString(), finishedAt: "", lastError: "" } }
    : { buyers: 12, latest: null }),
  newsletterAdmin: async (op: string, payload: Record<string, any> = {}) => {
    const counts = { list: 412, buyers: 236, everyone: 540, launch: 145 };
    const groups = [
      { id: "g1", name: "Newsletter regulars", audience: 64, leftOut: 0, names: ["Noor Haddad", "Ben Okafor", "June Park", "Lea Roy"] },
      { id: "g2", name: "Best customers", audience: 38, leftOut: 9, names: ["June Park", "Ann Lee", "Ravi Shah", "Mia Cole"] },
      { id: "g3", name: "Quiet for a while", audience: 57, leftOut: 21, names: ["Tom Wells", "Ida Berg", "Sam Ito"] },
      { id: "g4", name: "Wholesale", audience: 0, leftOut: 6, names: [] },
    ];
    if (payload.to === "unopened" && op === "audience") return { audience: 176, name: "Spring list is here" };
    if (op === "audiences") return { counts, groups };
    if (op === "audience") return payload.to === "group" ? groups.find((g) => g.id === payload.group) || { audience: 0 } : { audience: counts[(payload.to || "list") as keyof typeof counts] };
    return op === "results" ? {} : { ok: true, to: "owner@example.com", audience: 42 };
  },
};
// Lists answer with an empty list and everything else with nothing, as an offline shop would.
const quiet = (key: string) => async () => (/^(get|list)\w*(s|Orders|List)$/.test(key) || /^(getShippingProfiles|getDiscounts|getGiftCards)$/.test(key) ? [] : null);
for (const key of Object.keys(adminApi as any)) {
  const original = (adminApi as any)[key];
  if (typeof original !== "function" || key === "onAuthStateChange") continue;
  (adminApi as any)[key] = known[key] || quiet(key);
}
// Matches with the stockroom (Inventory app link): none, unless a check sets `window.__fixtureLinks` before loading.
const links = () => ((window as any).__fixtureLinks ||= {});
inventoryLinkApi.links = async () => links();
inventoryLinkApi.state = async () => ({ links: links() });
inventoryLinkApi.linkNewBook = async (bookId: string, inventoryBookId: string, variantId: string | null = null) => {
  links()[bookId] = variantId ? { ...links()[bookId], [variantId]: inventoryBookId } : { _: inventoryBookId };
  return { links: { ...links() }, already: false };
};
// The stockroom's books, for matching a product's editions on its Stock and sales tab.
inventoryLinkApi.catalog = async () => ({ books: [
  { id: "inv-tee-s", title: "Tee small", author: "", isbn: "", currency: "CAD", maxPrint: null, onHand: 12, feedAt: null },
  { id: "inv-tee", title: "Tee", author: "", isbn: "", currency: "CAD", maxPrint: null, onHand: 40, feedAt: null },
  { id: "inv-salt", title: "Salt Almanac", author: "", isbn: "9780000000001", currency: "CAD", maxPrint: null, onHand: 7, feedAt: null },
] });
(window as any).__adminFixture = { orders: ORDERS };

// Settings › General › Web address: ?domain=waiting (lines to add, one found), old (one old line left), cloud, locked,
// allow (one press), ask (another website is open there), prepare, making, padlock (its padlock first), switch, securing, taken, wanted (a name being bought), live, wwwleft; else only the free address, where any
// name typed starts at "waiting" and gets there by itself (one ending in "free.com" belongs to nobody). &seller=Porkbun
// (GoDaddy, Namecheap, Cloudflare, IONOS) draws that seller's form. slip: a line typed nearly right. slow: a padlock past a
// day. broken: the first look fails. Nothing leaves the page.
{
  const mode = new URLSearchParams(window.location.search).get("domain") || "";
  const asked = new URLSearchParams(window.location.search).get("seller");
  const FREE = "moth-press.shops.example";
  const OWN = "mothpress.example";
  let main = mode === "live" || mode === "wwwleft" ? OWN : FREE;
  let wanted: { name: string; bought: boolean } | undefined = mode === "wanted" ? { name: OWN, bought: false } : undefined;
  let watched = 0;
  let moved: string | undefined;
  type Own = { name: string; state: string; sendsTo?: string; found?: number };
  const pair = (name: string, state: string): Own[] => [{ name, state }, { name: `www.${name}`, state: mode === "wwwleft" ? "waiting_dns" : state, sendsTo: name }];
  let own: Own[] = mode && mode !== "wanted" ? pair(OWN, mode === "live" || mode === "wwwleft" ? "live" : mode === "securing" || mode === "slow" ? "securing" : mode === "taken" ? "conflict" : "waiting_dns") : [];
  const list = () => ({ domains: [{ name: FREE, state: "live", free: true, main: main === FREE }, ...own.map((d) => ({ name: d.name, state: d.state, sendsTo: d.sendsTo, main: d.name === main }))], own: FREE, main, max: 3, finds: true, ...(wanted ? { wanted } : {}) });
  const line = (action: string, kind: string, pick: string, name: string, value: string, status: string) => ({ action, kind, pick, name, value, status });
  const checkOf = (name: string) => {
    const d = own.find((x) => x.name === name);
    const state = d?.state ?? "live";
    const partner = own.find((x) => x.sendsTo === name);
    const about = { name, state, records: [], paymentDomain: "registered", ...(partner ? { partner: { name: partner.name, state: partner.state } } : {}) };
    if (state !== "waiting_dns") return mode === "slow" ? { ...about, slow: true } : about;
    const zone = name.replace(/^www\./, "");
    const seller = asked || (mode === "cloud" || mode === "waiting" ? "Cloudflare" : "GoDaddy");
    const [path, name_, values, type] = (FORMS[seller] ?? [undefined]) as [string[]?, string?, Record<string, string>?, string?];
    const text = (status: string) => [line("add", "Text", "TXT", "@", "hosting-site=shops", status), line("add", "Text", "TXT", "_acme-challenge", "k3Jx8vQeTn2LwYb7", status)];
    const move = moved ?? (["ask", "prepare", "making", "switch"].includes(mode) ? mode : mode === "padlock" ? "prepare" : undefined);
    const lines = move === "prepare" ? text(mode === "padlock" ? "in" : "needed")
      : move ? [line("remove", "Address", "A", "@", "192.0.2.10", "in_the_way"), line("add", "Address", "A", "@", "199.36.158.100", "needed"), line("add", "Text", "TXT", "@", "hosting-site=shops", "in")]
      : mode === "cloud" ? [line("add", "Address", "A", "@", "199.36.158.100", "needed"), line("add", "Text", "TXT", "@", "hosting-site=shops", "in")]
      : mode === "old" ? [line("remove", "Address", "A", "@", "192.0.2.10", "in_the_way"), line("add", "Address", "A", "@", "199.36.158.100", "in"), line("add", "Text", "TXT", "@", "hosting-site=shops", "in")]
      : mode === "locked" ? [line("add", "Address", "A", "@", "199.36.158.100", "in"), line("add", "Text", "TXT", "@", "hosting-site=shops", "in")]
      : name.startsWith("www.") ? [line("add", "Alias", "CNAME", "www", "shops.example", "needed")]
      : [line("add", "Address", "A", "@", "199.36.158.100", "in"), line("add", "Text", "TXT", "@", "hosting-site=shops", "needed"), line("add", "Alias", "CNAME", "www", "shops.example", "needed")];
    return {
      ...about, way: mode === "allow" ? "allow" : "guide", seller, ...(mode === "waiting" ? { soldBy: "GoDaddy" } : {}),
      ...(move && move !== "now" ? { move } : {}),
      ...(mode === "allow" ? { allowUrl: "https://example.com/allow" } : {}),
      ...(mode === "cloud" ? { trouble: [{ kind: "proxy", name }] } : mode === "locked" ? { trouble: [{ kind: "locked", name }] } : {}),
      ...(mode === "old" ? { wait: "1 hour" } : {}),
      guide: {
        seller, zone, openUrl: "https://example.com/lines", ...(path ? { path: path.map((p) => p.replace("{zone}", zone)) } : {}),
        lines: lines.map((l) => ({ ...l, ...(mode === "slip" && l.pick === "TXT" ? { slip: "value" } : mode === "slip" && l.name === "www" ? { slip: "name" } : {}), ...(path ? { boxes: { type: `${l.pick}${type ?? ""}`, name: name_ ?? "Name", value: values?.[l.pick] ?? "Value", ...(seller === "Porkbun" && l.name === "@" ? { empty: true } : {}) } } : {}) })),
        steps: [`Open ${seller} and choose ${zone}.`, "Press Add for a new line, choose the type, then paste the name and value.", "If a name is @ and the box won't take it, leave it empty.", "Save, then come back here."],
        message: { subject: `Please connect ${zone} to our shop`, body: "Hello, could you add these lines?" },
      },
    };
  };
  // As services/domains/sellers.js: the words to press, then what the form calls its boxes.
  const FORMS: Record<string, [string[], string?, Record<string, string>?, string?]> = {
    GoDaddy: [["{zone}", "DNS", "Add New Record"]],
    Namecheap: [["Domain List", "Manage", "Advanced DNS", "Add New Record"], "Host", {}, " Record"],
    Cloudflare: [["{zone}", "DNS", "Records", "Add record"], "Name", { A: "IPv4 address", CNAME: "Target", TXT: "Content" }],
    Porkbun: [["{zone}", "DNS"], "Host", { A: "Answer", CNAME: "Answer", TXT: "Answer" }],
    IONOS: [["Domains & SSL", "{zone}", "DNS", "Add record"], "Host name", { A: "Points to", CNAME: "Points to" }],
  };
  const NAMES: [string, string, number, string][] = [["com", "free", 11, "The one people try first"], ["ca", "free", 9, "For shops in Canada"], ["shop", "taken", 30, ""], ["store", "free", 42, "Says what you do"], ["studio", "unknown", 40, ""]];
  (adminApi as any).customDomains = async (step: string, domain?: string, more: { sure?: boolean; instead?: string } = {}) => {
    if (step === "list") return list();
    if (step === "check" && mode === "broken") throw new Error("offline");
    if (step === "check") return checkOf(domain!);
    if (step === "keepOld" || step === "switchNow") { moved = step === "keepOld" ? "prepare" : "now"; return checkOf(domain!); }
    if (step === "connect" || step === "add") {
      const name = String(domain).trim().toLowerCase();
      if (name.endsWith("free.com") && !more.sure) throw Object.assign(new Error("Nobody owns that yet."), { code: "not_registered" });
      wanted = undefined;
      if (more.instead && more.instead !== name) own = own.filter((d) => d.name !== more.instead && d.sendsTo !== more.instead);
      if (!own.some((d) => d.name === name)) own = [...own, ...pair(name, "waiting_dns")];
      return checkOf(name);
    }
    if (step === "find") {
      const word = String(domain).toLowerCase().replace(/[^a-z0-9]+/g, "");
      return { names: word ? NAMES.map(([end, state, yearly, note]) => ({ name: `${word}.${end}`, state, yearly, currency: "USD", note })) : [] };
    }
    if (step === "watchFor") { wanted = { name: domain!, bought: ++watched > 2 }; return { ...wanted, name: domain }; }
    if (step === "stopWatching") { wanted = undefined; return list(); }
    if (step === "makeMain") { main = domain || FREE; return list(); }
    if (step === "remove") { own = own.filter((d) => d.name !== domain && d.sendsTo !== domain); return { removed: domain, ...list() }; }
    throw Object.assign(new Error("Not in the fixture."), { code: "not_available" });
  };
}

// The shop's own product types (product types plan, change 4): one to start with, kept in memory.
{
  let ownTypes: any[] = [{ id: "own-pillar-candles", name: "Pillar candles", base: "candles" }];
  let detailNames: Record<string, string> = {};
  (adminApi as any).getDetailNames = async () => ({ ...detailNames });
  (adminApi as any).saveDetailNames = async (names: Record<string, string>) => { detailNames = { ...names }; };
  (adminApi as any).relabelProductDetails = async () => 0;
  (adminApi as any).getOwnTypes = async () => ownTypes.map((t) => ({ ...t }));
  (adminApi as any).saveOwnTypes = async (own: any[]) => { ownTypes = own.map((t) => ({ ...t })); };
  // A new product saves into memory too (Saved · Add another), unless a mode below keeps its own shelf.
  let made = 0;
  const kept = new Map<string, any>();
  (adminApi as any).createBook = async (book: any) => { const saved = { ...book, id: `new-${++made}` }; kept.set(saved.id, saved); return saved; };
  (adminApi as any).updateBook = async (id: string, patch: any) => { if (kept.has(id)) kept.set(id, { ...kept.get(id), ...patch }); return {}; };
  // Make a copy (adding products round 3): the same rule as the real one, kept in memory.
  (adminApi as any).duplicateBook = async (id: string) => {
    const from = kept.get(id) || A11Y_BOOKS.find((b: any) => b.id === id);
    if (!from) throw new Error("Original book not found");
    const saved = { ...duplicateBookData(from), id: `copy-${++made}` };
    kept.set(saved.id, saved);
    return saved;
  };
  (adminApi as any).getBook = async (id: string) => kept.get(id) || A11Y_BOOKS.find((b: any) => b.id === id) || null;
  // `?books=goods`: the books plus a general shop's tees and candles (no weights), to see Needs attention on the list.
  // Products made here (Add several, Make a copy) join the list after the sample ones.
  const listed = (adminApi as any).getAllBooks;
  const goods = new URLSearchParams(location.search).get("books") === "goods";
  // `&tags=1` (products round two, step 11): sample private tags, to see the Tag filter and the tag pickers.
  const TAGS: Record<string, string[]> = new URLSearchParams(location.search).get("tags") === "1"
    ? { b1: ["Summer", "staff pick"], b2: ["summer"], b3: ["gift"], b4: ["Gift", "summer"] } : {};
  const TAGS_ON = (b: any) => (TAGS[b.id] ? { ...b, tags: TAGS[b.id] } : b);
  // `&low=1` (products round two, step 16): stock tracked, with one size of Night Songs running low and a low point of 2.
  const LOW = new URLSearchParams(location.search).get("low") === "1";
  const lowStock = (b: any) => (!LOW ? b : b.id === "b2"
    ? { ...b, trackInventory: true, lowStockAt: 2, variants: (b.variants || []).map((v: any) => ({ ...v, stockLevel: v.id === "v2" ? 1 : 9 })) }
    : { ...b, trackInventory: true });
  const tagged = (b: any) => lowStock(TAGS_ON(b));
  (adminApi as any).getAllBooks = async () => [...(goods ? [...A11Y_BOOKS, ...A11Y_GOODS] : await listed()), ...kept.values()].map(tagged);
}

// Products › Collections (products round two, step 9): two sample collections in memory (`?collections=empty`: none yet).
{
  const empty = new URLSearchParams(location.search).get("collections") === "empty";
  let cols: any[] = empty ? [] : [
    { id: "col-staff", name: "Staff picks", description: "The ones we keep pressing into people's hands.", productIds: ["b2", "b1", "b3"], seoTitle: "Staff picks: books we love" },
    { id: "col-gifts", name: "Gifts under $40", productIds: ["b1"] },
    { id: "col-sale", name: "On sale now", productIds: [], rules: { match: "any", conditions: [{ field: "onSale" }, { field: "priceUnder", value: "20" }], sort: "price_asc" } },
  ];
  (adminApi as any).getCollections = async () => shopCollections(cols);
  // Products › Filters: saved in memory. `?filters=off`: the website has them switched off.
  (adminApi as any).saveShopFilters = async (filters: any) => shopFilterSettings(filters);
  (adminApi as any).turnOnShopFilters = async () => {};
  (adminApi as any).changeCollections = async (change: (list: any[]) => any[]) => { cols = shopCollections(change(shopCollections(cols))); tellCollections(cols); return cols; };
}

// Settings › Team: the fixture signs in as the owner, with three people on the Team.
(adminApi as any).myRole = async () => "owner";
// The account holder, as refreshMyRole would tell a co-owner after sign-in (kept for this page only).
rememberShopOwner("owner@example.com", "");
// One has signed in, one is still invited and one is a fair helper for today. Changes are kept in memory.
let fixtureTeam: Awaited<ReturnType<typeof teamApi.list>> = [
  { email: "ada.example@example.com", role: "staff", name: "Ada Example", joinedAt: new Date(Date.now() - 6 * 864e5).toISOString(), lastSignInAt: new Date(Date.now() - 2 * 864e5).toISOString() },
  { email: "ben.example@example.com", role: "bookkeeper" },
  { email: "cleo@example.com", role: "fairHelper", until: new Date(Date.now() + 36e5).toISOString() },
];
teamApi.list = async () => fixtureTeam.map(m => ({ ...m }));
teamApi.add = async (email, role, { until: _until, ...more } = {}) => { fixtureTeam = [...fixtureTeam, { email: email.trim().toLowerCase(), role, ...more }]; };
teamApi.setRole = async (email, role) => { fixtureTeam = fixtureTeam.map(m => (m.email === email ? { ...m, role } : m)); };
teamApi.resendInvite = async () => {};
teamApi.remove = async (email) => { fixtureTeam = fixtureTeam.filter(m => m.email !== email); };

// ── Stockroom › Shipping › Buy label (block of the labels-from-shipping page): two waiting rows are website orders here,
// WEB-1041 ready for a label and WEB-1042 not packed yet. Rates and the purchase are fakes recorded in
// `window.__adminFixture.labelCalls`; nothing reaches a carrier.
{
  const api = adminApi as any;
  const labelCalls: any[] = ((window as any).__adminFixture.labelCalls = []);
  const shipOrder = (id: string, name: string, packed: boolean) => {
    const o: any = {
      id, orderId: id, status: "paid", paymentStatus: "paid", fulfillmentStatus: "unfulfilled", shippingMethod: "Canada Post Expedited Parcel", shipping: 14,
      createdAt: new Date(Date.now() - 9 * 86_400_000).toISOString(), currency: "CAD", total: 34, subtotal: 20,
      customer: { name, email: "buyer@example.com", address: { street: "1 Example St", city: "Toronto", state: "ON", zip: "M5V 1A1", country: "CA" } },
      items: [{ id: "salt-hours", title: "Salt Hours", quantity: 1, price: 20, weightGrams: 400 }],
    };
    o.operations = { addressReviewed: addressKey(o), packed: packed ? JSON.stringify(o.items.map((i: any) => [i.id, "", i.quantity])) : "" };
    return o;
  };
  const shipOrders: Record<string, any> = { "WEB-1041": shipOrder("WEB-1041", "Customer WEB-1041", true), "WEB-1042": shipOrder("WEB-1042", "Customer WEB-1042", false) };
  const before = api.getOrderById;
  api.getOrderById = async (id: string) => shipOrders[id] ?? before(id);
  api.getCanadaPostLabelRates = async (orderId: string, parcel: any) => {
    labelCalls.push(["rates", orderId, parcel]);
    return { shipmentId: "shp_fixture", rates: [
      { id: "rate_exp", name: "Expedited Parcel", carrier: "Canada Post", amount: "12.40", currency: "CAD", estimatedDays: 2 },
      { id: "rate_reg", name: "Regular Parcel", carrier: "Canada Post", amount: "10.15", currency: "CAD", estimatedDays: 5 },
    ] };
  };
  api.buyCanadaPostLabel = async (orderId: string, shipmentId: string, rateId: string) => {
    labelCalls.push(["buy", orderId, shipmentId, rateId]);
    shipOrders[orderId] = { ...shipOrders[orderId], labelUrl: "https://labels.example/fixture.pdf", trackingNumber: "7023110000999" };
    return {};
  };
}

// ?move=1 (scripts/move-check.mjs): a press that brought its shop with it and finished Get started, so the Overview shows
// Your move so far. Its firstWeek/start lives here in memory, with the calls each bring-over window makes recorded in
// `window.__adminFixture.calls`; the shop's server (oldShopApi's actions) is answered by the check's own page.route.
if (new URLSearchParams(location.search).get("move")) {
  const at = "2026-11-01T10:00:00.000Z";
  const week: any = { plan: "both", sellingToday: "online", publishes: "books", details: { at }, bring: { at, from: "online" },
    welcome: { at, themeId: "riso" }, google: { at, skipped: true }, payments: { at, skipped: true }, shipping: { at, skipped: true }, finalCheck: { at } };
  const calls: any[] = [];
  (window as any).__adminFixture.calls = calls;
  (window as any).__adminFixture.firstWeek = week;
  const record = (name: string, answer: (...a: any[]) => any) => async (...a: any[]) => { calls.push([name, ...a]); return answer(...a); };
  const api = adminApi as any;
  api.getFirstWeek = async () => JSON.parse(JSON.stringify(week));
  api.updateFirstWeek = record("updateFirstWeek", (change: any) => {
    const { done, ...rest } = change;
    Object.assign(week, rest);
    if (done) week.done = { ...week.done, ...done };
  });
  api.untickFirstWeek = record("untickFirstWeek", (id: string) => { if (week.done) delete week.done[id]; });
  api.saveCustomerNote = record("saveCustomerNote", () => undefined);
  api.getMarketingConsent = async () => ({ subscribed: new Set<string>(), optedOutHashes: new Set<string>() });
  api.addImportedSubscriber = record("addImportedSubscriber", () => true);
  api.giftCardAdmin = record("giftCardAdmin", (_op: string, body: any) => ({ added: body?.cards?.length || 0, emailed: 0, emailFailed: 0, skipped: [] }));
  api.getPages = async () => [];
  // Books import (Books › Import spreadsheet) saves into memory, so the check can import a file and take it back.
  const shelf: any[] = A11Y_BOOKS.map((b: any) => ({ ...b }));
  api.getBooks = async () => shelf.map((b) => ({ ...b }));
  api.getAllBooks = api.getBooks;
  api.clearExampleProducts = async () => 0;
  api.recordAuditLog = record("recordAuditLog", () => undefined);
  api.createBook = record("createBook", (book: any) => { const made = { ...book, id: `made-${shelf.length + 1}` }; shelf.push(made); return { ...made }; });
  api.updateBook = record("updateBook", (id: string, patch: any) => { Object.assign(shelf.find((b) => b.id === id) || {}, patch); });
  api.deleteBook = record("deleteBook", (id: string) => { const i = shelf.findIndex((b) => b.id === id); if (i >= 0) shelf.splice(i, 1); });
  // What came over, counted from the calls above (past orders live on the check's pretend server, so none here).
  api.movedCounts = async () => ({
    customers: new Set(calls.filter((c) => c[0] === "saveCustomerNote").map((c) => c[1])).size,
    giftCards: calls.filter((c) => c[0] === "giftCardAdmin").reduce((n, c) => n + (c[2]?.cards?.length || 0), 0),
    orders: null,
  });
  // One order brought over from the old shop, sold in US dollars (plans 23.33, 23.34): its page says which file it came
  // from and shows its rate.
  ORDERS.push({
    ...order(4, "delivered", "Dee Example"), id: "past-1004", orderId: "PAST-1004", source: "import", oldOrderNumber: "#1004",
    paymentMethod: "Old shop", fulfillmentStatus: "delivered", importBatch: "run-fixture-1", importedFile: "old-shop-orders.csv",
    paidIn: { currency: "USD", total: 14.6, rate: 1.3712 }, total: 20.02, subtotal: 20.02, shippingAddress: undefined,
  } as any);
  api.getOrderById = async (id: string) => ORDERS.find((o) => o.id === id || o.orderId === id) ?? null;
  // oldShopApi asks the server with the signed-in person's token; the fixture's pretend owner has one (development only).
  (globalThis as any).__fixtureIdToken = "fixture-token";
}

// Tax centre › Returns (`?tax=ca`, `quick`, `us` or `none`): the Sales tax answers and a few months of taxed orders,
// so each return has figures (Sales tax plan, 5 December 2026). `notyet`: answered "not yet" (only the $30,000 watch).
{
  const tax = new URLSearchParams(location.search).get("tax");
  if (tax) {
    const us = tax === "us";
    const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
    const line = (name: string, cents: number) => [{ name, cents }];
    const sale = (n: number, days: number, sub: number, taxLines: { name: string; cents: number }[], state = "ON", country = "Canada") => ({
      ...order(n, "shipped", "Dee Example"), id: `t${n}`, orderId: `TAX-${n}`, createdAt: ago(days), paidAt: ago(days), subtotal: sub, total: sub,
      tax: taxLines.reduce((t, l) => t + l.cents, 0) / 100, taxLines, customer: { name: "Dee Example", email: `t${n}@example.com`, address: { state, country } },
    });
    const extra = us ? [
      sale(11, 70, 120, line("Sales tax Texas", 750), "TX", "United States"), sale(12, 100, 80, line("Sales tax California", 580), "CA", "United States"),
      sale(13, 40, 60, line("Sales tax Texas", 375), "TX", "United States"), sale(14, 90, 82_000, [], "WA", "United States"),
    ] : [
      sale(11, 70, 120, line("HST ON", 1560)), sale(12, 100, 80, line("GST", 400), "AB"), sale(13, 40, 60, line("HST ON", 780)),
      sale(14, 160, 200, line("HST NS", 2800), "NS"), sale(15, 20, 45, line("GST + QST", 674), "QC"),
    ];
    ORDERS.push(...(extra as any[]));
    const setup = tax === "none" ? null : tax === "notyet" ? { country: "CA", registered: false } : us
      ? { country: "US", registered: true, homeState: "TX", permits: [{ code: "TX", frequency: "monthly" }, { code: "CA", frequency: "quarterly" }, { code: "WA", frequency: "quarterly" }], ratesChecked: "2026-12-05", doneAt: ago(120) }
      : { country: "CA", registered: true, method: tax === "quick" ? "quick" : "regular", frequency: "quarterly", businessNumber: "123456789 RT0001", ratesChecked: "2026-12-05", doneAt: ago(new URLSearchParams(location.search).get("filed") ? 400 : 170) };
    const publicSettings = { location: us ? { country: "United States", state: "TX" } : { country: "Canada", state: "ON" }, taxes: { collect: !!setup, ...(setup ? { setup } : {}), rates: ratesFromSetup(setup as any) } };
    (adminApi as any).getPublicSettings = async () => structuredClone(publicSettings);
    if (new URLSearchParams(location.search).get("page") === "settings/taxes") (adminApi as any).getSettings = async () => structuredClone(publicSettings);
  }
}
// ?guide=1: an older shop's Home, set up before the cards (setupShop.ts has the new ones: `?setup=new|some|ready`). `&sold=hair` (any sign-up answer) for another kind of
// shop, `&products=1` for a services shop that sells products too (`&lead=products` leads with them), `&open=1` for the
// same shop once open (Grow your shop), `&hidden=1` with the guide put away, `&orders=none` before any order,
// `&theme=starter-gallery` for the website chosen.
if (new URLSearchParams(location.search).get("guide")) {
  const q = new URLSearchParams(location.search);
  const at = "2026-11-01T10:00:00.000Z";
  if (q.get("orders") === "none") ORDERS.splice(0);
  const week: any = { plan: "both", sellingToday: q.get("answer") || "starting", publishes: q.get("sold") || "books", country: "CA", details: { at }, bring: { at, skipped: true },
    welcome: { at, theme: q.get("theme") || "riso" }, google: { at, skipped: true }, payments: { at, skipped: true }, shipping: { at, skipped: true }, finalCheck: { at },
    ...(q.get("products") ? { sellsProducts: true, leadSide: q.get("lead") === "products" ? "products" : "services" } : {}),
    ...(q.get("hidden") ? { hiddenAt: at, done: { growHidden: at } } : {}) };
  const api = adminApi as any;
  api.getFirstWeek = async () => JSON.parse(JSON.stringify(week));
  api.updateFirstWeek = async (change: any) => { const { done, ...rest } = change; Object.assign(week, rest); if (done) week.done = { ...week.done, ...done }; };
  api.showSetupGuideAgain = async () => { delete week.hiddenAt; if (week.done) delete week.done.growHidden; };
  (window as any).__adminFixture.firstWeek = week;
  api.getSettings = async () => ({ info: { name: "Moth Press" }, design: { showUnderConstruction: !q.get("open"), logoUrl: "https://photos.example/logo.png" } });
}

// ?shipping=1 (Settings › Shipping screenshots): two profiles with zones and rates, saved only in this page.
if (new URLSearchParams(location.search).get("shipping")) {
  const api = adminApi as any;
  let profiles: any[] = [
    { id: "general-profile", name: "General", freeShippingOver: 75, handlingFee: 1, defaultItemWeightG: 350, zones: [
      { id: "z-ca", name: "Canada", countries: ["CA"], rates: [
        { id: "r-std", name: "Standard", type: "flat", base: 8, additional: 3, deliveryDays: "3-7" },
        { id: "r-exp", name: "Express", type: "flat", base: 18, additional: 4, deliveryDays: "1-3", minPrice: 20 },
        { id: "r-pick", name: "Pick up in Toronto", type: "pickup", base: 0, additional: 0 }] },
      { id: "z-us", name: "United States", countries: ["US"], rates: [{ id: "r-us", name: "Tracked", type: "flat", base: 14, additional: 4, deliveryDays: "5-10" }] },
      { id: "z-row", name: "Rest of world", countries: [], restOfWorld: true, rates: [] }] },
    { id: "heavy", name: "Heavy books", zones: [] },
  ];
  api.getShippingProfiles = async () => JSON.parse(JSON.stringify(profiles));
  api.updateShippingProfile = async (id: string, p: any) => { profiles = profiles.map((x) => (x.id === id ? p : x)); };
}
// ?delivery=new|one|several|stop|many|none (Settings › Shipping's redesigned pages, with `&on=newshipping`).
if (new URLSearchParams(location.search).get("delivery")) {
  const q = new URLSearchParams(location.search);
  (await import("./shippingShop")).installShippingShop(adminApi, q.get("delivery")!, !!q.get("savefail"));
}

// ?gstate=coming|ready|connected|trouble (Settings › Google screenshots): a pretend Google link, nothing reaches Google.
// coming: not switched on yet · ready: switched on, not connected · connected: all working · trouble: needs a look.
const gstate = new URLSearchParams(location.search).get("gstate");
if (gstate) {
  const offered = ["businessProfile", "drive", "youtube", "calendar", "ads"];
  const done = (step: string, detail: string) => ({ step, state: "done", detail, at: "2026-11-03T15:00:00Z" });
  const steps = [
    done("firebase", "Your shop is ready for Google."),
    done("analytics", "Visits are counted for visitors who agree."),
    done("searchConsole", "Google knows about your shop and 24 books."),
    done("merchantCenter", "24 books sent to Google Shopping today."),
    done("email", "Emails go out from hello@yourpress.example."),
    gstate === "trouble" ? { step: "domain", state: "waiting", detail: "Waiting for yourpress.example to open your shop." } : done("domain", "yourpress.example is counted with your shop."),
    done("businessProfile", "Your hours and link are on Google Maps."),
    gstate === "trouble" ? { step: "drive", state: "failed", detail: "Google didn't allow the Drive folder. Try again, or switch it off." } : done("drive", "Last copy saved last night."),
  ];
  const answer: any = gstate === "coming" ? { enabled: false } : {
    enabled: true, extrasOffered: offered,
    ...(gstate === "ready" ? { connected: false } : { connected: true, accountEmail: "owner@example.com", connectedAt: "2026-11-03T15:00:00Z", extrasChosen: ["businessProfile", "drive"], steps }),
  };
  const calls: any[] = ((window as any).__adminFixture.googleCalls = []);
  const status = readGoogleStatus(answer);
  googleConnectApi.status = async () => status;
  googleConnectApi.connectLink = async (extras: any) => { calls.push(["connectLink", extras]); return "#settings/google"; };
  googleConnectApi.tryAgain = async (part: string) => { calls.push(["tryAgain", part]); return status; };
  googleConnectApi.disconnect = async () => { calls.push(["disconnect"]); return status; };
  googleConnectApi.turnOff = async (extras: any) => { calls.push(["turnOff", extras]); return status; };
  googleConnectApi.shoppingProblems = async () => ({ available: true, problems: gstate === "trouble" ? [{ offerId: "b3", title: "Night Songs", issues: [{ severity: "DISAPPROVED", description: "The photo has a border.", resolution: "Upload a photo without one." }] }] : [] });
  googleConnectApi.sendStockSheet = async () => ({ available: true, url: "https://docs.google.com/spreadsheets/d/example/edit", rows: 24 });
  // In stock near you (?page=settings/google/near&gstate=connected): `&shelf=asked` waits for the listing, `=checking` for
  // Google's check, `=done` all finished, `=down` Google not answering; without it, not switched on yet.
  const shelfAt = new URLSearchParams(location.search).get("shelf");
  googleConnectApi.shelf = async (on, codeDone) => {
    calls.push(["shelf", on, codeDone]);
    if (shelfAt === "down") throw new Error("down");
    const linked = shelfAt === "checking" || shelfAt === "done";
    return { available: true, file: on, maps: linked ? "linked" : "asked", check: shelfAt === "done" ? "done" : linked ? "checking" : "waiting", problem: "" };
  };
  if (new URLSearchParams(location.search).get("page") === "settings/google/near") {
    const api = adminApi as any;
    const read = api.getSettings;
    let shelf: any = shelfAt ? { on: true, code: "MOTH-PRESS-1", codeDone: shelfAt === "checking" || shelfAt === "done", locationId: "front" } : undefined;
    const spots = new URLSearchParams(location.search).get("counter") === "none" ? [] : [{ id: "front", enabled: true, name: "Moth Press counter", price: 0, address: { street: "12 Example Street", city: "Toronto", state: "ON", zip: "M5V 1A1", country: "CA" }, hours: "Tue to Sat, 11 to 6" }];
    api.getSettings = async () => ({ ...(await read()), localFulfillment: { enabled: true, pickupLocations: spots, deliveryZones: [] }, shelf });
    const listed = api.getAllBooks;
    if (new URLSearchParams(location.search).get("stock") !== "none") api.getAllBooks = async (o: any) => (await listed(o)).map((b: any, i: number) => ({ ...b, trackInventory: true, stockLevel: i === 3 ? 0 : 12 - i, photos: [{ url: `https://photos.example/cover-${i + 1}.jpg` }] }));
    api.setShelf = async (s: any) => { calls.push(["setShelf", s]); return (shelf = { ...s }); };
  }
  // A pasted Google Sheet link (plan 23.42): two tabs of books; under ?gstate=trouble reading isn't allowed yet.
  googleConnectApi.readSheet = async (args: any) => {
    calls.push(["readSheet", args]);
    if (gstate === "trouble") return { available: false };
    return {
      available: true, title: "Spring list", sheet: args.sheet ?? "Books", sheets: ["Books", "Zines"],
      rows: args.sheet === "Zines"
        ? [["Title", "Price", "Stock"], ["Moth Zine", "6.00", "40"]]
        : [["Title", "Writer", "Cost to buyer", "Stock"], ["Spring Light", "R. Field", "22.00", "12"], ["Low Tide", "M. Shore", "18.50", "5"]],
    };
  };
}

// Settings › Shipping › Pickup and delivery (`?page=settings/shipping/local&pickup=vancouver`, `portland`, or `new` for a
// shop that hasn't said where it is): the page reads the shop's own address (LocalFulfillmentSettings.tsx).
{
  const where = new URLSearchParams(window.location.search).get("pickup");
  const PLACES: Record<string, any> = {
    new: {},
    vancouver: { street: "210 Example Street", city: "Vancouver", state: "BC", zip: "V6B 1A1", country: "Canada" },
    portland: { street: "210 Example Street", city: "Portland", state: "OR", zip: "97205", country: "United States" },
  };
  if (where && PLACES[where]) {
    const api = adminApi as any, read = api.getSettings, home = PLACES[where];
    let local: any = { enabled: !!home.city, deliveryZones: [], pickupLocations: home.city ? [{ id: "studio", enabled: true, name: "Studio pickup", price: 0, postalPrefixes: [where === "portland" ? "972" : "V6"], address: { ...home }, hours: "Thursday to Saturday, 11 to 5", instructions: "Ring the bell and bring your order number.", estimate: "Ready in 1 to 2 business days" }] : [] };
    api.getSettings = async () => ({ ...(await read()), location: home, localFulfillment: local });
    api.updateLocalFulfillment = async (next: any) => { local = next; };
  }
}

// ── Stockroom › Sheets (?page=stockroom/sheets&gstate=connected): a sheet sent eight hours ago, so opening the page sends it
// again (in memory); the switch is kept in memory too. Without gstate the page shows its "Connect Google" state. ──
if (/page=stockroom(\/|%2F)sheets/.test(window.location.search)) {
  let copy = true;
  sheetsStore.load = async () => copy;
  sheetsStore.save = async (on) => { copy = on; };
  const sentAt = new Date(Date.now() - 8 * 36e5).toISOString();
  const status = googleConnectApi.status;
  googleConnectApi.status = async () => {
    const s = await status();
    return s === "not_available" || !s.connected ? s : { ...s, sheet: { url: "https://docs.google.com/spreadsheets/d/example/edit", writtenAt: sentAt, rows: 2, sales: 14, expenses: 3 } };
  };
  googleConnectApi.sendStockSheet = async (tabs = {}) => ({ available: true, url: "https://docs.google.com/spreadsheets/d/example/edit", writtenAt: new Date().toISOString(), rows: 2, sales: tabs.sales?.length ?? 0, expenses: tabs.expenses?.length ?? 0 });
}


// ── Settings › Backups (?page=stockroom/backups): last night's backup worked, five daily copies (Download gives an
// empty page), and Back up now finishes in a second. ──
if (/page=stockroom(\/|%2F)backups/.test(window.location.search)) {
  const night = (d: number) => { const t = new Date(); t.setDate(t.getDate() - d); t.setHours(3, 17, 0, 0); return t; };
  let last = night(0).toISOString();
  nightlyBackupApi.status = async () => ({ ok: true, lastAttemptAt: last, lastSuccessAt: last, export: { ok: true }, copy: { ok: true, documents: 1840 } });
  nightlyBackupApi.list = async () => ({ backups: [0, 1, 2, 3, 4].map((d) => ({ day: night(d).toISOString().slice(0, 10), createdAt: night(d).toISOString(), documents: 1840 - d * 12, complete: true, downloadable: true, hasExport: true })) });
  nightlyBackupApi.backupNow = async () => { await new Promise((r) => setTimeout(r, 1000)); last = new Date().toISOString(); return { ok: true }; };
  nightlyBackupApi.downloadLink = async () => ({ url: "about:blank" });
  nightlyBackupApi.restore = async ({ part, mode, apply }) => {
    await new Promise((r) => setTimeout(r, 400));
    const counts = part === "orders" ? { inBackup: 214, back: 1, replace: 0, same: 213 } : mode === "replace" ? { inBackup: 48, back: 2, replace: 3, same: 43 } : { inBackup: 48, back: 2, replace: 0, same: 46 };
    return apply ? { restored: counts } : { preview: counts };
  };
  // The stockroom's own copies, in memory: three daily ones from two sample items.
  const whole = { catalog: { salt: { title: "Salt Almanac" }, moth: { title: "Moth Songs" } } as Record<string, unknown>, states: { salt: { stock: 4 }, moth: { stock: 2 } } as Record<string, any>, settings: {} };
  const copies: Record<string, string> = {};
  let list: any[] = [0, 1, 2].map((d) => { const t = night(d).getTime() + 6 * 36e5; copies[`sb-${t}`] = JSON.stringify(snapshotOf(whole, t)); return { id: `sb-${t}`, type: "auto", createdAt: t, bookCount: 2 }; });
  copiesIO.list = async () => readManifest(list);
  copiesIO.whole = async () => whole;
  copiesIO.writeCopy = async (id, text) => { copies[id] = text; };
  copiesIO.readCopy = async (id) => (copies[id] ? JSON.parse(copies[id]) : null);
  copiesIO.deleteCopy = async (id) => { delete copies[id]; };
  copiesIO.saveList = async (change) => { list = change(readManifest(list)); };
  copiesIO.saveSetting = async (key, change) => { if (key === "catalog") whole.catalog = change(whole.catalog) as Record<string, unknown>; return { status: "saved", value: null, merged: false, conflicts: [] }; };
  copiesIO.saveBook = async (id, state) => { whole.states[id] = state; return { status: "saved", state: state as any, merged: false, conflicts: [], written: ["stock"] }; };
}

// Settings › Apps: a pretend app store, two installed apps and their activity (?apps=none for the empty page).
{
  const perms = (list: Array<[string, string, boolean?]>) => list.map(([scope, words, personal]) => ({ scope, words, personal: !!personal }));
  const store = [
    { appId: "app_0000000000a1", name: "Parcel Pal", tagline: "Cheaper Canada Post labels, printed from your orders.", description: "Buy labels at business rates, print them in one go, and tracking goes on each order by itself.", category: "orders-shipping", categoryName: "Orders and shipping", supportEmail: "help@parcelpal.example", website: "https://parcelpal.example", installAddress: "https://parcelpal.example/start",
      permissions: perms([["read_shop", "See your shop's name, address and currency"], ["write_orders", "Add tracking and mark orders as sent", true]]) },
    { appId: "app_0000000000c3", name: "Zap Shelf", tagline: "Connect your shop to 6,000 other apps.", description: "", category: "other", categoryName: "Something else", supportEmail: "help@zapshelf.example", website: "https://zapshelf.example", installAddress: "",
      permissions: perms([["read_orders", "See your orders, what was in them and where they ship to", true], ["write_inventory", "Change how many of each product you have"]]) },
    { appId: "app_0000000000d4", name: "Ledger Line", tagline: "Your sales in your accounting app each night.", description: "", category: "accounting", categoryName: "Accounting and taxes", supportEmail: "help@ledgerline.example", website: "https://ledgerline.example", installAddress: "https://ledgerline.example/go",
      permissions: perms([["read_orders", "See your orders, what was in them and where they ship to", true]]) },
  ];
  const none = new URLSearchParams(location.search).get("apps") === "none";
  store.push({ appId: "app_0000000000e5", own: "chitchats", name: "Chit Chats", tagline: "Cheaper Canadian postage.", description: "", category: "orders-shipping", categoryName: "Orders and shipping", supportEmail: "apps@yourpress.example", website: "https://chitchats.com/", installAddress: "https://yourpress.example/account/chitchats.html", permissions: perms([["write_orders", "Add tracking and mark orders as sent", true]]) } as any);
  // How the platform's connections are doing: ?appfix=1 has one that needs the owner.
  const fix = new URLSearchParams(location.search).get("appfix") === "1";
  const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString();
  // What each app got lately, as the platform keeps it: order numbers only.
  const line = (number: string, state: string, ago: number, more: any = {}) => ({ key: `k${number}${more.topic || ""}`, orderId: number, number, topic: "orders/paid", state, at: minutesAgo(ago), ...more });
  const went = (from: number) => ["1041", "1038", "1037", "1035"].map((number, i) => line(number, "sent", from + i * 420));
  const running = new URLSearchParams(location.search).get("pasted") === "on";
  const pasted: Record<string, any> = Object.fromEntries(["klaviyo", "mailerlite", "mailchimp", "discord", "slack", "stallion", "make", "zapier", "anyapp"].map((id) => [id, { state: "off" }]));
  if (!none) pasted.mailchimp = { state: "working", counts: "readers", count: 214, lastAt: minutesAgo(12), account: "Moth Press", choice: { id: "l1", name: "Shop readers" }, choices: [{ id: "l1", name: "Shop readers" }], recent: [{ key: "r1", state: "sent", at: minutesAgo(12), readers: 4 }, { key: "r2", state: "sent", at: minutesAgo(1500), readers: 11 }] };
  if (new URLSearchParams(location.search).get("pasted") === "off") pasted.mailchimp = { state: "off" };
  if (running) Object.assign(pasted, {
    slack: { state: "working", counts: "orders", count: 41, lastAt: minutesAgo(35), account: "Moth Press, #orders", recent: went(35) },
    klaviyo: { state: "working", counts: "readers", count: 214, lastAt: minutesAgo(12), account: "Moth Press", choice: { id: "a", name: "Newsletter" }, choices: [{ id: "a", name: "Newsletter" }, { id: "b", name: "Shop readers" }] },
    discord: { state: "working", counts: "orders", count: 41, lastAt: minutesAgo(35), recent: went(35) },
    stallion: { state: "fix", counts: "orders", count: 9, lastAt: minutesAgo(2900), problem: "Stallion didn't accept the token. Make a new one in Stallion and connect again.", waiting: 1, failed: 1,
      recent: [line("1042", "waiting", 40), line("1039", "failed", 1500, { words: "Stallion didn't accept the token." }), line("1036", "tracked", 2900), line("1031", "sent", 4300)] },
    anyapp: { state: "working", counts: "orders", count: 18, lastAt: minutesAgo(50), note: "Order 1042 didn't go. The other app answered with an error (422).", failed: 2,
      recent: [line("1042", "failed", 50, { words: "The other app answered with an error (422)." }), line("1040", "failed", 300, { words: "The other app answered with an error (422)." }), line("1039", "sent", 320, { topic: "orders/shipped" }), ...went(400)] },
  });
  appsApi.connections = async () => (none ? pasted : {
    chitchats: fix ? { state: "fix", counts: "orders", problem: "Chit Chats didn't accept your access token. Connect it again." } : { state: "working", counts: "orders", count: 3, lastAt: minutesAgo(190) },
    ...pasted,
  }) as any;
  // The apps connected by pasting one thing: ?pasted=on has them running, else none is connected yet.
  appsApi.connect = async (app) => {
    if (["klaviyo", "mailerlite", "mailchimp"].includes(app)) pasted[app] = { state: "choose", counts: "readers", account: "Moth Press", choices: [{ id: "a", name: "Newsletter" }, { id: "b", name: "Shop readers" }] };
    else pasted[app] = { state: "working", counts: "orders", count: 0, lastAt: null };
    return pasted[app];
  };
  // ?signin=on: Klaviyo, Mailchimp, Discord and Slack offer their own sign-in; it comes straight back here with a pretend ticket.
  if (new URLSearchParams(location.search).get("signin") === "on") for (const id of ["klaviyo", "mailchimp", "discord", "slack"]) pasted[id] = { ...pasted[id], signIn: true };
  appsApi.signIn = async (app) => `${location.origin}/admin-fixture.html?page=settings/apps/${app}&signin=on&appSignIn=ok&appTicket=${"a".repeat(48)}`;
  appsApi.finish = async (app) => appsApi.connect(app, {});
  appsApi.choose = async (app, id) => { const c = pasted[app]; return (pasted[app] = { ...c, state: "working", count: 0, choice: c.choices.find((x: any) => x.id === id) }); };
  appsApi.test = async () => {};
  // Send again gets everything through; ?again=refused has the other app say no once more.
  appsApi.again = async (app, key) => {
    const c = pasted[app], left = (c.recent || []).filter((l: any) => l.state === "failed" && (!key || l.key === key));
    if (new URLSearchParams(location.search).get("again") === "refused") return { sent: 0, gone: 0, waiting: 0, failed: left.length };
    const recent = c.recent.map((l: any) => (left.includes(l) ? { ...l, state: "sent", at: new Date().toISOString(), words: undefined } : l));
    pasted[app] = { ...c, recent, failed: recent.filter((l: any) => l.state === "failed").length || undefined, note: undefined, count: (c.count || 0) + left.length };
    return { sent: left.length, gone: 0, waiting: 0, failed: 0 };
  };
  appsApi.disconnect = async (app) => { pasted[app] = { state: "off" }; };
  // The IDs kept in the shop's own settings: none on, or chat with ?pasted=on. ?banner=off has the cookie banner off too.
  const publicIds = { tawk: running ? "64f0a1b2c3d4e5f6a7b8c9d0/1h9abcdef" : "", clarity: "", ads: {} as Record<string, string> };
  tawkApi.load = async () => publicIds.tawk;
  tawkApi.save = async (chat) => { publicIds.tawk = chat; };
  clarityApi.load = async () => publicIds.clarity;
  clarityApi.save = async (id) => { publicIds.clarity = id; };
  adPixelsApi.load = async () => ({ ...publicIds.ads }) as any;
  adPixelsApi.save = async (company, value) => { publicIds.ads[company] = value; };
  if (new URLSearchParams(location.search).get("banner") === "off") {
    let banner = false;
    (adminApi as any).getLiveDesign = async () => ({ showCookieBanner: banner });
    (adminApi as any).turnOnCookieBanner = async () => { banner = true; };
  }
  appsApi.phrase = async () => "made-up-phrase-3f9a1c7e";
  let installed = none ? [] : [{ ...store[0], installedAt: "2026-11-02T10:00:00Z", installedBy: "owner@example.com" }, { ...store.at(-1)!, installedAt: "2026-11-03T10:00:00Z", installedBy: "owner@example.com" }];
  const categories = [["orders-shipping", "Orders and shipping"], ["marketing", "Marketing and email"], ["accounting", "Accounting and taxes"], ["other", "Something else"]].map(([id, name]) => ({ id, name }));
  // Two pages Colophon wrote since: one of its own, one added under an answer that was already there (writtenHelp.ts).
  appsApi.helpPages = async () => [
    { id: "page-gift", about: null, question: "Can I offer gift wrapping?", answer: ["Yes. Add it as a product with its price, and shoppers put it in the bag with the rest."], steps: ["Open Products and press Add.", "Name it Gift wrapping. Give it a price and a photo.", "Press Publish."], also: "gift wrap wrapping paper", open: { page: "catalog", words: "Products" } },
    { id: "page-domain", about: "own-address", question: "Can my shop use my own web address?", answer: ["A new address can take up to a day before it works everywhere. Your free address keeps working while you wait."] },
  ];
  appsApi.helpLooked = async (text) => { ((window as any).__helpSaid ??= []).push(["looked", text]); };
  appsApi.helpVoted = async (id, helped) => { ((window as any).__helpSaid ??= []).push(["voted", id, helped]); };
  appsApi.installed = async () => installed as any;
  appsApi.store = async () => ({ apps: store, categories });
  appsApi.remove = async (appId: string) => { installed = installed.filter((a) => a.appId !== appId); };
  // Shippo keeps its own record: ?pasted=on is connected, ?ship=practice with a test code; pasting connects it.
  let shippo = { available: false, connected: running, practice: false };
  if (new URLSearchParams(location.search).get("ship") === "practice") shippo = { available: false, connected: true, practice: true };
  (adminApi as any).shippoLink = async (step: string, args: any = {}) => {
    if (step === "paste") shippo = { available: false, connected: true, practice: String(args.token).includes("_test_") };
    if (step === "disconnect") shippo = { available: false, connected: false, practice: false };
    return shippo;
  };
  // QuickBooks, built into the store: ?qb=off (Coming soon), ?qb=connected, else ready to connect.
  const qb = new URLSearchParams(location.search).get("qb");
  (adminApi as any).bookkeeping = async (step: string) => {
    if (step !== "status") throw Object.assign(new Error("Not in the fixture."), { code: "not_available" });
    if (qb === "off") return { enabled: false };
    return qb === "connected"
      ? { enabled: true, mode: "test", connected: true, companyName: "Moth Press Books", ready: true, style: "daily", taxCodes: {}, lastSent: { date: "2026-11-11", at: "2026-11-12T04:00:00Z" } }
      : { enabled: true, mode: "test", connected: false };
  };
  appsApi.activity = async () => none ? [] : [
    { id: "r3", app: "Parcel Pal", what: "Marked order 1042 sent (Canada Post 7023 1100 4410)", when: "2026-11-04T16:10:00Z", state: "done", reason: "" },
    { id: "r2", app: "Parcel Pal", what: "Marked order 1039 sent (Canada Post 7023 1100 4388)", when: "2026-11-04T15:02:00Z", state: "refused", reason: "Order on hold: waiting on the author's signature." },
    { id: "r1", app: "Mailchimp", what: "Took away 2 of moth-songs", when: "2026-11-04T11:40:00Z", state: "done", reason: "" },
  ];
}

// ── Types that need a check (product types round 2): ?approval=ask|waiting|declined|approved is a shop with a wine
// (`&page=catalog/book/wine`). The control room's answer and the owner's ask are in memory; asking turns it to waiting. ──
// ?approval=down is the same product after Colophon took it off the website.
{
  const state = new URLSearchParams(location.search).get("approval");
  takenDownData.watch = (onChange) => { onChange(state === "down" ? { items: { wine: { at: "2026-12-29T15:00:00.000Z", why: "It's sold without a licence number, and wine needs one where you are." } } } : null); return () => {}; };
  if (state) {
    const wine: any = { id: "wine", slug: "house-red", title: "House Red", kind: "other", typeId: "alcohol", retailPrice: 24, status: "draft",
      trackInventory: true, stockLevel: 12, categories: ["Wine"], photos: (A11Y_BOOKS[0] as any).photos, description: "A light red." };
    const products = [wine, ...A11Y_BOOKS.map((b: any) => ({ ...b, kind: "other" }))];
    const api = adminApi as any;
    api.getFirstWeek = async () => ({ publishes: "food", welcome: { at: "2026-11-01T10:00:00.000Z", theme: "riso" } });
    api.getBooks = async () => products;
    api.getAllBooks = async () => products;
    api.getBook = async (id: string) => products.find((b) => b.id === id) ?? null;
    const answers = state === "approved" || state === "down" ? { types: { alcohol: { state: "approved", at: "2026-11-18T15:00:00.000Z" } } }
      : state === "declined" ? { types: { alcohol: { state: "declined", reason: "We need your provincial liquor licence number to check this.", at: "2026-11-18T15:00:00.000Z" } } } : null;
    let ask: any = state === "waiting" || state === "declined" ? { state: "waiting", askedAt: "2026-11-17T10:00:00.000Z" } : null;
    const watchers = new Set<(a: any) => void>();
    typeApprovalData.watchAnswers = (onChange) => { onChange(answers); return () => {}; };
    typeApprovalData.watchAsk = (_typeId, onChange) => { watchers.add(onChange); onChange(ask); return () => watchers.delete(onChange); };
    typeApprovalData.ask = async () => { ask = { state: "waiting", askedAt: new Date().toISOString() }; watchers.forEach((w) => w(ask)); };
  }
}

// ── Product variants (variants worker, 11 November 2026): ?variants=1 is a clothing shop with a tee sold in sizes and
// colours, each combination with its own price, SKU and stock (one sold out, one low). Open the editor with
// &page=catalog/book/tee, or Inventory with &page=inventory.
if (new URLSearchParams(location.search).get("variants")) {
  const sizes = ["S", "M", "L"];
  const colours = ["Black", "Natural"];
  const stockOf: Record<string, number> = { "S/Black": 6, "S/Natural": 0, "M/Black": 12, "M/Natural": 3, "L/Black": 8, "L/Natural": 5 };
  const tee: any = {
    id: "tee", slug: "studio-tee", title: "Studio Tee", kind: "clothing", authorName: "Ada Example", retailPrice: 32, status: "published",
    trackInventory: true, sku: "TEE", categories: ["Clothing"], photos: (A11Y_BOOKS[0] as any).photos, description: "Heavy cotton.",
    options: [{ name: "Size", values: sizes }, { name: "Colour", values: colours }],
    variants: sizes.flatMap((size) => colours.map((colour) => {
      const stock = stockOf[`${size}/${colour}`];
      return { id: `tee-${size}-${colour}`.toLowerCase(), name: `${size} / ${colour}`, options: { Size: size, Colour: colour },
        price: size === "L" ? 34 : 32, sku: `TEE-${size}-${colour.slice(0, 3).toUpperCase()}`, stock, stockLevel: stock, weight: "220 g" };
    })),
  };
  tee.stockLevel = tee.variants.reduce((n: number, v: any) => n + v.stockLevel, 0);
  const products = [tee, ...A11Y_BOOKS.map((b: any) => ({ ...b, kind: "other" }))];
  const api = adminApi as any;
  api.getFirstWeek = async () => ({ publishes: "clothing", welcome: { at: "2026-11-01T10:00:00.000Z", theme: "riso" } });
  api.getBooks = async () => products;
  api.getAllBooks = async () => products;
  api.getBook = async (id: string) => products.find((p: any) => p.id === id) || null;
  api.getBook = async (id: string) => products.find((b) => b.id === id) ?? null;
  // Count stock and other stock changes save in memory, so Inventory › Count stock reaches its count report.
  const { inventoryApi } = await import("../app/admin/inventoryApi");
  (inventoryApi as any).adjustStock = async (_bookId: string, variantId: string | null, change: any) => {
    const v = tee.variants.find((x: any) => x.id === variantId);
    const from = v ? v.stockLevel : 0;
    const to = change.kind === "set" ? change.to : from + (change.delta || 0);
    if (v) { v.stockLevel = to; v.stock = to; }
    return { ok: true, from, to, patch: {} };
  };
  (inventoryApi as any).costs = async () => ({ tee: 9.5 });
  (inventoryApi as any).stockAlerts = async () => [];
}

// ── Stock › Reorder list sample (reorder worker): one title selling fast with copies left (`?page=reorder`).
{
  const base = stockroomApi.load;
  stockroomApi.load = async () => {
    const r = await base();
    if (!r.books.length) return r;
    const ago = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
    r.books = [...r.books, { id: "ink-maps", title: "Ink Maps", author: "Dee Example", maxPrint: 120, threshold: 8, listPrice: 24, currency: "CAD" }];
    r.states["ink-maps"] = { hist: [{ num: "R-1", chan: "Website", qty: 60, price: 24, date: ago(40) }, ...[2, 6, 11, 15, 22].map((n, i) => ({ num: `R-${i + 2}`, chan: "Book Fair", qty: 6, price: 24, date: ago(n) }))] };
    return r;
  };
}
// ── end Reorder list sample

// ── Orders to suppliers (Reorder › Order more): kept in memory. `&orders=1` (or `&busy=1`) starts with one on its way.
{
  const asked = new URLSearchParams(location.search);
  const base = stockroomApi.load;
  const save = stockroomWriteApi.updateSetting;
  const counted: Record<string, any> = {};
  let desk: unknown = null;
  let seeded = false;
  const seed = async () => {
    if (seeded) return;
    seeded = true;
    if (!asked.has("orders") && !asked.has("busy")) return;
    const books = (await base()).books.slice(0, 2);
    const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
    desk = { suppliers: [{ id: "river", name: "Riverside Print", email: "orders@riverside.example" }],
      usual: Object.fromEntries((await base()).books.map((b, i) => [`s:${b.id}`, { supplierId: "river", cost: 3.5 + (i % 4) * 0.75 }])),
      orders: [
        { id: "o11", number: 11, supplierId: "river", supplier: "Riverside Print", email: "orders@riverside.example", status: "sent", how: "email", note: "", currency: "CAD", sentAt: Date.now() - 9 * 86_400_000, dueBy: day(5), deliveries: [], closedAt: null,
          lines: books.map((b, i) => ({ key: `s:${b.id}`, title: b.title, qty: i ? 40 : 60, cost: i ? 3.8 : 4.5, came: 0 })) },
        { id: "o10", number: 10, supplierId: "river", supplier: "Riverside Print", email: "orders@riverside.example", status: "arrived", how: "email", note: "", currency: "CAD", sentAt: Date.now() - 80 * 86_400_000, dueBy: "", closedAt: Date.now() - 66 * 86_400_000,
          deliveries: [{ id: "o10-1", at: Date.now() - 66 * 86_400_000, lines: books.slice(0, 1).map((b) => ({ key: `s:${b.id}`, qty: 50 })) }], lines: books.slice(0, 1).map((b) => ({ key: `s:${b.id}`, title: b.title, qty: 50, cost: 4.5, came: 50 })) },
      ] };
  };
  stockroomApi.load = async () => { const r = await base(); return { ...r, books: r.books.map((b) => ({ ...b, ...counted[b.id] })) }; };
  stockroomApi.setting = async (key) => { if (key !== "supplierOrders") return null; await seed(); return JSON.parse(JSON.stringify(desk)); };
  stockroomWriteApi.updateSetting = async (key, mutate) => {
    const deliveries = key === "catalog" && !asked.has("stocksave");
    if (key !== "supplierOrders" && !deliveries) return save(key, mutate);
    if (asked.get("stocksave") === "offline") return { status: "failed", reason: "offline", message: "You're offline, so nothing was changed. Try again when you're back." };
    if (key === "supplierOrders") { await seed(); desk = JSON.parse(JSON.stringify(await mutate(desk))); (window as any).__supplierOrders = desk; return { status: "saved", value: desk, merged: false, conflicts: [] }; }
    const books = (await stockroomApi.load()).books;
    const before = Object.fromEntries(books.map((b) => [b.id, b]));
    const after = (await mutate(before)) as Record<string, any>;
    // A delivery's change stays here; anything else (Edit details, a new item) goes to the in-memory stockroom.
    if (!Object.values(after).some((b) => b?.deliveries)) return save(key, mutate);
    for (const [id, b] of Object.entries(after)) if (b?.deliveries) counted[id] = { maxPrint: b.maxPrint, deliveries: b.deliveries, productionCost: b.productionCost };
    return { status: "saved", value: after, merged: false, conflicts: [] };
  };
  stockistReceiptApi.sendOrder = async (order) => { ((window as any).__fixtureReceipts ||= []).push(order); return { to: order.to }; };
}

// Design (redesign): a live look, a draft with two changes waiting, and two pages (`?page=design`).
// ── A services shop (`?sells=hair|wellness|lessons|fitness|studio|services`): the calendar-first menu and "clients".
// `&products=1` is the same shop with "Sell products too" on; `&start=1` is the shop at Get started's services step
// (with `&bookings=new`, before any service is added). In memory. ──
{
  const sells = new URLSearchParams(location.search).get("sells");
  if (sells) {
    // `&start=1`: the shop is at Get started's second step (its services), with its look picked.
    const starting = new URLSearchParams(location.search).get("start") === "1";
    const week: any = { publishes: sells, welcome: { at: "2026-11-01T10:00:00.000Z", theme: "riso", firstRun: true }, ...(starting ? {} : { details: { at: "2026-11-01T09:00:00.000Z" }, bring: { at: "2026-11-01T09:30:00.000Z", skipped: true } }), sellsProducts: new URLSearchParams(location.search).get("products") === "1" };
    const api = adminApi as any;
    api.getFirstWeek = async () => JSON.parse(JSON.stringify(week));
    // Ben's private note, kept by the team (the client card's notes), with his phone.
    const hash = async (email: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email)))).map((b) => b.toString(16).padStart(2, "0")).join("");
    api.saveCustomerNote = async () => undefined;
    api.listCustomerNotes = async () => [{ id: await hash("ben@example.com"), email: "ben@example.com", note: "Prints in teal and fluorescent pink. Likes the heavier paper.", tags: ["regular"], updatedAt: "2026-11-01T09:00:00.000Z", phone: "416 555 0100" }];
    api.updateFirstWeek = async (change: any) => { Object.assign(week, change); };
  }
}

// ── What you offer (shop types plan): `?offer=products|services|both` is a new shop at Get started's first step, just
// signed up as that kind (`&offerDone=1`: past that step, for Settings › What you offer and the menus). In memory. ──
{
  const offer = new URLSearchParams(location.search).get("offer");
  if (offer === "products" || offer === "services" || offer === "both") {
    const week: any = { publishes: offer === "products" ? "other" : "hair", plan: "both", country: "CA", ...(offer === "both" ? { sellsProducts: true } : {}),
      ...(new URLSearchParams(location.search).get("offerDone") ? { offer: { at: "2026-11-26T10:00:00.000Z" }, welcome: { at: "2026-11-26T10:00:00.000Z" } } : {}) };
    const api = adminApi as any;
    api.getFirstWeek = async () => JSON.parse(JSON.stringify(week));
    // Change your type (shop types plan, part 3): sample counts and bookings; turning services on and cancels are recorded.
    const calls: any[] = [];
    api.updateFirstWeek = async (change: any) => { calls.push(["updateFirstWeek", change]); Object.assign(week, change); };
    (window as any).__adminFixture.calls = calls;
    (window as any).__adminFixture.firstWeek = week;
    const { shopTypeData } = await import("../app/admin/shopTypeApi");
    const soon = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
    const upcoming: any[] = offer === "products" ? [] : [
      { id: "b1", status: "confirmed", start: soon(2), name: "Sam Example", payment: "card", priceMinor: 6000, paid: true, currency: "CAD" },
      { id: "b2", status: "requested", start: soon(5), name: "Ari Example", payment: "atShop", priceMinor: 4000, currency: "CAD" },
    ];
    shopTypeData.counts = async () => ({ products: offer === "services" ? 2 : 24, orders: offer === "services" ? 0 : 61, services: offer === "products" ? 0 : 5, upcoming: upcoming.length, clients: offer === "products" ? 0 : 38 });
    shopTypeData.upcoming = async () => upcoming;
    let bookingsOn = offer !== "products";
    shopTypeData.bookingsOn = async () => bookingsOn;
    shopTypeData.openBookings = async () => { calls.push(["openBookings"]); bookingsOn = true; };
    shopTypeData.cancelOne = async (b: any) => { calls.push(["cancelOne", b.id]); };
    let pageOpen = offer !== "products";
    shopTypeData.bookingPageOpen = async () => pageOpen;
    shopTypeData.setBookingPage = async (live: boolean) => { calls.push(["setBookingPage", live]); pageOpen = live; };
    shopTypeData.website = async () => (new URLSearchParams(location.search).get("own") ? { id: null, style: null, name: "Your own design" } : { id: "aurel", style: null, name: "Aurel" });
    shopTypeData.followWebsite = async (kind: any, lead: any, sells: any) => { calls.push(["followWebsite", kind, lead ?? null, sells]); return !new URLSearchParams(location.search).get("own"); };
    if (new URLSearchParams(location.search).get("changed")) week.typeChange = { at: soon(-3), from: "products", to: offer, before: { sells: "clothing", sellsProducts: false, leadSide: "services" }, website: "follow" };
  }
}

// Products › Prices by country: three countries set (`?countries=none`: none yet; `?countries=usd,gbp`: those).
if (new URLSearchParams(location.search).get("page") === "countries") {
  const asked = new URLSearchParams(location.search).get("countries");
  const api = adminApi as any, read = api.getSettings;
  let countryPrices: any = {
    USD: { on: true, percent: 5, ending: "whole", own: {} },
    EUR: { on: true, percent: 0, ending: "90", own: {} },
    GBP: { on: true, percent: 12, ending: "99", own: {} },
  };
  if (asked) countryPrices = Object.fromEntries(Object.entries(countryPrices).filter(([code]) => asked.toUpperCase().split(",").includes(code)));
  api.getSettings = async () => ({ ...(await read()), countryPrices });
  api.setCountryPrice = async (code: string, rule: any) => { countryPrices = { ...countryPrices, [code]: rule }; ((window as any).__adminFixture.calls ||= []).push(["setCountryPrice", code, rule]); };
}

// Marketing › Tell a friend: switched on, with a month of friends (`?friends=none`: on, nobody yet; `?friends=off`: not switched on).
if (new URLSearchParams(location.search).get("page") === "tell-a-friend") {
  const friends = new URLSearchParams(location.search).get("friends");
  const api = adminApi as any;
  let referrals: any = friends === "off" ? undefined : { on: true, friendReward: "percent10", referrerCreditCents: 500 };
  api.getSettings = async () => ({ info: { name: "Moth Press" }, design: { primaryColor: "#f2b632", backgroundColor: "#1a2048", surfaceColor: "#232a5c", textColor: "#f6f1e4" }, referrals });
  api.setReferrals = async (p: any) => (referrals = { on: p.on, friendReward: p.friendReward, referrerCreditCents: p.rewardCents });
  const SHARERS = ["priya@example.com", "tom@example.com", "dana@example.com", "ada@example.com"];
  const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
  const brought = [0, 0, 1, 0, 2, 1, 3, 0, 2].map((who, i) => ({ id: `f${i}`, orderId: `F-10${i}`, total: [38, 24.5, 31, 45, 22, 27, 26.5, 64, 18][i], paymentStatus: "paid", createdAt: day(i * 4), referralCode: `REF-${who}`, referralReward: { minor: 500, cardId: `card${who}`, at: day(i * 4) },
    customer: { name: ["Joel Fraser", "Mira Kohli", "Sam Doyle", "Nina Holt", "Omar Said", "Lucía Prado", "Hana Sato", "Cleo Tran", "Dee Walsh"][i] }, items: [{ title: ["Stoneware mug", "Linen napkins", "Botanical print"][i % 3], bookId: ["mug", "napkins", "print"][i % 3], quantity: 1 }] }));
  api.getFriendOrders = async () => (friends ? [] : brought);
  api.getFriendSharers = async (cards: any[]) => Object.fromEntries(cards.map((c) => [c.code, SHARERS[Number(c.cardId.slice(4))]]));
}
// The product page after a price comes down (`?page=catalog/book/<id>&told=1`): 17 people saved it. `told=off`: the email is
// off, `told=address`: no postal address yet. Writes stay in memory.
{
  const told = new URLSearchParams(location.search).get("told");
  if (told) {
    const api = adminApi as any;
    const calls: any[] = ((window as any).__adminFixture.calls ||= []);
    api.getPriceDropPeople = async () => ({ on: told !== "off", people: 17, initials: ["A", "P", "S"], address: told !== "address", dropPercent: 10, everyDays: 30 });
    api.tellPriceDrop = async (...a: any[]) => { calls.push(["tellPriceDrop", ...a]); return 17; };
    api.getNotificationSettings = async () => ({ price_drop: { enabled: true } });
  }
}
// Newsletter › Welcome offer: on with some results (`?welcome=off`: never switched on, `?welcome=address`: on, but no postal
// address, `?welcome=error`: the settings can't be read).
if (new URLSearchParams(location.search).get("page")?.startsWith("newsletter")) {
  const welcome = new URLSearchParams(location.search).get("welcome");
  const api = adminApi as any;
  let notes: any = welcome === "off" ? {} : { welcome_offer: { enabled: true, offer: { type: "percentage", value: 10 }, days: 14 } };
  const readSettings = api.getSettings;
  api.getSettings = async () => ({ ...(await readSettings()), ...(welcome === "address" ? { location: {} } : { location: { street: "12 Harbour Street", city: "Halifax", country: "CA" } }) });
  api.getNotificationSettings = async () => { if (welcome === "error") throw new Error("offline"); return notes; };
  api.setWelcomeOffer = async (choice: any) => { notes = { ...notes, welcome_offer: { ...notes.welcome_offer, ...choice } }; return choice; };
  api.getWelcomeFigures = async () => (welcome === "off" ? { sent: 0, orders: 0, sold: 0, saved: 0 } : { sent: 64, orders: 19, sold: 114000, saved: 11400 });
}
// Marketing › Bring people back: both on with some results (`?back=off`: nothing switched on, `?back=address`: on, but no
// postal address, `?back=error`: the settings can't be read).
if (new URLSearchParams(location.search).get("page") === "bring-people-back") {
  const back = new URLSearchParams(location.search).get("back");
  const api = adminApi as any;
  let notes: any = back === "off" ? {} : { abandoned_cart_step2: { enabled: true }, first_hello: { enabled: true, delayDays: 2, subject: "Thank you for your first order, {{customer_name}}", body: "We are two people and a press in a garage. Rosa drew the tides by hand, one for each month.\n\n{{items_table}}", buttonText: "See how it was made" }, missed_you: { enabled: true, afterDays: 90 } };
  const readSettings = api.getSettings;
  api.getSettings = async () => ({ ...(await readSettings()), ...(back === "address" ? { location: {} } : { location: { street: "12 Harbour Street", city: "Halifax", country: "CA" } }) });
  api.getNotificationSettings = async () => { if (back === "error") throw new Error("offline"); return notes; };
  api.setBringBack = async (c: any) => { notes = { ...notes, ...Object.fromEntries(["abandoned_cart", "abandoned_cart_step2", "abandoned_cart_step3"].map((k) => [k, { ...notes[k], ...c[k] }])), first_hello: { ...notes.first_hello, ...c.first_hello }, missed_you: { ...notes.missed_you, ...c.missed_you } }; };
  api.getBringBackFigures = async () => (back === "off" ? { hello: { sent: 0, back: 0 }, missed: { sent: 0, back: 0, people: 31 }, cart: [{ sent: 0, bought: 0 }, { sent: 0, bought: 0 }, { sent: 0, bought: 0 }] } : { hello: { sent: 18, back: 4 }, missed: { sent: 0, back: 0, people: 31 }, cart: [{ sent: 41, bought: 9 }, { sent: 29, bought: 4 }, { sent: 0, bought: 0 }] });
  if (back !== "off") {
    const figures = api.getBringBackFigures, hours = (n: number) => new Date(Date.now() + n * 3_600_000).toISOString();
    const PICS: Record<string, [string, number, string]> = { mug: ["Stoneware mug", 28, "/samples/home/mug.webp"], napkins: ["Linen napkins", 36, "/samples/home/napkins.webp"], print: ["Botanical print", 24, "/samples/books/botanical-print.webp"], cardigan: ["Crochet cardigan", 148, "/samples/clothing/cardigan.webp"], jam: ["Strawberry jam", 11, "/samples/food/jam.webp"] };
    const left = (id: string, name: string, h: number, lines: [string, number][], more: object) => {
      const items = lines.map(([k, quantity]) => ({ id: k, title: PICS[k][0], price: PICS[k][1], photo: PICS[k][2], quantity }));
      return { id, email: `${name ? name.split(" ")[0].toLowerCase() : "reader"}@example.com`, name, leftAt: hours(-h), items, valueMinor: items.reduce((n, l) => n + l.price * l.quantity, 0) * 100, sent: 0, next: null, ...more };
    };
    api.getBringBackFigures = async () => ({ ...(await figures()), won: { orders: 11, soldMinor: 74250 }, waiting: [
      left("w1", "Joel Fraser", 1.2, [["cardigan", 1]], { next: { step: 1, at: hours(0) } }), left("w2", "Mira Kohli", 9, [["mug", 2], ["napkins", 1]], { sent: 1, next: { step: 2, at: hours(15) } }),
      left("w3", "", 22, [["print", 1]], { sent: 1, next: { step: 2, at: hours(2) } }), left("w4", "Sam Doyle", 50, [["jam", 3], ["mug", 1]], { sent: 2 }), left("w5", "Hana Sato", 71, [["napkins", 2]], { why: "no_email" }),
    ] });
  }
}
if (new URLSearchParams(location.search).get("page") === "search-check") {
  // Marketing › Search (search helpers plan): a shop with the usual gaps (a product with a short description, a photo
  // still named by the camera, a page with no words, a hidden product). `&search=ready` shows a shop with none,
  // `&ai=off` one that asked AI tools to stay away. Writes stay in memory.
  const q = new URLSearchParams(location.search);
  const api = adminApi as any;
  const ready = q.get("search") === "ready";
  const calls: any[] = [];
  (window as any).__adminFixture.calls = calls;
  const record = (name: string, answer: (...a: any[]) => any) => async (...a: any[]) => { calls.push([name, ...a]); return answer(...a); };
  const { searchSample } = await import("./searchSample");
  const shop = searchSample(ready), { books, pages } = shop;
  bookingsData.readSetup = async () => ({ services: shop.services as never, settings: {} as never, saved: true });
  eventsData.admin = async () => ({ events: shop.events });
  // The Helper's sample (&helper=on) writes for this same shop.
  (window as any).__searchSample = shop;
  api.getAllBooks = async () => books.map((b) => ({ ...b }));
  api.getBook = async (id: string) => books.find((b) => b.id === id) || null;
  api.getPages = async () => pages.map((p) => ({ ...p }));
  api.updateBook = record("updateBook", (id: string, patch: any) => { Object.assign(books.find((b) => b.id === id) || {}, patch); });
  api.updatePage = record("updatePage", (id: string, patch: any) => { Object.assign(pages.find((p) => p.id === id) || {}, patch); return { id, ...patch }; });
  api.setAiCrawlers = record("setAiCrawlers", () => undefined);
  api.recordAuditLog = async () => undefined;
  // What people searched: `&searched=off` before Google is connected, `again` when it wants a new sign-in, `soon` before the
  // sign-in is offered, `linking` just after it, `new` before the first searches, `quiet` with none in this period, `busy`
  // when Google can't answer, `loading`. `&search=empty` has nothing published. `&off=onesearch` shows the two older views.
  const { googleAnalyticsApi } = await import("../app/admin/googleAnalytics");
  const { searchFigures, searchFixesSample } = await import("./searchSample");
  const google = q.get("searched") || "";
  const none = { clicks: 0, impressions: 0, ctr: 0, position: 0 };
  googleConnectApi.status = async () => readGoogleStatus({ enabled: google !== "soon", connected: !["off", "soon"].includes(google), needsReconnect: google === "again", steps: google ? [] : [{ step: "merchantCenter", state: "done" }] });
  googleConnectApi.connectLink = async (extras: any) => { calls.push(["connectLink", extras]); return "#marketing/search"; };
  // "Also worth a look": `&look=fine` has nothing to put right, `none` no visits yet.
  const look = q.get("look");
  googleConnectApi.shoppingProblems = async () => ({ available: true, problems: look === "fine" ? [] : ["pillar-candle", "napkins"].map((offerId) => ({ offerId, title: offerId, issues: [] })) });
  api.getDailyAnalyticsBetween = async (from: string) => look === "none" ? [] : [{ id: from, date: from, noResults: look === "fine" ? {} : { teapot: 11, "cake stand": 3 }, vitals: { phone_ggg: 210, phone_ogg: 40, phone_pgg: 12 } }];
  googleAnalyticsApi.searchConsoleReport = async (range) => google === "loading" ? new Promise<never>(() => {}) : google === "busy" ? { connected: false, code: "quota" }
    : ["off", "soon", "again", "linking"].includes(google) ? { connected: false, code: "use_connect_google" }
    : google === "new" || google === "quiet" ? { connected: true, report: { totals: { current: none, previous: google === "quiet" ? { ...none, impressions: 80 } : none }, queries: [], pages: [] } }
    : { connected: true, report: searchFigures(range) };
  googleAnalyticsApi.searchFixes = async () => ({ pages: q.get("fixes") === "none" ? [] : searchFixesSample() });
  // "Is it working?": `&sales=none` before the first sale from Google, `loading`, `busy` when orders can't be read.
  const { searchSalesSample } = await import("./searchSample");
  api.getOrders = async () => q.get("sales") === "loading" ? new Promise<never>(() => {}) : q.get("sales") === "busy" ? Promise.reject(new Error("busy")) : q.get("sales") === "none" ? [] : searchSalesSample();
  // "Can Google find you?": `&find=clean` has nothing to fix, `loading`, `busy` when it can't be read.
  const { findingSample } = await import("./searchSample");
  if (q.get("find") === "clean") { (shop.settings.collections as any[])[0].productIds = books.map((b) => b.id); for (const p of pages) p.showInFooter = true; }
  let sentOn: any[] = [];
  googleAnalyticsApi.searchFinding = async () => q.get("find") === "loading" ? new Promise<never>(() => {}) : q.get("find") === "busy" ? Promise.reject(new Error("busy")) : findingSample(q.get("find") === "clean" || ready, ["off", "soon", "again", "linking", "new"].includes(google));
  api.getRedirects = async () => sentOn;
  api.saveRedirects = record("saveRedirects", (list: any[]) => (sentOn = list));
  api.getCollections = async () => shop.settings.collections;
  api.changeCollections = record("changeCollections", (change: any) => { shop.settings.collections = change(shop.settings.collections); });
  api.getPublicSettings = async () => shop.settings;
  if (q.get("search") === "empty") { books.length = 0; pages.length = 0; Object.assign(shop.settings, { collections: [], bookingsLive: false, eventsLive: false }); }
  api.getSettings = async () => ({ ...shop.settings, ...(q.get("ai") === "off" ? { aiCrawlers: false } : {}) });
}

if (new URLSearchParams(location.search).get("page") === "design") {
  // `&site=starter-gallery&style=stone` builds the live website on a starter; `&back=1` adds a website change from two
  // days ago that can be switched back; `&draft=0` starts with nothing waiting; `&wall=1` is a shop that isn't open yet. Every starter is offered, two of them marked New.
  const q = new URLSearchParams(location.search);
  const site = q.get("site");
  let live: any = { themeBase: { id: "atlas", name: "Atlas" }, primaryColor: "#1f1e1b" };
  if (site) {
    const { starterTheme } = await import("../app/admin/websiteChoice");
    const { shopInTheme } = await import("../app/admin/shopInTheme");
    const { starterSampleBooks } = await import("../app/admin/studio/presetContent");
    const { libraryLook } = await import("../app/admin/lookGallery");
    live = shopInTheme(starterTheme(site, q.get("style")), { kind: "products" }, { design: {}, info: { name: q.get("mix") ? "Fern & Kiln" : "Moth Press" } }, "other", q.get("mix") ? starterSampleBooks(libraryLook("starter-gallery")) : []).design;
  }
  if (q.get("wall")) live = { ...live, showUnderConstruction: true };
  const { startersData } = await import("../app/admin/platformStarters");
  const { STARTER_SITES } = await import("../app/admin/lookGallery");
  startersData.watch = (onChange) => { onChange({ known: STARTER_SITES, fresh: ["starter-larder", "starter-salon"] }); return () => {}; };
  const api = adminApi as any;
  api.getSettings = async () => ({ design: live, designPublishedAt: "2026-11-06T15:00:00.000Z" });
  api.getPages = async () => [
    { id: "p1", title: "About", slug: "about", status: "published", order: 1 },
    { id: "p2", title: "Events", slug: "events", status: "draft", order: 2 },
  ];
  const { setThemeBackend } = await import("../app/admin/themeStore");
  let draft: any = q.get("draft") === "0" ? live : { ...live, primaryColor: "#2a4d8f", copy: { ...live.copy, cartTitle: "Your bag" } };
  let rev = 1;
  // Kept in memory, so choosing a website, publishing it and Mix your own › Keep can be tried end to end.
  let savedThemes: any[] = q.get("back") ? [
      { id: "switch-back", name: "Your website before Gallery", savedAt: new Date(Date.now() - 2 * 864e5).toISOString(), design: { themeBase: { id: "juniper-catalogue" } }, from: "Catalogue", to: "Gallery" },
      { id: "spring", name: "Spring", savedAt: "2026-10-01T12:00:00.000Z", design: {} },
    ] : [];
  // Publishing writes a line in the shop's history: without this it waits for a database that isn't there.
  (await import("../app/admin/auditLog")).auditLog.record = async () => {};
  setThemeBackend({
    open: async () => ({ draft, rev, savedThemes }),
    write: async (_rev: number, next: any, published?: any) => { draft = next; if (published) live = published; return ++rev; }, saveThemes: async (_before: any[], next: any[]) => { savedThemes = next; }, fieldUpdate: async () => {}, readField: async () => undefined,
    watch: () => () => {},
  } as any);
}

// ── Online store › Mix your own (`?page=design&mix=1`): a homeware shop with twelve photographed products and categories
// of its own, so the three websites show real photos. Also what the two pictures on its card are taken from
// (scripts/mix-thumbs.mjs). ──
if (new URLSearchParams(location.search).get("mix")) {
  const { libraryLook } = await import("../app/admin/lookGallery");
  const { starterSampleBooks } = await import("../app/admin/studio/presetContent");
  // `&photos=few`: most of them have no photo yet.
  const few = new URLSearchParams(location.search).get("photos") === "few";
  const products = starterSampleBooks(libraryLook("starter-gallery")).map((b: any, i: number) => (few && i > 2 ? { ...b, photos: [], photoUrl: "" } : b));
  const api = adminApi as any;
  (shopProfile as any).name = "Fern & Kiln";
  api.getFirstWeek = async () => ({ publishes: "other", welcome: { at: "2026-11-01T10:00:00.000Z", theme: "riso" } });
  api.getBooks = async () => products;
  api.getAllBooks = async () => products;
  api.getBook = async (id: string) => products.find((p: any) => p.id === id) || null;
  const settings = await api.getSettings();
  api.getSettings = async () => ({ ...settings, info: { ...(settings.info || {}), name: "Fern & Kiln" } });
}

let helperShown = false;
// Fair helpers: the owner's admin keeps the menu and the inbox in memory (nothing reaches Firestore). `?helper=1` shows
// the Fair till a helper sees instead of the admin, with three items and one sale rung up earlier today.
{
  const { fairStore } = await import("../app/admin/stockroom/fairStore");
  let menu: any = { at: new Date().toISOString(), books: [
    { id: "salt-hours", title: "Salt Hours", price: 20, cur: "CAD", onHand: 14 },
    { id: "night-songs", title: "Night Songs", price: 18, cur: "CAD", onHand: 3 },
    { id: "ink-maps", title: "Ink Maps", price: 24, cur: "CAD", onHand: null },
  ] };
  const today = new Date().toLocaleDateString("en-CA");
  let mine: any[] = [{ id: "fs-early-0000000001", by: "sam@example.com", day: today, fair: "Harbour Fair", method: "Cash", imported: { at: "x" },
    lines: [{ bookId: "salt-hours", title: "Salt Hours", qty: 2, price: 20, cur: "CAD" }] }];
  const watchers = new Set<(s: any[]) => void>();
  const tell = () => { for (const w of watchers) w(mine); };
  fairStore.watchSales = (cb) => { cb([]); return () => {}; };
  fairStore.writeMenu = async (m) => { menu = m; };
  fairStore.watchMenu = (cb) => { cb(menu); return () => {}; };
  fairStore.watchMine = (_email, cb) => { watchers.add(cb); cb(mine); return () => { watchers.delete(cb); }; };
  fairStore.addSale = async (id, sale) => { mine = [...mine, { ...sale, id }]; tell(); };
  fairStore.cancelSale = async (id) => { mine = mine.map((x) => (x.id === id ? { ...x, cancelled: true } : x)); tell(); };
  if (new URLSearchParams(location.search).get("helper") === "1") {
    localStorage.setItem("colophon-helper-fair", JSON.stringify({ name: "Harbour Fair", day: today }));
    const { createElement } = await import("react");
    const { createRoot } = await import("react-dom/client");
    const { FairHelperDesk } = await import("../app/admin/FairHelperDesk");
    await import("../styles/index.css");
    createRoot(document.getElementById("root")!).render(createElement(FairHelperDesk, { email: "sam@example.com", appearance: "light" }));
    helperShown = true;
  }
}

// News from Colophon on Home (`?page=overview&plan=open&news=new` or `&news=congrats`), with nothing written anywhere.
{
  const kind = new URLSearchParams(location.search).get("news");
  if (kind) {
    const { platformMessagesSource } = await import("../app/admin/platformMessagesApi");
    const art = { tint: "sky", src: `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><rect x="28" y="44" width="104" height="66" rx="14" fill="#fff"/><rect x="20" y="34" width="120" height="24" rx="10" fill="#1f1e1b"/><rect x="72" y="34" width="16" height="76" fill="#f0c7f9"/></svg>')}` };
    const photo = kind === "congrats" ? await fetch("/starters/thumbs/starter-homeware-wine.webp").then((r) => r.blob()).then((b) => new Promise((done) => { const f = new FileReader(); f.onload = () => done(f.result); f.readAsDataURL(b); })) : null;
    const card = kind === "congrats" ? { kind: "congrats", title: "100 orders", story: "The 100th order came in on Saturday.", line: "A hundred people chose your shop. That's lovely to see.", tint: "apricot", picture: photo, name: "Tilbrook" }
      : { kind: "news", title: "Send a gift card by email", picture: art.src, tint: art.tint, button: { words: "Try it", tab: "giftCards" } };
    platformMessagesSource.watch = (next) => { next({ messages: [{ id: `fixture-${kind}`, words: "Pick a day and it arrives by itself. It's under Marketing, in Gift cards.", level: "info", startsAt: new Date(Date.now() - 86_400_000).toISOString(), endsAt: new Date(Date.now() + 86_400_000).toISOString(), card }] }); return () => {}; };
    platformMessagesSource.readNews = async () => null;
    platformMessagesSource.noteNews = async (what, id) => { ((window as any).__news ??= []).push(`${what} ${id}`); };
  }
}

// Settings › Plan and Billing with a sample Colophon plan (?plan=open, ?plan=cancelled, ?plan=trial, ?plan=closed): the plan document and the
// platform's billing answers are made here, so Close your shop can be tried end to end. Nothing leaves the page.
{
  const sample = new URLSearchParams(location.search).get("plan");
  if (sample === "open" || sample === "cancelled" || sample === "trial" || sample === "closed") {
    const { platformPlanSource } = await import("../app/admin/platformPlanApi");
    const HUB = "https://platform.example/api/shop-billing/";
    (globalThis as any).__fixtureIdToken = "fixture-token";
    // `&costs=over`: the platform's daily check has sent this month's heads-up, so the Alerts page shows it too. Read
    // now: the admin tidies the address once it opens.
    const asked = new URLSearchParams(location.search);
    const sign = asked.get("cur") === "usd" ? "US$" : "$";
    const headsUp = asked.get("costs") === "over" ? { month: new Date().toISOString().slice(0, 7), projected: `${sign}13.19`, limit: `${sign}10.00` } : null;
    platformPlanSource.watch = (next) => {
      const kept = new Date(Date.now() + 90 * 86_400_000).toISOString();
      if (sample === "closed") { next({ state: "closed", access: "closed", plan: "both", hasCard: true, hub: HUB, shopId: "test-press", link: "https://platform.example/account/billing?shop=test-press", closing: { stage: "closed", closedAt: new Date().toISOString(), downloadUntil: kept }, headsUp }); return () => {}; }
      // `&test=1`: one of the platform's own test shops, with its test-shop tools.
      else if (sample === "trial") next({ state: "trial", access: "open", plan: "both", hasCard: false, trialEnd: new Date(Date.now() + 14 * 86_400_000).toISOString(), sample: asked.get("test") === "1", hub: HUB, shopId: "test-press", link: "https://platform.example/account/billing?shop=test-press", headsUp });
      else next({ state: "active", access: "open", plan: "both", hasCard: true, hub: HUB, shopId: "test-press", link: "https://platform.example/account/billing?shop=test-press", cancelAtPeriodEnd: sample === "cancelled", endsAt: sample === "cancelled" ? new Date(Date.now() + 19 * 86_400_000).toISOString() : null, headsUp });
      return () => {};
    };
    // The next bill is on the 12th of next month, and the months on the page end with this one, whatever today is.
    const today = new Date(), monthOf = (back: number) => new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - back, 12, 15));
    const nextBillAt = monthOf(-1).toISOString(), monthId = (back: number) => monthOf(back).toISOString().slice(0, 7), monthName = (back: number, long = true) => monthOf(back).toLocaleDateString("en-CA", { month: long ? "long" : "short", timeZone: "UTC" }), monthYear = (back: number) => `${monthName(back)} ${monthOf(back).getUTCFullYear()}`;
    const dayNow = today.getUTCDate(), daysIn = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0)).getUTCDate();
    let billing: any = { plan: "both", planName: "Shop", price: "$5.00", plusTax: true, plans: [{ plan: "both", name: "Shop", price: "$5.00", apps: ["shop", "stockroom"] }], status: "active", access: "open", cancelAtPeriodEnd: sample === "cancelled",
      ...(sample === "trial" ? { status: "trialing", trialEnd: new Date(Date.now() + 14 * 86_400_000).toISOString(), trialDaysLeft: 14 } : {}), ...(sample === "closed" ? { status: "canceled", access: "closed" } : {}),
      currentPeriodEnd: nextBillAt, nextPaymentAt: sample === "cancelled" ? null : nextBillAt, hasCard: true, paymentWay: "monthly",
      card: { brand: "visa", last4: "4242", expMonth: 12, expYear: 2030, words: "Visa ending 4242" },
      // The bank feed add-on (beta): `&bankaddon=on` shows it turned on with two banks, `&bankaddon=none` hides it.
      // A season's pause is offered to a paid monthly shop (services/billing: a fifth of the fee).
      ...(sample === "open" ? { pauseOffer: { months: [1, 2, 3], price: "$1.00", less: "$4.00" } } : {}),
      addOns: new URLSearchParams(location.search).get("bankaddon") === "none" ? undefined
        : { bankFeed: { on: new URLSearchParams(location.search).get("bankaddon") === "on", price: "CA$4", extraPrice: "CA$1.50", included: 2, banks: new URLSearchParams(location.search).get("bankaddon") === "on" ? 2 : 0, plusTax: true } } };
    // The running-cost tracker (Settings › Billing › Running costs): `&costs=over` is a month heading past the owner's
    // amount, `&costs=new` a shop with nothing measured yet, `&costs=trial` a free trial; `&cur=usd` bills in US
    // dollars.
    const q = new URLSearchParams(location.search);
    const usd = q.get("cur") === "usd", costsKind = q.get("costs") ?? "";
    const $ = (cents: number) => ({ cents, text: `${usd ? "US$" : "$"}${(cents / 100).toFixed(2)}` });
    const alertAt = costsKind === "over" ? 1000 : 2500;
    billing = { ...billing, price: $(500).text, currency: usd ? "USD" : "CAD",
      usage: { fee: $(500).text, lastMonth: costsKind === "new" || costsKind === "trial" ? null : { month: monthId(1), monthWords: monthYear(1), ...$(268) }, alert: $(alertAt) } };
    const costsAnswer = () => {
      const over = costsKind === "over", measured = costsKind !== "new", trial = costsKind === "trial";
      const groups = (over
        ? [["visitors", "Visitors", "14.2 GB of pages and photos shown", 294], ["work", "Orders and upkeep", "212,400 tasks run", 31], ["emails", "Emails", "410 emails sent", 25], ["storage", "Photos and files", "3.1 GB kept", 11], ["records", "Shop records", "About 486,000 looks and saves", 21]]
        : [["visitors", "Visitors", "5.6 GB of pages and photos shown", 116], ["emails", "Emails", "236 emails sent", 14], ["work", "Orders and upkeep", "38,200 tasks run", 12], ["records", "Shop records", "About 142,000 looks and saves", 9], ["storage", "Photos and files", "2.3 GB kept", 8]]
      ).map(([id, words, used, cents]) => ({ id, words, used, ...$(cents as number) }));
      const soFar = groups.reduce((sum, g) => sum + g.cents, 0), monthEnd = Math.round((soFar * daysIn) / dayNow);
      const fee = 500, running = trial ? 0 : monthEnd;
      const past = costsKind === "new" || trial ? [null, null, null, null, null] : [null, 142, 197, 231, 268];
      const watched = fee + monthEnd;
      return { costs: {
        month: monthId(0), monthWords: monthYear(0), monthName: monthName(0), day: dayNow, days: daysIn, measured, currency: usd ? "USD" : "CAD", plusTax: true, updatedAt: measured ? today.toISOString() : null, reasons: measured && !trial ? ["More visitors: heading for 7.2 GB, 5.6 GB last month", "More emails: heading for 305 emails, 210 emails last month"] : [],
        soFar: measured ? $(soFar) : null, monthEnd: measured ? $(monthEnd) : null, groups: measured ? groups : [],
        estimate: { fee: $(fee), running: measured ? $(running) : null, beforeTax: measured ? $(fee + running) : null, freeTrial: trial },
        trend: [...[5, 4, 3, 2, 1].map((back, i) => ({ month: monthId(back), words: monthName(back, false), now: false, ...(past[i] === null ? { cents: null, text: "" } : $(past[i]!)) })), { month: monthId(0), words: monthName(0, false), now: true, ...(measured ? $(monthEnd) : { cents: null, text: "" }) }],
        lastMonth: past[4] === null ? null : { month: monthId(1), monthWords: monthYear(1), ...$(268) }, average: past[4] === null ? null : $(210), change: past[4] === null || !measured ? null : Math.round(((monthEnd - 268) / 268) * 100),
        alert: { ...$(billing.usage.alert.cents), on: billing.usage.alert.cents > 0, watched: measured ? $(watched) : null, passing: measured && billing.usage.alert.cents > 0 && watched > billing.usage.alert.cents, used: measured && billing.usage.alert.cents > 0 ? Math.min(1, watched / billing.usage.alert.cents) : null, sent: over },
        // `&texts=sent`: booking reminders went by text this month (their own line on the next bill).
        ...(q.get("texts") === "sent" ? { texts: { count: 42, ...$(67) } } : {}),
      } };
    };
    let cards: any[] = [{ id: "pm_1", words: "Visa ending 4242", brand: "visa", last4: "4242", expMonth: 12, expYear: 2030, primary: true, backup: false, expired: false },
      // `&cards=two`: a second card saved, not yet the backup; `&cards=backup`: it is.
      ...(q.get("cards") ? [{ id: "pm_2", words: "Mastercard ending 5454", brand: "mastercard", last4: "5454", expMonth: 4, expYear: 2029, primary: false, backup: q.get("cards") === "backup", expired: false }] : [])];
    let details: any = q.get("details") === "empty" ? { name: "Test Press", email: "owner@example.com", address: null, taxNumber: "", taxLabel: "GST/HST", plusTax: true, country: "CA", copyTo: "", bookkeeper: "" }
      : { name: "Test Press Inc.", email: "owner@example.com", address: { line1: "18 Water Street", line2: "", city: "Halifax", state: "NS", postalCode: "B3H 1A1", country: "CA" }, taxNumber: "123456789 RT0001", taxLabel: "GST/HST", plusTax: true, country: "CA", copyTo: "books@example.com", bookkeeper: "" };
    /** A paid bill `back` months ago, with what its paper says (services/billing billPaper). */
    const paperBill = (back: number) => {
      const running = [268, 231, 197, 142, 0][back] ?? 0, before = 500 + running, tax = usd ? 0 : Math.round(before * 0.13), at = monthOf(back + (dayNow < 12 ? 1 : 0)).toISOString();
      const number = `COL-${String(40 - back).padStart(4, "0")}`;
      return { id: `in_${back}`, number, date: at, covers: null, amount: $(before + tax).text, tax: tax ? $(tax).text : "", status: "paid", pdfUrl: "https://platform.example/bill.pdf", pageUrl: null, totalCents: before + tax, taxCents: tax,
        paper: { from: { name: "Colophon", address: "", taxNumbers: [] }, to: { name: details.name, email: details.email, address: ["18 Water Street", "Halifax, NS B3H 1A1", "Canada"], taxNumbers: [] }, currency: usd ? "USD" : "CAD",
          lines: [{ words: "Colophon plan", amount: $(500).text, kind: "fee", cents: 500 }, ...(running ? [{ words: `Running cost, ${monthYear(back + 1)}`, amount: $(running).text, kind: "running-cost", cents: running }] : [])],
          subtotal: $(before).text, discount: "", taxes: tax ? [{ words: "HST 13%", amount: $(tax).text }] : [], total: $(before + tax).text, paid: $(before + tax).text, due: $(0).text, paidAt: at } };
    };
    billing = { ...billing, emailLanguage: { choice: "en", sends: "en" } };
    // Colophon's terms before opening (legal protection plan part 3): `&terms=needed` hasn't agreed yet, `&terms=changed`
    // agreed to older words; otherwise agreed. Agreeing here is kept for the page's life.
    const termsAsked = q.get("terms");
    let terms: any = { current: "2026-12-08", agreed: termsAsked !== "needed" && termsAsked !== "changed", agreedAt: "2026-12-01T15:00:00Z", earlier: termsAsked === "changed" ? "2026-11-24" : null, promised: termsAsked !== "needed" && termsAsked !== "changed", needsAgreement: termsAsked === "needed" || termsAsked === "changed" };
    const answers: Record<string, (body?: any, after?: string) => unknown> = {
      terms: () => ({ terms }),
      "agree-terms": (body: any) => { terms = { ...terms, agreed: true, promised: true, needsAgreement: false, earlier: null, agreedAt: new Date().toISOString(), current: body?.version ?? terms.current }; return { terms }; },
      costs: costsAnswer,
      "cost-alert": (body) => { billing = { ...billing, usage: { ...billing.usage, alert: $(body?.cents ?? 0) } }; return {}; },
      status: () => ({ billing, accountPage: "https://platform.example/account/", changesNeedTwoStep: false }),
      cancel: () => { billing = { ...billing, cancelAtPeriodEnd: true, nextPaymentAt: null }; return {}; },
      keep: () => { billing = { ...billing, cancelAtPeriodEnd: false, nextPaymentAt: billing.currentPeriodEnd }; return {}; },
      close: () => {
        if (billing.status === "active") { billing = { ...billing, cancelAtPeriodEnd: true, cancelEndsAt: billing.currentPeriodEnd, nextPaymentAt: null }; return { closed: false, closesAt: billing.currentPeriodEnd }; }
        billing = { ...billing, status: "canceled", access: "closed" }; return { closed: true, closesAt: null };
      },
      pause: (body: any) => { const resumeAt = new Date(Date.now() + Number(body?.months || 1) * 30 * 86_400_000).toISOString(); billing = { ...billing, access: "paused", pauseOffer: undefined, seasonPause: { resumeAt, price: "$1.00", message: body?.message ?? "" } }; return { resumeAt }; },
      resume: () => { billing = { ...billing, access: "open", seasonPause: null, pauseOffer: { months: [1, 2, 3], price: "$1.00", less: "$4.00" } }; return {}; },
      reopen: () => ({ url: "https://checkout.example/card" }),
      upcoming: () => {
        if (billing.cancelAtPeriodEnd || billing.access === "closed") return { bill: null };
        const running = costsKind === "trial" || sample === "trial" ? 0 : 268, helped = q.get("helper") && q.get("helper") !== "trial" ? 231 : 0;
        const beforeTax = 500 + running + helped, tax = usd ? 0 : Math.round(beforeTax * 0.13);
        return { bill: { date: billing.currentPeriodEnd, lines: [{ words: "Colophon plan", amount: $(500).text, kind: "fee", cents: 500 }, ...(running ? [{ words: `Running cost, ${monthYear(1)}`, amount: $(running).text, kind: "running-cost", cents: running }] : []), ...(helped ? [{ words: `Shop helper, ${monthYear(1)}`, amount: $(helped).text, kind: "helper", cents: helped }] : [])],
          subtotal: $(beforeTax).text, discount: "", tax: tax ? $(tax).text : "", total: $(beforeTax + tax).text, cents: { beforeTax, tax } } };
      },
      "payment-methods": () => ({ cards }),
      "payment-methods/primary": (body: any) => { cards = cards.map((c) => ({ ...c, primary: c.id === body?.cardId, backup: c.backup && c.id !== body?.cardId })); billing = { ...billing, card: cards.find((c) => c.primary) }; return {}; },
      "payment-methods/backup": (body: any) => { cards = cards.map((c) => ({ ...c, backup: c.id === body?.cardId })); return {}; },
      "payment-methods/remove": (body: any) => { cards = cards.filter((c) => c.id !== body?.cardId); return {}; },
      card: () => ({}),
      // Three newest first; "Show older bills" has two more.
      invoices: (_body: any, after?: string) => { const many = !!asked.get("busy"), all = Array.from({ length: many ? 12 : 1 }, (_, i) => paperBill(i)); const from = after ? all.findIndex((x) => x.id === after) + 1 : 0, page = all.slice(from, from + 6); return { invoices: page, more: from + 6 < all.length, after: from + 6 < all.length ? page.at(-1)!.id : null }; },
      "bills/send": (body: any) => { details = { ...details, bookkeeper: body?.email }; return { sent: body?.invoiceIds?.length ?? 0, to: body?.email }; },
      details: () => ({ details }),
      "details/save": (body: any) => { details = { ...details, ...body }; return {}; },
      "email-language": (body: any) => { billing = { ...billing, emailLanguage: { choice: body?.language, sends: body?.language === "auto" ? "en" : body?.language } }; return {}; },
      "payment-way": () => ({ view: null }),
      // Refer a shop: `&refer=empty` nobody invited yet, `&refer=all` every step an invited shop can be at, `&refer=down` a failed read.
      referrals: () => {
        const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
        const kind = q.get("refer"), shop = (name: string, invited: number, step: number, state: string, until?: string) => ({ name, invitedAt: day(invited), step, state, ...(until ? { until } : {}) });
        const free = kind !== "empty";
        const total = (free ? 0 : 500) + 268, tax = usd ? 0 : Math.round(total * 0.13);
        return { referrals: {
          link: "https://platform.example/from/test-press", offer: kind === "all" ? { months: 0, amount: $(750).text } : { months: 1, amount: "" }, left: kind === "all" ? $(500).text : "",
          bill: kind === "nobill" ? null : { date: billing.currentPeriodEnd, lines: [{ words: "Colophon plan", amount: $(500).text, kind: "fee" }, ...(free ? [{ words: "Free month, Juniper Tea / Mois gratuit, Juniper Tea", amount: `-${$(500).text}`, kind: "free-month" }] : []), { words: `Running cost, ${monthYear(1)}`, amount: $(268).text, kind: "running-cost" }], subtotal: $(total).text, discount: "", tax: tax ? $(tax).text : "", total: $(total + tax).text },
          shops: kind === "empty" ? [] : kind === "all" ? [shop("", -1, 1, "opened"), shop("Harbour Ceramics", -5, 2, "trial", day(9)), shop("The Very Long Named Second Hand Furniture and Lighting Company", -20, 2, "first-month"), shop("Moss & Fern", -24, 2, "waiting"), shop("Juniper Tea", -74, 3, "paid"), shop("Kestrel Kites", -80, 3, "most"), shop("Low Tide", -400, 1, "left")]
            : [shop("Harbour Ceramics", -5, 2, "trial", day(9)), shop("Juniper Tea", -74, 3, "paid")],
        } };
      },
      "add-on": () => { const now = billing.addOns.bankFeed; billing = { ...billing, addOns: { bankFeed: { ...now, on: !now.on, banks: 0 } } }; return {}; },
    };
    const realFetch = window.fetch.bind(window);
    window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      if (!url.startsWith(HUB)) return realFetch(input as any, init);
      const call = url.slice(HUB.length).split("?")[0], answer = answers[call];
      if (call === "referrals" && asked.get("refer") === "down") return new Response(JSON.stringify({ ok: false, message: "We couldn't read your invites just now. Try again in a minute." }), { status: 502, headers: { "Content-Type": "application/json" } });
      const sent = (() => { try { return JSON.parse(String(init?.body ?? "{}")); } catch { return {}; } })();
      return new Response(JSON.stringify({ ok: true, ...(answer ? (answer(sent, sent.after) as object) : {}) }), { status: 200, headers: { "Content-Type": "application/json" } });
    }) as typeof fetch;
  }
}

// Settings › Billing › Shop helper with a sample (&helper=off, on, full, trial, unpaid or everyone-off). Nothing leaves the page.
{
  const sample = new URLSearchParams(location.search).get("helper");
  if (sample) {
    // Only a shop run by Colophon has the helper, so the sample is one: its AI buttons follow the switch.
    const { shopProfile } = await import("../lib/shopProfile");
    shopProfile.payments = { ...shopProfile.payments, provider: "stripe", mode: "platform" };
    const { shopHelperApi } = await import("../app/admin/shopHelper");
    let helper: any = { ...(sample === "everyone-off" ? { offForAll: true } : {}), available: sample !== "everyone-off", on: sample !== "off", limitCents: 500, usedCents: sample === "full" ? 500 : sample === "trial" ? 18 : 142, currency: "CAD", trial: sample === "trial", trialLimitCents: 100, stopped: sample === "unpaid" ? "unpaid" : "", history: [{ month: "2026-11", billedCents: 231, freeCents: 0 }, { month: "2026-10", billedCents: 40, freeCents: 100 }] };
    shopHelperApi.call = async ({ op: _op, ...change } = {}) => (helper = { ...helper, ...change });
    const { ownAiApi } = await import("../app/admin/shopHelper");
    let ownAis = { address: "https://colophon.example/api/ai/mcp", links: sample === "own" ? [{ id: "ai-1", name: "Claude", by: "owner@example.com", createdAt: "2026-12-20T14:00:00Z", lastUsedAt: "2026-12-22T14:00:00Z", callCount: 14, errorCount: 1, lastTool: "helper.propose" }] : [] };
    ownAiApi.call = async (body) => (ownAis = body.op === "unlink" ? { ...ownAis, links: [] } : ownAis);
    // The helper's chat answers with a sample plan: "code" or "new" for the other kinds, "refund" for words only.
    const { shopActionsApi } = await import("../app/admin/shopHelper");
    const line = (product: string, field: string, label: string, from: unknown, to: unknown) => ({ product, productId: product, variantId: "", field, label, from, to });
    const plan = (summary: string, over: object): any => ({ id: `c${summary.length}`, action: "", summary, status: "proposed", createdAt: "2026-12-22T15:00:00Z", appliedAt: "", undoneAt: "", changes: [], make: null, skipped: [], ...over });
    const sale = () => plan("Put 2 products on sale, 20% off", { changes: [
      line("Cedar and smoke candle", "isOnSale", "On sale", false, true), line("Cedar and smoke candle", "salePrice", "Sale price", null, 19.2), line("Cedar and smoke candle", "saleEndsAt", "Sale ends", null, "2026-12-27"),
      line("Fig leaf candle", "isOnSale", "On sale", false, true), line("Fig leaf candle", "salePrice", "Sale price", null, 17.6), line("Fig leaf candle", "description", "Description", "A soft green candle.", "A soft green candle with fig leaf and a little milk. Poured by hand, forty hours of burning."),
    ] });
    let current = sale();
    let approvalLimits: { maxSalePercent: number | null; maxPriceDropPercent: number | null; maxBatchProducts: number | null } = { maxSalePercent: 25, maxPriceDropPercent: null, maxBatchProducts: 10 };
    let routinePausedUntil = "";
    const routineLastRun = { at: "2026-12-22T09:00:00Z", day: "2026-12-22", done: 1, waiting: 2, news: 0, emailed: true, summaries: ["Filled in search words for 2 products"] };
    // "Get found on Google" works on one made-up shop: the one on Marketing › Search when that page is open.
    const searchShop = (window as any).__searchSample || (await import("./searchSample")).searchSample(false);
    const past = [
      plan("Changed the price of the Press shirt", { id: "p1", status: "done", appliedAt: "2026-12-21T12:00:00Z" }),
      plan("Made the code WINTER10", { id: "p2", status: "undone", appliedAt: "2026-12-18T12:00:00Z" }),
    ];
    shopActionsApi.call = async (body) => {
      await new Promise((done) => setTimeout(done, 600));
      if (sample === "full") throw new Error("This month's limit for the shop helper is used up. It starts again next month, or raise the limit under Settings.");
      if (body.op === "list") return { changes: past };
      if (body.op === "open") {
        const r0 = body.request as any;
        // The buttons under a finished job (helper/nextSteps.ts), filled in as the server does.
        const next = (run: string, tab: string, title: string, button: string, args: object, rows: string[][]) => ({ open: { finish: { run, args, id: `f-${run}-${Math.random()}`, request: {} }, tab, title, button, prefill: {}, rows } }) as any;
        if (r0.action === "product.tell_savers") return next("tellSavers", `products/${r0.product}`, "Tell people it's cheaper now", "Open the product", { id: r0.product, was: r0.was }, [["Product", "Cedar and smoke candle"], ["It was", `$${r0.was}`]]);
        if (r0.action === "social.draft") return next("socialPost", "socialPosts", "Social post", "Open it in Social posts", { bookId: r0.product, caption: r0.words, where: [], sendAt: "" }, [["Shows", "Cedar and smoke candle"], ["Words", r0.words], ["When", "Now"]]);
        if (r0.action === "newsletter.draft") return next("sendNewsletter", "newsletter", "Send this newsletter", "Open it in Newsletter", { subject: r0.subject, body: r0.body, itemIds: r0.products }, [["Subject", r0.subject], ["Words", r0.body]]);
        const r = body.request as any, card = (run: string, title: string, args: object, rows: string[][] = []) => ({ open: { finish: { run, args, id: `f-${run}-${Math.random()}`, request: {} }, tab: "stockroom/expenses", title, button: "Open Expenses and receipts", prefill: {}, rows } }) as any;
        if (r.action === "bill.add") return card("addBill", `Add the bill from ${r.supplier}`, { supplier: r.supplier, amount: r.amount, due: r.due, what: r.what, number: r.number, day: r.bill_day || "", cat: "", currency: "", note: "", file: r.file });
        if (r.action === "expense.receipt") return card("addReceipt", `Put a receipt on "${r.what}"`, { find: { what: r.what, amount: r.amount, day: r.day || "" }, file: r.file });
        if (r.action === "expense.log_several") return card("addExpenses", `Write down ${r.lines.length} costs`, { lines: r.lines });
        return card("addExpense", "Write down a cost", { what: r.what, amount: r.amount, day: r.day || "", cat: "", currency: "", tax: r.tax_paid ?? null, trip: "", big: false, file: r.file }, [["For", r.what], ["Amount", String(r.amount)], ["Day", r.day || "Today"]]);
      }
      if (body.op === "waiting") return { waiting: sample === "own" ? 2 : 1 };
      if ((body.op === "apply" || body.op === "dismiss") && /^a\d/.test(body.id)) return { change: plan("Change 1 product", { status: body.op === "apply" ? "done" : "dismissed" }) };
      const step = (on: string, status: string, over: object) => ({ on, status, note: "", changes: [], make: null, ...over });
      const seen = (id: string, over: object): any => ({ type: "change", id, summary: "", asked: "", by: "owner@example.com", approvedBy: "", undoneBy: "", model: "deepseek-ai/deepseek-v4.1-flash-maas", secondOpinion: false, createdAt: "2026-12-22T15:00:00Z", approvedAt: "", undoneAt: "", status: "done", changes: [], make: null, skipped: [], ...over });
      if (body.op === "activity") {
        const all = body.before ? [seen("a9", { summary: "Add the draft product “Linen tea towel”", asked: "Add a linen tea towel for $14", createdAt: "2026-11-30T15:00:00Z", approvedBy: "owner@example.com", approvedAt: "2026-11-30T15:01:00Z", make: { type: "product", data: { title: "Linen tea towel", retailPrice: 14, stockLevel: 0 } } })] : [
          ...(sample === "own" ? [seen("a0", { summary: "Change 2 products", by: "Claude", outside: true, model: "", createdAt: "2026-12-22T15:10:00Z", status: "proposed", changes: [line("Round bud vase", "stockLevel", "Stock", 1, 13), line("Fig leaf candle", "retailPrice", "Price", 22, 24)] })] : []),
          seen("a1", { summary: "Change 1 product", asked: "Put the press shirt up to $34", by: "sam@example.com", status: "proposed", changes: [line("Press shirt", "retailPrice", "Price", 30, 34)] }),
          seen("a2", { summary: "Put 2 products on sale, 20% off", asked: "Both candles 20% off until Sunday, please", model: "gemini-3.1-flash-lite", secondOpinion: true, createdAt: "2026-12-21T16:20:00Z", approvedBy: "owner@example.com", approvedAt: "2026-12-21T16:22:00Z", changes: sale().changes.slice(0, 5) }),
          seen("a3", { type: "job", summary: "Holiday prices", asked: "Fig candle to $25 now and back to $22 on January 4", status: "needs-you", createdAt: "2026-12-20T14:00:00Z", approvedBy: "owner@example.com", approvedAt: "2026-12-20T14:01:00Z", steps: [step("2026-12-20", "needs-you", { summary: "Change 1 product", note: "This product changed since you said yes.", changes: [line("Fig leaf candle", "retailPrice", "Price", 22, 25)] }), step("2027-01-04", "waiting", { summary: "Change 1 product", changes: [line("Fig leaf candle", "retailPrice", "Price", 25, 22)] })] }),
          seen("a5", { summary: "End the sale on 1 product", routine: "below-cost", by: "Shop helper, on its own", model: "", createdAt: "2026-12-19T12:00:00Z", approvedBy: "Shop helper, on its own", approvedAt: "2026-12-19T12:00:00Z", changes: [line("Studio mug", "isOnSale", "On sale", true, false)] }),
          seen("a4", { summary: "Make the code WINTER10", asked: "Make a code for 10% off", status: "undone", createdAt: "2026-12-18T12:00:00Z", approvedBy: "owner@example.com", approvedAt: "2026-12-18T12:01:00Z", undoneBy: "sam@example.com", undoneAt: "2026-12-19T09:30:00Z", make: { type: "discount", data: { code: "WINTER10", type: "percentage", value: 10 } } }),
        ];
        const f = body.filter || "all";
        const q = (body.search || "").trim().toLowerCase();
        const filtered = all.filter((item) => {
          if (f === "waiting" && item.status !== "proposed" && item.status !== "needs-you") return false;
          if (f === "done" && item.status !== "done" && item.status !== "partly") return false;
          if (f === "outside" && !item.outside) return false;
          if (f === "routine" && !item.routine) return false;
          if (f === "job" && item.type !== "job") return false;
          if (q && ![item.summary, item.asked].some((v) => String(v || "").toLowerCase().includes(q))) return false;
          return true;
        });
        return { more: body.before ? "" : "2026-12-01T00:00:00Z", activity: filtered, items: filtered };
      }
      if (body.op === "approvals" || body.op === "approvalSet") {
        if (body.op === "approvalSet" && body.limits) approvalLimits = { ...approvalLimits, ...body.limits };
        return { owner: true, limits: approvalLimits, approvals: [["price", "Prices"], ["sale", "Sales"], ["code", "Discount codes"], ["stock", "Stock counts"], ["words", "Names, descriptions and search words"], ["draft", "New product drafts"]].map(([id, title]) => ({ id, title, who: (body.op === "approvalSet" && body.who?.[id]) || (id === "price" ? "owner" : "team") })) as any };
      }
      const jobOf = (status: string, steps: string[]): any => ({ id: "j1", title: "Holiday sale", status, createdAt: "2026-12-22T15:00:00Z", steps: [
        step("2026-12-22", steps[0], { summary: "Put 1 product on sale, 20% off", changes: [line("Fig leaf candle", "isOnSale", "On sale", false, true), line("Fig leaf candle", "salePrice", "Sale price", null, 17.6)] }),
        step("2026-12-27", steps[1], { summary: "End the sale on 1 product", changes: [line("Fig leaf candle", "isOnSale", "On sale", true, false)] }),
      ] });
      const rule = (id: string, text: string, kind: "never_sale" | "keep_stock" | "note" = "never_sale") => ({ id, kind, text, productId: id });
      if (body.op === "rules") return { rules: [rule("r1", "Never put Gift set on sale"), rule("r2", "Keep at least 10 of Round bud vase", "keep_stock"), rule("r3", "No exclamation marks", "note")] };
      if (body.op === "ruleAdd") return { rules: [rule("r1", "Never put Gift set on sale")] };
      if (body.op === "ruleRemove") return { rules: [] };
      if (body.op === "routines" || body.op === "routineSet") {
        if (body.op === "routineSet" && body.pausedUntil !== undefined) routinePausedUntil = body.pausedUntil || "";
        return {
          pausedUntil: routinePausedUntil,
          lastRun: routineLastRun,
          routines: {
            email: false,
            pausedUntil: routinePausedUntil,
            lastRun: routineLastRun,
            jobs: [
              { id: "search-look", title: "Write better words for Google, once a week", level: "ask" as const, yeses: 4, needed: 10, mayDo: false },
              { id: "search-words", title: "Fill in missing search words", level: "do" as const, yeses: 12, needed: 10, mayDo: true, lastRun: { at: "2026-12-22T09:00:00Z", day: "2026-12-22", status: "done", summary: "Filled in search words for 2 products" } },
              { id: "slow-stock", title: "Put products that aren't selling on sale", level: "ask" as const, yeses: 3, needed: 10, mayDo: false },
              { id: "below-cost", title: "End sales that price a product below cost", level: "ask" as const, yeses: 2, needed: 10, mayDo: false },
              { id: "broken-links", title: "Forward broken links to the right page", level: "ask" as const, yeses: 1, needed: 10, mayDo: false },
              { id: "expired-codes", title: "Turn off expired discount codes", level: "ask" as const, yeses: 5, needed: 10, mayDo: false },
            ],
          },
        };
      }
      if (body.op === "routinePreview") return {
        pausedUntil: routinePausedUntil,
        budgetLeft: 18,
        wouldDo: routinePausedUntil ? [] : [{ id: "search-words", routine: "search-words", title: "Fill in missing search words", why: "2 products have no search description.", summary: "Fill in search words for 2 products", changes: 2 }],
        wouldAsk: [{ id: "expired-codes", routine: "expired-codes", title: "1 expired discount code is still on", why: "OLD10 ended on 2026-12-01." }],
      };
      if (body.op === "jobs") return { jobs: sample === "job" ? [jobOf("running", ["done", "waiting"])] : [] };
      if (body.op === "jobApply") return { job: jobOf("running", ["done", "waiting"]) };
      if (body.op === "jobStop") return { job: jobOf("stopped", ["done", "stopped"]) };
      if (body.op === "jobUndo") return { job: jobOf("undone", ["undone", "stopped"]) };
      if (body.op === "jobDismiss") return { job: jobOf("dismissed", ["waiting", "waiting"]) };
      if (body.op === "jobStepRetry") return { job: jobOf("running", ["done", "waiting"]) };
      if (body.op === "jobStepSkip") return { job: jobOf("done", ["done", "skipped"]) };
      if (body.op === "jobStepMove") return { job: jobOf("running", ["done", "waiting"]) };
      if (body.op === "notices" && sample === "news") return { items: [
        { id: "refunds", title: "Refunds are up", why: "6 this week, usually about 1.", tab: "orders" },
        { id: "below-cost", title: "Studio mug sells for less than it cost", why: "It sells for $25.60 and cost you $27.", prepare: {}, prepareLabel: "See ending the sale" },
        { id: "goal-1-w2", title: "Clear out the tea towels", why: "31 left of 42, behind where it should be. 23 days to go.", prepare: { action: "sale.start" }, prepareLabel: "See a 30% sale" },
        { id: "result-1", title: "The sale on Fig leaf candle: 14 sold, against 5 before", why: "Two weeks each side. $246.40 came in, against $110.", done: true },
      ] };
      // Six at once, to see the first few and the rest behind "3 more" (`&helper=busy`).
      if (body.op === "notices" && sample === "busy") return { items: [
        { id: "bank-1", title: "Answer the bank in 2 days", why: "A payment on order LM-1042 is in question. The last day to answer is December 27.", tab: "orders" },
        { id: "repeat-card-1", title: "2 repeat deliveries stopped by a refused card", why: "We've asked them for a new card. You can see who, and write to them yourself.", tab: "repeats" },
        { id: "launch-stock-1", title: "Speckled bowl goes on sale in 3 days, with none in stock", why: "Count your copies in, or it opens sold out.", tab: "catalog" },
        { id: "trade-1", title: "1 shop asks for trade prices", why: "They can't order until you say yes.", tab: "trade" },
        { id: "wanted-1", title: "14 people are waiting for Round bud vase", why: "And for Linen napkins (3). We email them the moment it's back.", tab: "reorder" },
        { id: "no-results-1", title: "People searched your shop and found nothing", why: "“teapot” 6 times, “gift set” 4 times this week.", tab: "analytics" },
      ] };
      if (body.op === "notices" && sample === "search") return { items: [
        { id: "search-result-1", title: "New Google words on 4 pages: opened 61 times, against 38 before", why: "Four weeks each side, from Google. The new words are staying.", done: true },
        { id: "search-result-2", title: "New Google words for Linen napkins: opened 9 times, against 22 before", why: "Four weeks each side, from Google. It did better with the old words, though the season can play a part.", prepare: { action: "search.back" }, prepareLabel: "Put the old words back" },
        { id: "search-2026-12-21", title: "5 things to do for Google", why: "Your home page still has its starting words on Google.", report: "search" as const, prepareLabel: "See them" },
      ] };
      if (body.op === "notices") return { items: [
        { id: "orders", title: "2 orders to ship", why: "The oldest is from yesterday.", tab: "orders" },
        { id: "stock", title: "Round bud vase: 1 left", why: "You sold 4 this month.", prepare: { kind: "sample" }, prepareLabel: "Set the new count" },
        { id: "week", title: "Your week", why: "What sold, what stalled and what to do next.", report: "week" as const, prepareLabel: "Read it" },
      ] };
      // "Which links lead nowhere?": three with a page close enough, one without. `&missed=none` when there are none.
      if (body.op === "missed") return { missed: new URLSearchParams(location.search).get("missed") === "none" ? [] : [
        { path: "/books/nesting-bowl-set", times: 14, last: "2026-12-22T15:00:00Z", from: "pinterest.com" },
        { path: "/books/speckled-plate", times: 6, last: "2026-12-21T15:00:00Z", from: "own" },
        { path: "/pages/wedding-list", times: 3, last: "2026-12-20T15:00:00Z" },
      ] };
      if (body.op === "forward") return { open: { tab: "settings/general", title: body.items.length === 1 ? "Send this address to the right page" : `Send ${body.items.length} addresses to the right pages`, button: "Open Your shop",
        rows: body.items.map((i) => [i.from, i.to]), finish: { run: "addRedirects", args: { items: body.items }, id: "f-addRedirects", request: {} } } as any };
      if (body.op === "propose" && (body.request as any)?.action === "search.intros") return { change: (current = plan("Write introductions for your collections", { changes: (body.request as any).items.map((i: any) => ({ ...line(searchShop.settings.collections.find((c: any) => c.id === i.id)?.name || i.id, "introduction", "Introduction", "", i.description), pick: `collection:${i.id}:introduction` })) })) };
      if (body.op === "propose" && (body.request as any)?.action === "search.words") return { change: (current = (await import("./searchSample")).searchWordsChange(searchShop, (body.request as any).items) as any) };
      if (body.op === "propose" && (body.request as any)?.action === "photo.describe") return { change: (current = (await import("./searchSample")).photoWordsChange(searchShop, (body.request as any).items) as any) };
      if (body.op === "propose" && (body.request as any)?.action === "sale.start") return { change: (current = plan("Put 2 products on sale at 30% off", { changes: [line("Linen tea towel", "salePrice", "Sale price", null, 9.8), line("Winter print, A3", "salePrice", "Sale price", null, 31.5)] })) };
      if (body.op === "propose" && (body.request as any)?.action === "product.update") return { change: (current = plan("Change the Google words of 2 products", { changes: [
        line("Round bud vase", "metaTitle", "Search title", "", "Round bud vase in hand-thrown terracotta"), line("Round bud vase", "metaDescription", "Search description", "", "A small terracotta vase with a narrow neck, thrown by hand for a stem or two of dried grass or a single flower."),
        line("Studio mug", "metaDescription", "Search description", "", "A stoneware mug that holds a proper cup of tea, glazed in moss or sand and fired twice so it stands up to every day."),
      ] })) };
      if (body.op === "propose" && (body.request as any)?.action === "site.products") return { change: (current = plan(`Show “${(body.request as any).title}” on the home page`, { action: "site.products", changes: [{ ...line("Home page", "home", "New row of products", null, ""), path: "settings/website", show: { from: "Not there", to: `${(body.request as any).title}: Cedar and smoke candle` } }] })) };
      if (body.op === "propose" && (body.request as any)?.action === "site.announcement") return { change: (current = plan("Set the announcement bar", { action: "site.announcement", changes: [{ ...line("Announcement bar", "bar", "It says", null, ""), path: "settings/website", show: { from: "Nothing", to: (body.request as any).words } }] })) };
      if (body.op === "propose") return { change: (current = plan("Set the stock of Round bud vase to 13", { changes: [line("Round bud vase", "stockLevel", "Stock", 1, 13)] })) };
      if (body.op === "finishStart" || body.op === "finishEnd") return {};
      if (body.op === "skip") return {};
      if (body.op === "miss") return {};
      if (body.op === "ask") {
        // A lower price, with what usually comes next once it is made.
        if (/candle.* to .?18/i.test(body.words)) return { change: (current = plan("Change 1 product", { action: "product.update", changes: [{ ...line("Cedar and smoke candle", "retailPrice", "Price", 24, 18), productId: "c" }] })) };
        if (/compare/i.test(body.words)) return { say: "The mug keeps the most of its price.\n| Product | Price | Costs you | Kept |\n| --- | --- | --- | --- |\n| Studio mug | $38.00 | $11.20 | $26.80 |\n| Round bud vase | $32.00 | $12.40 | $19.60 |\n| Linen tea towel | $14.00 | $6.10 | $7.90 |", looked: ["your prices and what each one costs you"] };
        if (/wrap/i.test(body.words)) return { say: "Wrap a vase in three layers, with the neck packed first.\n1. Fill the neck with crumpled paper.\n2. Roll it twice in bubble wrap and tape the seam.\n3. Leave a hand’s width of paper on every side of the box.\nWrite Fragile on two sides.", looked: ["your packing notes"] };
        if (/break/i.test(body.words)) throw new Error("I couldn’t reach your shop’s records just now.");
        if (/best sell/i.test(body.words)) return { say: "Your best sellers in the last 30 days:\nStoneware mug: 42 sold\nBeeswax candle, set of two: 31 sold\nTea towel: 18 sold\nBotanical print: 9 sold\nPress shirt: 4 sold\nThe mugs are close to running out.", looked: ["sales, last 30 days"] };
        if (/how did november/i.test(body.words)) return { say: "November was your best month since June.\nSales: $1,284\nOrders: 31\nMore than October: $212, up 19.8%", looked: ["sales, November 2026 and October 2026"] };
        if (/november/i.test(body.words)) return { say: "November came to $1,284 from 31 orders. That is $212 more than October, up 19.8%.", looked: ["sales, November 2026 and October 2026"] };
        if (/clear out/i.test(body.words)) return { job: { ...jobOf("proposed", ["waiting", "waiting"]), title: "Clear out the tea towels", goal: { aim: "None left", by: "2027-01-31", start: 42, active: false }, steps: [
          step("2026-12-22", "waiting", { summary: "Put 1 product on sale, 15% off", changes: [line("Linen tea towel", "isOnSale", "On sale", false, true), line("Linen tea towel", "salePrice", "Sale price", null, 11.9)] }),
          step("2027-01-11", "waiting", { summary: "Put 1 product on sale, 30% off", changes: [line("Linen tea towel", "salePrice", "Sale price", 11.9, 9.8)] }),
        ] } };
        // The other parts of the shop: one entry in a list, new sizes, a page to finish, a draft.
        const at = (product: string, label: string, from: string | null, to: string, show?: { from: string; to: string }): any => ({ product, productId: "", variantId: "", field: label, label, path: "settings/website", from, to, ...(show ? { show } : {}) });
        if (/delete the coll/i.test(body.words)) return { open: { tab: "collections", title: "Delete Gifts under $40", button: "Open the collection", hint: "Delete is at the bottom of its page. The products in it stay.", prefill: { collection: { id: "col-gifts" } }, rows: [["To delete", "Gifts under $40"]] } } as never;
        if (/collection/i.test(body.words)) return { change: (current = plan("Make the collection “Quiet evenings”", { changes: [at("Collection: Quiet evenings", "New collection", null, "", { from: "Not there", to: "Cedar and smoke candle, Fig leaf candle and Round bud vase" })] })) };
        if (/large/i.test(body.words)) return { change: (current = plan("Add Large to Press shirt", { changes: [at("Press shirt", "Size", "", "", { from: "Small, Medium", to: "Small, Medium, Large" }), at("Press shirt", "New: Large", null, "", { from: "Not there", to: "$34, 12 in stock" })] })) };
        if (/newsletter/i.test(body.words)) return { open: { finish: { run: "sendNewsletter", args: { subject: "Two candles for long evenings", body: "", itemIds: [] }, id: "f-sendNewsletter", request: {} }, tab: "newsletter", title: "Send this newsletter", button: "Open it in Newsletter", hint: "Nothing is sent until you press Send there.", prefill: { newsletter: { subject: "Two candles for long evenings", body: "The evenings are long, so we poured two candles for them.\n\nCedar and smoke is a fire going out. Fig leaf is a green morning.", productIds: [] } }, rows: [["Subject", "Two candles for long evenings"], ["Words", "The evenings are long, so we poured two candles for them.\n\nCedar and smoke is a fire going out. Fig leaf is a green morning."], ["Shows", "Cedar and smoke candle and Fig leaf candle"]] } as never };
        if (/blog/i.test(body.words)) return { change: (current = plan("Draft the blog post “How a mug is made”", { make: { type: "post", data: { title: "How a mug is made" }, rows: [["Title", "How a mug is made"], ["Words", "Every mug starts as four hundred grams of clay.\n\nIt is thrown, dried for a week, and fired twice."], ["On your website", "Not until you publish it"]] } })) };
        if (/refund/i.test(body.words)) return { open: { finish: { run: "refund", args: { orderId: "o3", amount: 12.5, reason: "Other: Arrived chipped" }, id: "f-refund", request: {} }, tab: "orders/o3", title: "Refund on order FIXTURE-3", button: "Open the refund", hint: "Nothing is given back until you press Refund there.", prefill: { "order-o3": { refund: { amount: "12.50", reason: "Other", other: "Arrived chipped" } } }, rows: [["Order", "FIXTURE-3"], ["Paid", "$50"], ["Give back", "$12.50"], ["Reason", "Arrived chipped"]] } as never };
        if (/approve/i.test(body.words)) { const wait = (await reviewQueueData.load(null as any)).pending; return { open: { finish: { run: "decideReviews", args: { to: "approved", reviews: wait.map((r) => ({ id: r.id, was: "pending" })) }, id: "f-decideReviews", request: {} }, tab: "reviews", title: `Show ${wait.length} reviews`, button: "Open Reviews", rows: [["On", "Salt Hours"]], prefill: {} } } as any; }
        if (/gift/i.test(body.words)) return { open: { finish: { run: "makeGiftCard", args: { amountMinor: 5000, email: "sam@example.com", name: "Sam", message: "Happy birthday", expiresOn: "" }, id: "f-makeGiftCard", request: {} }, tab: "giftCards", title: "Make a gift card for $50", button: "Open Gift cards", rows: [["Message", "Happy birthday"], ["Good until", "It's used up"]], prefill: {} } } as any;
        // Step 12: who the customers are, one order, visitors, reviews, what is missing or left to do, a way to sell, a share.
        if (/^show me /i.test(body.words)) {
          const card = (run: string, tab: string, title: string, button: string, args: object, rows: string[][] = []) => ({ open: { finish: { run, args, id: `f-${run}`, request: {} }, tab, title, button, prefill: {}, rows } }) as any;
          if (/customers/i.test(body.words)) return card("showCustomers", "customers", "Your best customers", "Open Customers", { about: "best" });
          if (/order/i.test(body.words)) return card("showOrder", "orders/o1", "Order FIXTURE-1", "Open the order", { orderId: "o1" });
          if (/visitors/i.test(body.words)) return card("showVisitors", "analytics", "Your visitors, the last 30 days", "Open Analytics", { period: "30d" });
          if (/reviews/i.test(body.words)) { const wait = (await reviewQueueData.load(null as any)).pending; return card("showReviews", "reviews", "What your customers say", "Open Reviews", { reviews: wait.map((r) => r.id) }, [["Reviews", String(wait.length)], ["Stars", "4.5 out of 5"]]); }
          if (/missing/i.test(body.words)) return card("showGaps", "catalog", "What your products still need", "Open Products", { what: "anything" });
          if (/left/i.test(body.words)) return card("showLeft", "overview", "Before your shop can open", "Open Home", {});
          if (/events/i.test(body.words)) return card("switchWay", "settings/general", "Switch on events & tickets", "Open Your shop", { way: "events", on: true }, [["What it does", "Sell tickets to readings, launches and workshops"]]);
        }
        if (/^(move|call off) /i.test(body.words)) {
          const from = new Date().toISOString(), b = (await bookingsData.range(from, "9999")).filter((x) => x.status === "confirmed").sort((x, y) => x.start.localeCompare(y.start))[0], to = new Date(Date.parse(b.start) + 86_400_000).toISOString();
          const say = (iso: string) => new Date(iso).toLocaleString("en-CA", { weekday: "long", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
          const which = { id: b.id, start: b.start, was: b.status }, off = /^call off/i.test(body.words), paid = cardTaken(b);
          const finish = off ? { run: "cancelVisit", args: { ...which, refundMinor: paid, paidMinor: paid, later: false, tell: true } } : { run: "moveVisit", args: { ...which, to, staffId: null, wasStaff: b.staffId || "", tell: true } };
          return { open: { finish: { ...finish, id: `f-${finish.run}`, request: {} }, tab: "bookings", title: `${off ? "Cancel" : "Move"} ${b.serviceName} on ${say(b.start)}`, button: "Open the calendar", prefill: {}, rows: off ? [["Paid by card", paid ? `$${(paid / 100).toFixed(2)}` : "Nothing"]] : [["Now", say(b.start)], ["After", say(to)]] } } as any;
        }
        // Step 7: the stockroom, on whatever shelf the page's other samples set up (its first product and stockist).
        if (/stockist|invoice|came in|supplier/i.test(body.words)) {
          const { buildStockists } = await import("../app/admin/stockroom/stockists"), records = await stockroomApi.load(), shop = buildStockists(records).stockists[0]?.name || "Corner Books", product = String(records.books[0]?.title || "Mug");
          const card = (run: string, tab: string, title: string, button: string, args: object, rows: string[][] = []) => ({ open: { finish: { run, args, id: `f-${run}`, request: {} }, tab: `stockroom/${tab}`, title, button, prefill: {}, rows } }) as any;
          if (/owe/i.test(body.words)) return card("showStockists", "consignment", "How your stockists stand", "Open Stockists", { stockist: "" });
          if (/overdue/i.test(body.words)) return card("showInvoices", "invoices", "Overdue invoices", "Open Invoices", { list: "overdue", who: "", number: "" });
          if (/invoice/i.test(body.words)) return card("makeInvoice", "invoices", `Invoice ${shop}`, "Open Invoices", { stockist: shop, person: null, lines: [{ qty: 3, what: product, price: null }, { qty: 1, what: "Gift wrap", price: 5 }], unpaid: false, due: "2027-01-15", discount: null, tax: 5, note: "", send: false }, [["Due", "January 15, 2027"]]);
          if (/supplier/i.test(body.words)) return card("sendSupplierOrder", "stock", "Order from Kiln Co", "Open Reorder", { supplier: "Kiln Co", email: "kiln@example.com", lines: [{ qty: 30, what: product, price: 6 }], dueBy: "", note: "", send: true });
          return card("addStock", "dashboard", `Add 12 of ${product} to your stock`, "Open Stock and sales", { product, qty: 12, size: "" });
        }
        // Step 9: settings, on the page's own sample shop.
        if (/shipping|gst|open my shop|pause|review email|shipped email|pick up|which emails/i.test(body.words)) {
          const card = (run: string, tab: string, title: string, button: string, args: object) => ({ open: { finish: { run, args, id: `f-${run}`, request: {} }, tab: `settings/${tab}`, title, button, prefill: {}, rows: [] } }) as any;
          const canada = { said: "Canada", place: { country: "CA", name: "Canada" } };
          if (/what does shipping/i.test(body.words)) return card("showShipping", "shipping/profiles", "How you ship", "Open Shipping", { at: null });
          if (/shipping/i.test(body.words)) return card("changeRate", "shipping/profiles", "Change shipping to Canada", "Open Shipping", { group: "", at: canada, rate: "", set: { base: 12 } });
          if (/gst/i.test(body.words)) return card("taxSetup", "taxes", "Change how you charge sales tax", "Open Sales tax", { set: { registered: true, businessNumber: "123456789RT0001", frequency: "quarterly", addProvinces: ["BC"] } });
          if (/pause/i.test(body.words)) return card("shopDoors", "general", "Pause your checkout", "Open Your shop", { to: "paused", message: "We are moving. Back on Monday." });
          if (/open my/i.test(body.words)) return card("shopDoors", "general", "Open your shop", "Open Your shop", { to: "open", message: "" });
          if (/review/i.test(body.words)) return card("emailSwitch", "notifications", "Send the email “Ask for a review”", "Open Emails", { email: "review_request", on: true });
          if (/which/i.test(body.words)) return card("showEmails", "notifications", "The emails your shop sends", "Open Emails", { email: "" });
          if (/pick/i.test(body.words)) return card("setPickup", "shipping/local", "Change pick-up", "Open Shipping", { spot: "", add: false, set: { enabled: true, hours: "Fridays 3 to 6" }, address: { street: "12 Lane Street", city: "Toronto", state: "ON", zip: "M6G 3H1" } });
          return card("emailWords", "notifications", "Change the words of “Shipped”", "Open Emails", { email: "shipping_confirmation", fr: false, usual: false, set: { subject: "On its way, [customer name]", body: "Hello [customer name],\n\nYour order [order number] left the studio today. You can follow it here: [tracking link]" } });
        }
        if (/fill in/i.test(body.words)) { const event = /event/i.test(body.words), words = event ? "a workshop called Marbling night on February 12 at 18:30, 12 places, $45" : "20% off with the code WINTER20";
          return { open: { tab: event ? "events" : "discounts", title: `Fill it in on ${event ? "Events" : "Discounts"}`, button: `Open ${event ? "Events" : "Discounts"} and fill it in`, hint: "You watch, check it, and press Save yourself.", rows: [["I'll put in", words]], work: { page: event ? "Events" : "Discounts", words, people: event } } } as any; }
        if (/download/i.test(body.words)) { const what = /pack/i.test(body.words) ? "tax_pack" : /customer/i.test(body.words) ? "customers" : /ledger/i.test(body.words) ? "ledger" : "orders", year = what === "tax_pack" || what === "ledger" ? "2026" : "";
          return { open: { finish: { run: "downloadFile", args: { what, period: year }, id: "f-downloadFile", request: {} }, tab: "stockroom/bkreports", title: `Download your ${what.replace("_", " ")}${year ? `, ${year}` : ""}`, button: "Open Reports", prefill: {}, rows: [] } } as any; }
        // Step 8: the books. What to show is the page's own sample year, bills and repeating costs.
        if (/spent|profit|cash|bill|tape|repeat/i.test(body.words)) {
          const card = (run: string, tab: string, title: string, button: string, args: object, rows: string[][] = []) => ({ open: { finish: { run, args, id: `f-${run}`, request: {} }, tab: `stockroom/${tab}`, title, button, prefill: {}, rows } }) as any;
          const seen = (about: string, title: string, tab: string, button: string) => card("showMoney", tab, title, button, { about, period: "2026", words: "", cat: "" });
          if (/profit/i.test(body.words)) return seen("year", "How your shop is doing, 2026", "books", "Open Tax & Bookkeeping");
          if (/spent/i.test(body.words)) return seen("costs", "What you spent, 2026", "expenses", "Open Expenses and receipts");
          if (/cash/i.test(body.words)) return seen("ahead", "The next 90 days", "bkreports", "Open Reports");
          if (/paid/i.test(body.words)) { const { billList } = await import("../app/admin/stockroom/bills"), b = billList((await stockroomApi.load()).taxCenter as any).find((x) => x.status === "open")!; return card("billPaid", "expenses", `You paid the bill from ${b.supplier}`, "Open Expenses and receipts", { who: b.supplier, number: b.ref, day: "" }); }
          if (/bill/i.test(body.words)) return seen("due", "Who owes you, and what you have to pay", "books", "Open Tax & Bookkeeping");
          if (/repeat/i.test(body.words)) return card("addRepeatCost", "expenses", "Add Studio rent as a repeating cost", "Open Expenses and receipts", { what: "Studio rent", amount: 400, every: "monthly", first: "2026-11-01", last: "", who: "", cat: "", currency: "" }, [["Amount", "400.00"], ["How often", "Every month"], ["First one", "November 1, 2026"]]);
          return card("addExpense", "expenses", "Write down a cost", "Open Expenses and receipts", { what: "Packing tape", amount: 8.5, day: "", cat: "Packaging Materials", currency: "", tax: 1, trip: "", big: false }, [["For", "Packing tape"], ["Amount", "8.50"], ["Day", "December 23, 2026"], ["Kind", "Packaging Materials"]]);
        }
        if (/hold/i.test(body.words)) return { open: { finish: { run: "holdOrder", args: { orderId: "o1", reason: "Until Friday" }, id: "f-holdOrder", request: {} }, tab: "orders/o1", title: "Put order FIXTURE-1 on hold", button: "Open the order", rows: [["Order", "FIXTURE-1"], ["Why", "Until Friday"]], prefill: {} } } as any;
        if (/^send/i.test(body.words)) return { open: { finish: { run: "send", args: { orderId: "o1", tracking: "7023210039414604", carrier: "Canada Post" }, id: "f-send", request: {} }, tab: "orders/o1", title: "Send order FIXTURE-1", button: "Open the order", hint: "The customer is told when you mark it sent there.", prefill: { "order-o1": { send: { tracking: "7023210039414604", carrier: "Canada Post" } } }, rows: [["Order", "FIXTURE-1"], ["Pack", "Salt Hours"], ["Carrier", "Canada Post"], ["Tracking number", "7023210039414604"]] } as never };
        if (/expense/i.test(body.words)) return { open: { tab: "stockroom/expenses", title: "New expense", button: "Open it in Expenses", hint: "It's saved when you press Add expense there.", prefill: { expense: { desc: "Glaze and kiln wash", cat: "Other", amount: "86.40", date: "2026-12-22" } }, rows: [["For", "Glaze and kiln wash"], ["Amount", "$86.40"], ["Day", "December 22"]] } as never };
        if (/publish/i.test(body.words)) return { open: { tab: "studio/pages", title: "Publish Studio news", button: "Open the post", hint: "It's on your website once you publish it there.", prefill: { post: { id: "p1" } }, rows: [["Post", "Studio news"]] } } as never;
        if (/delete/i.test(body.words)) return { open: { finish: { run: "deleteProduct", args: { id: "b1" }, id: "f-deleteProduct", request: {} }, tab: "catalog", title: "Delete Salt Hours", button: "Find it in Products", hint: "Choose Delete in its menu there.", prefill: { products: { find: "Salt" } }, rows: [["To delete", "Salt Hours"]] } } as never;
        if (/count/i.test(body.words)) return { open: { tab: "inventory", title: "Count your stock", button: "Start the count", hint: "Nothing changes until you press Finish count there.", prefill: { count: { start: true } }, rows: [] } as never };
        if (/closed? /i.test(body.words)) return { change: (current = plan("Close bookings on January 2", { changes: [at("Bookings", "January 2", null, "", { from: "Open, 10:00 to 17:00", to: "Closed" })] })) };
        if (/away/i.test(body.words)) return { change: (current = plan("Set the announcement bar", { action: "site.announcement", changes: [at("Announcement bar", "Words", "Free shipping over $80", "We're away until January 5. Orders go out on the 6th."), at("Announcement bar", "Shown until", null, "2027-01-05", { from: "Always", to: "January 5" })] })) };
        if (/top of/i.test(body.words)) return { change: (current = plan("Move “Winter prints” on the home page", { action: "site.move", changes: [at("Home page", "Order", "", "", { from: "Welcome, New in the shop, Winter prints, From the journal", to: "Winter prints, Welcome, New in the shop, From the journal" })] })) };
        if (/valentine/i.test(body.words)) return { job: { ...jobOf("proposed", ["waiting", "waiting"]), title: "Ready for Valentine's Day", steps: [
          step("2026-12-22", "waiting", { summary: "Make the collection “For someone you love”", changes: [at("Collection: For someone you love", "New collection", null, "", { from: "Not there", to: "Cedar and smoke candle, Fig leaf candle and Round bud vase" })] }),
          step("2027-02-01", "waiting", { summary: "Set the announcement bar", changes: [at("Announcement bar", "Words", "Free shipping over $80", "Order by February 9 to have it for Valentine's Day.")] }),
          step("2027-02-01", "waiting", { summary: "Make the code LOVE10, 10% off", make: { type: "discount", data: { code: "LOVE10", type: "percentage", value: 10, expiryDate: "2027-02-14" } } }),
        ] }, finish: [
          { tab: "newsletter", title: "Send this newsletter", button: "Open it in Newsletter", hint: "Nothing is sent until you press Send there.", prefill: { newsletter: { subject: "Three small things for February 14", body: "We put together three things that say it well.", productIds: [] } }, rows: [["Subject", "Three small things for February 14"], ["Words", "We put together three things that say it well."]] },
        ] } as never;
        if (/never|remember/i.test(body.words)) return { remember: [{ kind: "never_sale" as const, productId: "set", text: "Never put Gift set on sale" }] };
        if (/holiday/i.test(body.words)) return { job: jobOf("proposed", ["waiting", "waiting"]) };
        current = /code/i.test(body.words) ? plan("Make the code TEN, 10% off", { make: { type: "discount", data: { code: "TEN", type: "percentage", value: 10, expiryDate: "2026-12-26" } } }) : sale();
        return { change: current };
      }
      if (body.op === "apply" && current.action === "search.words") { const own = new Map(((body as any).picks || []).map((k: any) => [k.key, k])); const n = new Set([...own.keys()].map((k: any) => k.slice(0, k.lastIndexOf(":")))).size; return { change: (current = { ...current, status: "done", appliedAt: new Date().toISOString(), summary: `Change what Google shows for ${n} pages`, changes: current.changes.filter((l: any) => own.has(l.key)).map((l: any) => ({ ...l, to: (own.get(l.key) as any).to ?? l.to })) }) }; }
      if (body.op === "apply") return { change: (current = { ...current, status: "done" }) };
      if (body.op === "undo") return { change: { ...(past.find((c) => c.id === body.id) || current), status: "undone" } };
      return { change: { ...current, status: "dismissed" } };
    };
    // What the chat reads and writes besides the helper: samples, kept in memory.
    const { helperData } = await import("../app/admin/helper/data");
    helperData.products = async () => [
      { id: "v", title: "Round bud vase", trackInventory: true, stockLevel: 1 },
      { id: "m", title: "Studio mug", trackInventory: true, variants: [{ id: "moss", name: "Moss", stockLevel: 6 }, { id: "sand", name: "Sand", stockLevel: 9 }] },
      ...[["c", "Cedar and smoke candle"], ["t", "Linen tea towel"], ["p", "Winter print, A3"]].map(([id, title]) => ({ id, title, status: "published", photoUrl: `https://photos.example/${id}.jpg` })),
    ];
    // Their photos, as the lists in an answer show them.
    { const all = (adminApi as any).getAllBooks, pics = { v: "home/bowls", m: "home/mug", c: "home/candle-tins", t: "home/towels", p: "books/rose-print" } as Record<string, string>;
      (adminApi as any).getAllBooks = async (...a: any[]) => [...((await all?.(...a)) || []), ...(await helperData.products()).map((b: any) => ({ ...b, photoUrl: `/samples/${pics[b.id]}.webp` }))]; }
    helperData.off = async () => [];
    helperData.live = async (ids) => ids;
    { const book = (adminApi as any).getBook; (adminApi as any).getBook = async (id: string) => (await book(id)) || (await helperData.products()).find((b) => b.id === id) || null; }
    if (!new URLSearchParams(location.search).get("told")) (adminApi as any).getPriceDropPeople = async () => ({ on: true, people: 17, initials: [], address: true, dropPercent: 10, everyDays: 30 });
    helperData.upload = async (file) => URL.createObjectURL(file);
    // The ready-made reports, from a small shop: a good week, one order to sort out, two products that never sold.
    const ago = (days: number) => new Date(Date.now() - days * 86400000).toISOString();
    const toronto = { street: "12 Queen St", city: "Toronto", state: "ON", zip: "M5V 2A1", country: "CA" };
    const bought = (orderId: string, days: number, items: [string, string, number, number][], over: object = {}) => ({ id: orderId, orderId, createdAt: ago(days), paidAt: ago(days), paymentStatus: "paid", fulfillmentStatus: "unfulfilled", total: items.reduce((n, i) => n + i[2] * i[3], 0), items: items.map(([id, title, quantity, price]) => ({ id, title, quantity, price })), customer: { address: toronto }, ...over });
    helperData.orders = async () => (sample === "quiet" ? [] : [
      bought("1042", 1, [["v", "Round bud vase", 2, 38]]), bought("1041", 4, [["m", "Studio mug", 1, 32]]),
      bought("1040", 5, [["c", "Cedar and smoke candle", 3, 24]], { customer: { address: { ...toronto, zip: "M5V" } } }),
      bought("1038", 6, [["m", "Studio mug", 4, 32]], { fulfillmentStatus: "delivered", status: "completed" }), bought("1037", 8, [["v", "Round bud vase", 3, 38], ["c", "Cedar and smoke candle", 2, 24]], { fulfillmentStatus: "delivered", status: "completed" }),
      bought("1031", 13, [["m", "Studio mug", 2, 32]], { fulfillmentStatus: "delivered", status: "completed" }), bought("1030", 15, [["v", "Round bud vase", 2, 38]], { fulfillmentStatus: "delivered", status: "completed" }),
    ]);
    const kept = (id: string, title: string, stockLevel: number, retailPrice: number) => ({ id, title, stockLevel, retailPrice, trackInventory: true, status: "published", createdAt: ago(300) });
    // "Get found on Google": two mugs without Google words, one photo missing, a home page still on its starting words.
    const said: Record<string, string> = { v: "A small round vase with a narrow neck, thrown by hand in terracotta for a stem or two of dried grass.", m: "A stoneware mug that holds a proper cup of tea, glazed in moss or sand and fired twice.", c: "Cedar" };
    helperData.pages = async () => [{ id: "about", slug: "about", title: "About the studio", status: "published", updatedAt: ago(20), body: "<p>We make pots.</p>" }];
    helperData.settings = async () => ({ info: { name: "Harbour Clay" } });
    helperData.searched = async () => [{ key: "https://shop.example/products/round-bud-vase", clicks: 1, impressions: 640, ctr: 0.0016, position: 7 }];
    const plain = async () => [kept("v", "Round bud vase", 1, 38), kept("m", "Studio mug", 15, 32), kept("c", "Cedar and smoke candle", 0, 24), kept("t", "Linen tea towel", 42, 14), kept("p", "Winter print, A3", 26, 45)];
    helperData.books = async () => (await plain()).map((b) => ({ ...b, slug: b.title.toLowerCase().replace(/ /g, "-"), description: said[b.id] || "", photos: b.id === "t" ? [] : [{ url: "/sample.png", altText: b.title }] }));
    helperData.places = async () => ({ collections: [], services: [], events: [] });
    if ((window as any).__searchSample || sample === "search") {
      helperData.books = async () => searchShop.books;
      helperData.pages = async () => searchShop.pages;
      helperData.settings = async () => searchShop.settings;
      helperData.photoSchema = async () => ({ sectionFields: () => [], blockFields: () => [], blocksKey: () => "items" });
      helperData.places = async () => ({ collections: searchShop.settings.collections, services: searchShop.services, events: searchShop.events });
      const seen = (path: string, clicks: number, impressions: number, position = 7) => ({ key: `https://shop.example/${path}`, clicks, impressions, ctr: (clicks / impressions) * 100, position });
      helperData.searched = async () => [seen("books/nesting-bowls", 4, 620)];
      // "What should I do for Google this week?" and "Why am I not on Google?"; `&searched=off` before Google is connected.
      const off = new URLSearchParams(location.search).get("searched") === "off";
      helperData.siteUrl = () => "https://shop.example";
      helperData.google = async () => (off ? { connected: false, code: "use_connect_google" } : { connected: true, report: {
        totals: { current: { clicks: 148, impressions: 4120, ctr: 3.6, position: 8.2 }, previous: { clicks: 117, impressions: 3300, ctr: 3.5, position: 9 } },
        queries: [{ key: "handmade tea mug", clicks: 6, impressions: 540, ctr: 1.1, position: 8 }, { key: "how to care for stoneware", clicks: 1, impressions: 210, ctr: 0.5, position: 14 }, { key: "what is speckled clay", clicks: 0, impressions: 96, ctr: 0, position: 19 }, { key: "housewarming gift ideas halifax", clicks: 2, impressions: 64, ctr: 3.1, position: 11 }], pages: [seen("books/nesting-bowls", 4, 620), seen("books/speckled-plates", 6, 160)], pagesBefore: [seen("books/speckled-plates", 31, 240)],
        inAnswers: { totals: { clicks: 9, impressions: 210 }, pages: [] },
      } });
      helperData.inspect = async (urls) => (off ? { connected: false, code: "use_connect_google" } : { connected: true, results: urls.map((url, i) => ({ url, verdict: i % 3 === 2 ? "NEUTRAL" as const : "PASS" as const, coverageState: i % 2 ? "URL is unknown to Google" : "Crawled - currently not indexed" })) });
    }
    helperData.reorder = async () => { const { buildReorder } = await import("../app/admin/reorderList"); return buildReorder({ stockroom: null, shopBooks: await helperData.books(), paidOrders: await helperData.orders(), shopThreshold: 5 }); };
    helperData.reorderTab = () => "reorder";
    helperData.adjust = async () => ({ ok: true, from: 0, to: 1, patch: {} }) as never;
    helperData.addBill = async () => {};
    helperData.keepsBills = () => true;
    helperData.who = () => "fixture";
    helperData.messages = async () => [{ id: "msg1", name: "Priya", email: "priya@example.com", status: "new", message: "Hi! If I order a mug today, will it reach Ottawa before the 30th?" }, { id: "msg2", name: "Sam", email: "sam@example.com", status: "read", subject: "Gift wrapping", message: "Can you wrap the candle as a gift?" }] as never;
    helperData.reply = async (_id, body) => ({ at: "2026-12-22T15:00:00Z", body });
    // The writing help answers with samples after a moment; &helper=full refuses as a used-up month does.
    const { searchWordsFor } = await import("./searchSample");
    const { setAiTransport } = await import("../app/admin/aiWriter");
    const words: Record<string, object> = {
      newsletterDraft: { subject: "Winter hours, and new mugs from Ana", body: "Our winter hours start on Monday: we're open 10 to 4.\n\nAna's new mugs are in, and they're on the shelf now.\n\nWe're also open late on the 18th, until 8, if you'd like to come by after work." },
      bookDescription: { description: "A sample description written for you to check." },
      bookSeo: { metaTitle: "A sample search title", metaDescription: "A sample search summary, written for you to check before you save it to your product." },
      photoAlt: { alt: "A sample photo description" },
      collectionIntro: { text: "Plates, bowls and mugs for everyday meals, thrown by hand in small batches. Mix the speckled and plain pieces: they are made to sit together." },
      messageReply: { reply: "Hi Priya,\n\nYes, I can send it this week. It usually takes 2 to 3 working days to reach Ottawa.\n\nThanks" },
      slipRead: { supplier: "Harbour Clay Co.", number: "PS-118", date: "2026-12-21", total: "312.00", currency: "CAD", lines: [{ name: "Round bud vase", qty: 12 }, { name: "Studio mug moss", qty: 24 }, { name: "Kiln wash 1kg", qty: 1 }] },
      paperRead: { kind: new URLSearchParams(location.search).get("paper") || "receipt", vendor: "Paper & Co", what: "Tissue paper and labels", date: "2026-12-19", due: "2027-01-15", total: "46.20", tax: "5.31", currency: "CAD", number: "R-2207" },
      priceListRead: { prices: "cost", lines: [{ name: "Beeswax taper, pair", sku: "BT-2", price: "", description: "Hand dipped, 25 cm." }, { name: "Brass candle snuffer", sku: "BS-1", price: "", description: "" }] },
      productFromPhotos: new URLSearchParams(location.search).get("photos") === "unclear" ? { title: "" } : { title: "Round terracotta bud vase", typeId: "ceramics",
        description: "A small round vase with a narrow neck, made for a stem or two of dried grass or a single flower.\n\nThe fine lines from the wheel are left on the outside, and the surface has a soft shine.",
        metaTitle: "Round terracotta bud vase", metaDescription: "A small round terracotta vase with a narrow neck, for a stem or two of dried or fresh flowers.",
        alts: ["Round terracotta vase with two stems of dried grass on a grey background", "Close view of the vase's narrow neck and wheel lines"],
        facts: [{ key: "material", value: "Terracotta", sure: false }] },
    };
    // Filling in a page: the form's own button first, then the boxes these words name.
    const fillSample = ({ boxes, doors }: any) => {
      const values: Record<string, string> = { Name: "Marbling night", Date: "2027-02-12", Starts: "18:30", Places: "12", Price: "45", Code: "WINTER20", Percent: "20" };
      const fills = boxes.flatMap((b: any) => (values[b.label] ? [{ n: b.n, value: values[b.label] }] : []));
      return { fills, press: fills.length ? 0 : doors.find((d: any) => /^(New|Create)/.test(d.label))?.n || 0, missing: fills.length > 3 ? "Where it takes place" : "" };
    };
    setAiTransport(async (body) => {
      await new Promise((done) => setTimeout(done, 600));
      return sample === "full" ? { status: 429, data: { error: "This month's limit for the shop helper is used up. It starts again next month, or raise the limit under Settings." } }
        : { status: 200, data: { result: /^(bookSeo|pageSeo)$/.test(String(body.task)) && ((window as any).__searchSample || sample === "search") ? searchWordsFor(searchShop, body) : body.task === "pageFill" ? fillSample(body.input) : words[String(body.task)] || {} } };
    });
  }
}

// The accountant's desk (?accountant=1): what a Team member with the Accountant role sees instead of the admin. The
// books come through the same key-free copy the live desk reads (bookkeeper-copy.js), from the sample records above.
if (new URLSearchParams(location.search).get("accountant") === "1") {
  const { bookkeeperTaxCopy } = await import("@stockroom/bookkeeper-copy.js");
  const { taxCenterFromCopy } = await import("../app/admin/stockroom/stockroomData");
  stockroomApi.loadForBookkeeper = async () => {
    const r = await stockroomApi.load();
    const kept = ((r.taxCenter as Record<string, any> | null)?.businessExpenses || []) as Record<string, unknown>[];
    const taxCenter = { ...(r.taxCenter || {}), settings: { baseCurrency: "CAD", geminiKey: "never-shown" }, businessExpenses: [...kept,
      { id: "a1", date: "2026-10-04", desc: "Risograph paper", vendor: "Mill Example", cat: "Printing", currency: "CAD", amount: 180, baseAmount: 180, receipt: "https://files.example/paper.pdf" },
      { id: "a2", date: "2026-10-12", desc: "Fair table", vendor: "Harbour Fair", cat: "Fairs & events", currency: "CAD", amount: 60, baseAmount: 60 }],
      bookkeeperQuestions: [{ id: "tax:fair-1", title: "Fair sales have no tax recorded", detail: "Before you file Q4", askedAt: "2026-12-04" }] };
    return { ...r, taxCenter: taxCenterFromCopy(bookkeeperTaxCopy(taxCenter)), invoiceSettings: null, submissions: {} };
  };
  // The reports the owner's last visit saved for them.
  stockroomApi.bookkeeperSetting = async () => {
    const [{ bookkeeperReports }, { sourcesOf }, records, orders] = await Promise.all([import("../app/admin/stockroom/bookkeeperReports"), import("../app/admin/stockroom/moneyReports"), stockroomApi.load(), adminApi.getAllOrders()]);
    return JSON.parse(JSON.stringify(bookkeeperReports({ records, sources: sourcesOf(records), orders: orders as any, today: new Date().toISOString().slice(0, 10) }, "Fern & Kiln")));
  };
  const { createElement } = await import("react");
  const { createRoot } = await import("react-dom/client");
  const { BookkeeperDesk } = await import("../app/admin/BookkeeperDesk");
  (await import("../app/admin/riso/adminLook")).applyAdminLook();
  await import("../styles/index.css");
  createRoot(document.getElementById("root")!).render(createElement(BookkeeperDesk, { email: "ben.example@example.com", appearance: "light" }));
  helperShown = true;
}

// The team desk (?desk=frontDesk or ?desk=provider): what a Team member with the Front desk or Service provider role
// sees instead of the admin (plan 4, 4.1). The sample day comes from the Bookings block above.
if (new URLSearchParams(location.search).has("desk")) {
  const role = new URLSearchParams(location.search).get("desk") === "provider" ? "provider" : "frontDesk";
  const { createElement } = await import("react");
  const { createRoot } = await import("react-dom/client");
  const { TeamDesk } = await import("../app/admin/TeamDesk");
  // The admin's look, as Dashboard sets it before it shows the desk.
  (await import("../app/admin/riso/adminLook")).applyAdminLook();
  await import("../styles/index.css");
  createRoot(document.getElementById("root")!).render(createElement(TeamDesk, { email: role === "provider" ? "ben@example.com" : "sam@example.com", role, appearance: "light" }));
  helperShown = true;
}

// Reviews: a few waiting, published and hidden, so the page carries its busiest top (calmer admin plan, part 1).
{
  const ids = A11Y_BOOKS.map((b: any) => b.id);
  const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
  let kept: any[] = [
    { id: "r1", bookId: ids[0], authorName: "Ada Example", rating: 5, title: "Beautifully made", body: "The paper and the binding are lovely. Read it in one sitting.", status: "pending", createdAt: day(0) },
    { id: "r2", bookId: ids[1 % ids.length], authorName: "Ben Example", rating: 4, body: "Arrived quickly and well packed.", status: "pending", createdAt: day(1) },
    { id: "r3", bookId: ids[0], authorName: "Cleo Example", rating: 5, title: "A gift that landed", body: "Bought two, one for a friend.", status: "approved", createdAt: day(3), verified: true },
    { id: "r4", bookId: ids[2 % ids.length], authorName: "Dev Example", rating: 4, body: "Good value.", status: "approved", createdAt: day(6) },
    { id: "r5", bookId: ids[1 % ids.length], authorName: "Eve Example", rating: 5, body: "My new favourite.", status: "approved", createdAt: day(9), featured: true },
    { id: "r6", bookId: ids[0], authorName: "Spam Example", rating: 1, body: "Buy cheap watches here.", status: "rejected", createdAt: day(12) },
  ];
  const asDoc = (r: any) => ({ id: r.id, data: () => { const { id: _id, ...rest } = r; return rest; } });
  reviewQueueData.load = async () => {
    const pending = kept.filter((r) => r.status === "pending");
    return { recent: kept.map(asDoc), pending: pending.map(asDoc), pendingTotal: pending.length, cursor: null } as any;
  };
  reviewQueueData.loadMore = async () => ({ docs: [], cursor: null });
  // ?photos=1: a shop that takes photos in reviews, two of them waiting.
  if (new URLSearchParams(location.search).has("photos")) {
    const shot = (name: string, wall: string, thing: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'><rect width='800' height='600' fill='${wall}'/><rect y='430' width='800' height='170' fill='rgba(0,0,0,.12)'/><g transform='rotate(-8 400 300)'><rect x='270' y='110' width='260' height='380' rx='8' fill='${thing}'/><circle cx='400' cy='290' r='62' fill='#f2b632'/></g><circle cx='650' cy='330' r='70' fill='#f6f1e4'/><circle cx='650' cy='330' r='48' fill='#5a3320'/><title>${name}</title></svg>`)}`;
    const held: Record<string, string[]> = { r1: [shot("one", "#c69a6b", "#2f55c7"), shot("two", "#dfe9ea", "#2b6b4c")], r2: [shot("three", "#e8dfd2", "#b4452f")], r3: [shot("four", "#dfe9ea", "#2f55c7")], r5: [shot("five", "#c69a6b", "#2b6b4c")] };
    kept = kept.map((r) => (held[r.id] ? { ...r, boughtMonth: r.status === "approved" ? "2026-11" : undefined, heldPhotos: held[r.id].map((_, i) => ({ path: `review-photos/${r.id}/${i + 1}` })), ...(r.status === "approved" ? { photos: held[r.id].map((src) => ({ src, small: src })) } : {}) } : r));
    reviewPhotoFiles.url = async (path) => { const [, id, n] = path.split("/"); return held[id][Number(n[0]) - 1]; };
    const settings = adminApi.getSettings;
    (adminApi as any).getSettings = async () => ({ ...(await settings()), reviewPhotos: true });
  }
  (adminApi as any).setReviewPhotos = async () => {};
  (adminApi as any).decideReviewPhotos = async (id: string, decision: string) => {
    if (decision === "delete") { kept = kept.filter((r) => r.id !== id); return; }
    change(id, { status: { show: "approved", words: "approved", hide: "rejected", wait: "pending" }[decision], photos: decision === "show" ? await Promise.all(kept.find((r) => r.id === id).heldPhotos.map(async (p: any) => ({ src: await reviewPhotoFiles.url(`${p.path}.webp`) }))) : undefined });
  };
  const change = (id: string, patch: any) => { kept = kept.map((r) => (r.id === id ? { ...r, ...patch } : r)); };
  Object.assign(reviewsApi, {
    setStatus: async (id: string, status: string) => change(id, { status }),
    remove: async (id: string) => { kept = kept.filter((r) => r.id !== id); },
    setReply: async (id: string, body: string) => change(id, { reply: body ? { body, at: new Date().toISOString() } : undefined }),
    setFeatured: async (id: string, featured: boolean) => change(id, { featured }),
    contactsFor: async () => ({}),
    byIds: async (ids: string[]) => kept.filter((r) => ids.includes(r.id)),
  });
}

// The opener's other states, beside `?start=` / `?sells=&start=1` / `?offer=`: `&shelf=none` (no products of its own yet),
// `&pay=new|needs|ready` (cards through Colophon: not connected, details missing, working), `&allset=1` (nothing left to
// do before opening), `&site=starter-gallery` (the website chosen).
{
  const q = new URLSearchParams(location.search);
  const api = adminApi as any;
  const pay = q.get("pay") || (q.get("allset") ? "ready" : "");
  if (q.get("shelf") === "none") { api.getBooks = async () => []; api.getAllBooks = async () => []; }
  if (pay) {
    (shopProfile as any).payments = { provider: q.get("provider") === "square" ? "square" : "stripe", mode: "platform" };
    const on = pay !== "new";
    api.platformPayments = async () => ({ provider: (shopProfile as any).payments.provider, connected: on, detailsSubmitted: on, chargesEnabled: pay === "ready", payoutsEnabled: pay === "ready",
      platformFee: { percent: 0, refundedWithRefunds: false }, needs: pay === "needs" ? [{ words: "your bank details", pastDue: false }] : [], deadline: pay === "needs" ? "2027-01-12T12:00:00.000Z" : null });
  }
  if (q.get("allset")) {
    const read = api.getSettings;
    api.getSettings = async () => ({ ...(await read()), policies: { shipping: "Sent in 2 days.", returns: "Within 30 days.", privacy: "Kept private.", terms: "Plain terms." } });
    api.getShippingProfiles = async () => [{ id: "p1", name: "Standard shipping", zones: [{ id: "z1", name: "Canada", countries: ["CA"], restOfWorld: false, rates: [{ id: "r1", name: "Standard shipping", type: "flat", enabled: true, base: 8, additional: 3, deliveryDays: "3–7" }] }] }];
  }
  if (q.get("site") || q.get("allset")) {
    const week = api.getFirstWeek;
    api.getFirstWeek = async () => {
      const w = await week();
      return { ...w, ...(w?.welcome && q.get("site") ? { welcome: { ...w.welcome, theme: q.get("site") } } : {}), ...(q.get("allset") ? { payments: { at: "2026-11-01T10:00:00.000Z", ready: true } } : {}) };
    };
  }
}

// ── A busy general shop (`?busy=1`): photos, sixty orders, stock at two stores (busyShop.ts), for judging how a page looks.
if (new URLSearchParams(location.search).get("busy")) {
  const busy = await import("./busyShop");
  // `?busy=years`: the same shop after three years of trading (bigShop.ts), for judging how fast a page is.
  const years = new URLSearchParams(location.search).get("busy") === "years" ? await import("./bigShop") : null;
  // `&orders=sent`: everything already posted, so Home has nothing to pack.
  const allSent = new URLSearchParams(location.search).get("orders") === "sent";
  const orders = (years?.YEARS_ORDERS || busy.BUSY_ORDERS).map((o: any) => (allSent && o.paymentStatus === "paid" && !/^(shipped|delivered)$/.test(o.fulfillmentStatus || "") ? { ...o, fulfillmentStatus: "shipped" } : o));
  // `&filed=1`: every sale has its sales tax, from three provinces.
  if (new URLSearchParams(location.search).get("filed")) orders.forEach((o: any, i: number) => {
    const [name, rate] = i % 7 === 3 ? (["HST NS", 14] as const) : i % 7 === 5 ? (["GST", 5] as const) : (["HST ON", 13] as const);
    const cents = Math.round((o.subtotal || 0) * rate);
    Object.assign(o, { taxLines: [{ name, cents }], tax: cents / 100, total: (o.total || 0) + cents / 100 });
  });
  const products = years?.YEARS_PRODUCTS || busy.BUSY_PRODUCTS;
  const api = adminApi as any;
  const week = api.getFirstWeek;
  api.getFirstWeek = async () => ({ ...(await week?.()), publishes: "mixed" });
  (shopProfile as any).sells = "mixed";
  for (const name of ["getOrders", "getAllOrders", "getFulfillmentOrders", "getRecentFulfillmentOrders"]) api[name] = async () => orders;
  if (years) {
    // The real calls answer a page at a time; the small samples never needed that.
    const paged = (all: any[]) => async (count = 50, last: any = null) => { const from = last ?? 0; return all.slice(from, from + count).map((o, i) => ({ ...o, _lastDoc: from + i + 1 })); };
    api.getOrders = paged(orders);
    api.getRecentFulfillmentOrders = async (count = 100) => orders.slice(0, count);
  }
  // Their private note and the emails that went out, for the order page.
  const julesNote = { id: await emailHash("jules@example.com"), email: "jules@example.com", note: "Collects the sage glaze. Leave parcels with the neighbour at 14.", tags: ["wholesale"], updatedAt: new Date().toISOString() };
  api.listCustomerNotes = async () => [julesNote];
  api.getCustomerNote = async (id: string) => (id === julesNote.id ? julesNote : null);
  api.getOrderEmailLog = async (id: string) => {
    const o = orders.find((x) => x.id === id);
    if (!o?.paidAt) return [];
    return [{ id: "em-1", at: o.paidAt, to: o.customer.email, subject: `Order ${o.orderId} is confirmed`, status: "sent" }, ...(o.shippedAt ? [{ id: "em-2", at: o.shippedAt, to: o.customer.email, subject: "Your parcel is on its way", status: "sent" }] : [])];
  };
  api.getOrderById = async (id: string) => orders.find((o) => o.id === id) || (id.startsWith("P-") ? { ...busy.BUSY_ORDERS[0], id } : null);
  const { changeApi } = await import("../app/admin/orderChange/changeApi");
  const { sampleChange } = await import("./sampleChange");
  Object.assign(changeApi, sampleChange(new URLSearchParams(location.search).get("change") || "", orders, products));
  const { disputeApi } = await import("../app/admin/dispute/disputeApi");
  const { sampleDispute } = await import("./sampleDispute");
  Object.assign(disputeApi, sampleDispute(new URLSearchParams(location.search).get("bank") || "", orders));
  // Settings › Rules (`&rules=none|all|error`), with the mark and reminder a rule leaves on an order.
  if (new URLSearchParams(location.search).has("rules")) {
    const { rulesApi } = await import("../app/admin/rules/rulesApi");
    const { sampleRules } = await import("./sampleRules");
    Object.assign(rulesApi, sampleRules(new URLSearchParams(location.search).get("rules") || "", orders, products));
  }
  // Checkout questions, and the newest order to pack with its answers.
  const settingsNow = api.getSettings;
  api.getSettings = async () => ({ ...(await settingsNow()), checkoutQuestions: busy.BUSY_QUESTIONS });
  const answered = orders.find((o: any) => o.paymentStatus === "paid" && o.status === "paid");
  if (answered) answered.answers = busy.busyAnswers();
  api.getBooks = years ? async (count = 50) => products.slice(0, count) : async () => products;
  api.getAllBooks = async () => products;
  api.getBook = async (id: string) => products.find((p: any) => p.id === id) || null;
  const visits = api.getDailyAnalyticsBetween;
  api.getDailyAnalyticsBetween = async (...a: any[]) => (await visits(...a)).map(busy.busyDay);
  api.getDiscounts = async () => busy.BUSY_DISCOUNTS;
  api.getGiftCards = async () => busy.BUSY_GIFT_CARDS;
  api.giftCardAdmin = async (op: string, body: any) => (op === "issue" ? { id: "gc-new", code: "ABCD-EFGH-JKMN-PQRS", last4: "PQRS" } : op === "adjust" ? { ok: true, balanceMinor: 2500, appliedMinor: body.deltaMinor } : { ok: true });
  const social = api.social;
  let busyPosts: any[] = busy.BUSY_POSTS;
  const ago = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
  api.social = async (step: string, ...rest: any[]) => {
    if (step === "posts") return { posts: busyPosts };
    if (step === "cancelPost") { busyPosts = busyPosts.map((p) => (p.id === rest[0].id ? { ...p, status: "cancelled" } : p)); return {}; }
    if (step === "savePost" && rest[0].id) {
      const { id, sendAt } = rest[0];
      busyPosts = busyPosts.map((p) => (p.id === id ? { ...p, caption: rest[0].caption, places: p.places.filter((x: any) => rest[0].placeIds.includes(x.id)), sendAt: sendAt || new Date().toISOString(), status: sendAt ? "scheduled" : "posted" } : p));
      return { post: busyPosts.find((p) => p.id === id) };
    }
    return social(step, ...rest);
  };
  // Social networks only take a photo with a full web address, so on this page the products have one.
  if (new URLSearchParams(location.search).get("page") === "social-posts") api.getAllBooks = async () => products.map((p: any) => ({ ...p, photos: (p.photos || []).map((f: any) => ({ ...f, url: f.url.startsWith("/") ? `https://photos.example${f.url}` : f.url })) }));
  // What the posts sold: orders that came in through a post's link.
  if (new URLSearchParams(location.search).get("page") === "social-posts") {
    const sold = Object.entries({ napkins: [2, 1, 1], candle: [6, 5, 3, 2, 1], stool: [9] }).flatMap(([id, days]) => {
      const p = products.find((x: any) => x.id === id) as any;
      const price = Number(p.retailPrice) || 30;
      return days.map((d, i) => ({ id: `sp-${id}-${i}`, orderId: `SP-${id}-${i}`, total: price, paymentStatus: "paid", status: "paid", createdAt: ago(d), customer: { name: ["Imani Osei", "Theo Marsh", "Lucía Prado", "Hana Sato", "Joel Fraser"][i] },
        items: [{ bookId: id, title: p.title, price, quantity: 1, imageUrl: p.photos?.[0]?.url }], acquisition: JSON.stringify({ source: "instagram", medium: "social", campaign: "shop-post", landingPage: `/products/${p.slug}`, firstSeenAt: ago(d) }) }));
    });
    for (const name of ["getOrders", "getFulfillmentOrders"]) { const all = api[name]; if (all) api[name] = async (...a: any[]) => { const got = await all(...a); return Array.isArray(got) ? [...sold, ...got] : got; }; }
  }
  // Settings › Checkout questions: what the shop's customers answered.
  if (new URLSearchParams(location.search).get("page") === "settings/questions") {
    for (const name of ["getOrders", "getFulfillmentOrders"]) { const all = api[name]; if (all) api[name] = async (...a: any[]) => { const got = await all(...a); return Array.isArray(got) ? busy.withAnswers(got) : got; }; }
  }
  // Settings › Team, Security and Emails: an owner who went quiet, an invite nobody used, and two emails to one person.
  const team = await teamApi.list();
  for (const m of team) if (m.role === "bookkeeper") await teamApi.remove(m.email);
  await teamApi.add("ben.example@example.com", "bookkeeper", { addedAt: ago(23) } as any);
  await teamApi.add("mara.example@example.com", "owner", { name: "Mara Example", joinedAt: ago(400), lastSignInAt: ago(131), addedAt: ago(402) } as any);
  api.getAuditLog = async () => busy.BUSY_ACTIVITY;
  const cols = api.getCollections;
  api.getCollections = async () => (await cols()).map((c: any) => ({ ...c, productIds: busy.BUSY_COLLECTIONS[c.name] || c.productIds }));
  const queue = reviewQueueData.load;
  const about = (d: any) => ({ id: d.id, data: () => ({ ...d.data(), bookId: busy.BUSY_REVIEWED[Number(d.id.slice(1)) - 1] }) });
  reviewQueueData.load = async (...a: Parameters<typeof queue>) => { const p = await queue(...a); return { ...p, recent: p.recent.map(about), pending: p.pending.map(about) } as any; };
  // Settings: a shop with its name, address, payments and sales tax filled in, one waiting privacy request, and two-step
  // sign-in on (`&twostep=off` before it is).
  const { ratesFromSetup } = await import("../shared/salesTaxSetup");
  const read = api.getSettings, tax = busy.BUSY_SETTINGS.taxes;
  const filled = { ...busy.BUSY_SETTINGS, taxes: { ...tax, rates: ratesFromSetup(tax.setup as any) } };
  api.getSettings = async () => ({ ...structuredClone(filled), ...(await read()) });
  if (!new URLSearchParams(location.search).get("ship")) api.getShippingProfiles = async () => structuredClone(busy.BUSY_PROFILES);
  api.getStripeWebhookStatus = async () => ({ ok: true });
  api.stripeWebhookHealth = async () => ({ ok: true, mode: "test", found: true, enabled: true, wrongUrl: null, missingEvents: [], savedSecret: true, actions: [], lastReceivedAt: new Date().toISOString(), lastEventType: "checkout.session.completed" });
  let asked = [...busy.BUSY_PRIVACY];
  api.listPrivacyRequests = async () => asked;
  api.closePrivacyRequest = async (id: string) => { asked = asked.map((r) => (r.id === id ? { ...r, status: "closed" } : r)); };
  const { securitySource } = await import("../app/admin/SecuritySettings");
  let factors = new URLSearchParams(location.search).get("twostep") === "off" ? [] : [{ uid: "f1", factorId: "totp", displayName: "Authenticator app", enrollmentTime: "2026-11-03T12:00:00Z" }];
  // One person, not a new one each time it is asked: the page reads it on every draw.
  const signedIn = { email: "owner@example.com" };
  Object.assign(securitySource, {
    user: () => signedIn,
    two: () => ({ factors: () => factors, unenroll: async () => { factors = []; }, enroll: async () => { factors = [{ uid: "f1", factorId: "totp", displayName: "Authenticator app", enrollmentTime: new Date().toISOString() }]; },
      newSecret: async () => ({ secretKey: "JBSWY3DPEHPK3PXP", generateQrCodeUrl: () => "otpauth://totp/Example:owner@example.com?secret=JBSWY3DPEHPK3PXP" }) }),
    backup: () => ({ status: async () => ({ left: 8, madeAt: "2026-11-03T12:00:00Z" }), make: async () => ({ codes: Array.from({ length: 10 }, (_, i) => `ABCD${i}-FGHJK`), madeAt: new Date().toISOString() }) }),
  });
  const base = stockroomApi.load;
  stockroomApi.load = async () => { const r = (years ? years.yearsRecords : busy.busyRecords)(await base()); return { ...r, states: { ...r.states, ...saved } }; };
  if (years) {
    const bank = bankFeedApi.status;
    bankFeedApi.status = async () => { const v = await bank(); const own = years.YEARS_BANK_LINES.map((l) => ({ ...l, accountId: "acc-chequing", state: "waiting" })); return { ...v, waiting: [...v.waiting.filter((l) => !l.id.startsWith("y-line-")), ...own], lines: [...v.lines.filter((l) => !l.id.startsWith("y-line-")), ...own] }; };
  }
}

// Products › Filters: saves stay in memory (`&filters=off`: not shown yet, `&busy=1`: a clothes shop).
{
  const filtersQuery = new URLSearchParams(location.search);
  if (filtersQuery.get("page") === "filters") {
    const settings = (adminApi as any).getPublicSettings;
    (adminApi as any).getPublicSettings = async () => { const s = await settings(); return { ...s, design: { ...s?.design, showCatalogControls: filtersQuery.get("filters") !== "off", storefront: undefined } }; };
    // `&busy=1`: a clothes shop with many shades, brands and details.
    if (filtersQuery.get("busy")) {
      const shades = [["Black", ""], ["Cream", ""], ["Kiln charcoal", ""], ["Navy", ""], ["Olive green", ""], ["Butter", ""], ["Clay", "#b9683f"], ["Kelp", "#2f4a37"], ["Rose", ""], ["Rust", ""], ["Sky", ""], ["Oat", ""], ["Plum", ""], ["Tide", ""], ["Black / White", ""]];
      const wear = Array.from({ length: 18 }, (_, i) => {
        const colours = [0, 1, 2].map((n) => shades[(i * 2 + n) % shades.length][0]);
        const second = i % 3 === 0 ? { name: "Leg length", values: ["28", "30", "32", "34"] } : { name: "Size", values: ["XS", "S", "M", "L", "XL"] };
        return { id: `wear-${i}`, title: `Sample ${i + 1}`, status: "published", kind: "clothing", retailPrice: 28 + i * 6, subtitle: ["Northline", "Moss & Co", "Tidewear"][i % 3],
          options: [{ name: "Colour", values: colours }, second], swatches: { Colour: Object.fromEntries(shades.filter(([, dot]) => dot).map(([name, color]) => [name, { color }])) },
          kindFacets: { fabric: { name: "Fabric", values: [["~", ["Cotton", "Wool", "Linen"][i % 3]]] }, fit: { name: "Fit", values: [["~", ["Regular", "Relaxed"][i % 2]]] },
            // One detail that came from an old shop under a name the ready-made list doesn't have.
            ...(i === 0 ? { "wash-care": { name: "Wash care", values: [["~", "Cold wash"], ["~", "Line dry"]] } } : {}) } };
      });
      (adminApi as any).getAllBooks = async () => wear;
    }
  }
}

// Customers › Points: a shop with points going (`&points=none`: just switched on, `&points=address`: the birthday treat
// waits for a postal address, `&points=error`). Writes stay in memory.
if (new URLSearchParams(location.search).get("page") === "points") {
  const kind = new URLSearchParams(location.search).get("points") || "", api = adminApi as any;
  const { pointsApi } = await import("../app/admin/points/pointsApi");
  const { samplePoints } = await import("./samplePoints");
  Object.assign(pointsApi, samplePoints(kind));
  let notes: any = kind === "none" ? {} : { birthday_treat: { enabled: true, value: 5, days: 30, send: "week" } };
  const readSettings = api.getSettings;
  api.getSettings = async () => ({ ...(await readSettings()), location: kind === "address" ? {} : { street: "12 Harbour Street", city: "Halifax", country: "CA" } });
  api.getNotificationSettings = async () => notes;
  api.setBirthdayTreat = async (choice: any) => { notes = { ...notes, birthday_treat: { ...notes.birthday_treat, ...choice } }; };
}

// Customers › Shop card (`&on=shopcard`): a card customers have (`&card=new`: not made yet, `&card=quiet`: made, nobody has
// it yet, `&card=off`: switched off, `&card=noaccounts`, `&card=error`; cards in Google Wallet: `&card=wallet`, `&card=noted` once this week's note went, `&card=nophones`). Writes stay in memory.
if (new URLSearchParams(location.search).get("page") === "shopCard") {
  const kind = new URLSearchParams(location.search).get("card") || "", api = adminApi as any, readSettings = api.getSettings;
  const { shopCardApi } = await import("../app/admin/shopcard/shopCardApi");
  const { cleanShopCard } = await import("../shared/shopCard");
  let shopCard: any = kind === "new" ? undefined : cleanShopCard({ on: kind !== "off", colour: "#1f4a3c", picture: "tiles" });
  const none = { cards: 0, joined: 0, scans: 0, salesMinor: 0 };
  shopCardApi.look = async () => { if (kind === "error") throw new Error("The card page didn't answer."); return kind === "new" || kind === "quiet" ? none : { cards: 148, joined: 31, scans: 62, salesMinor: 284000, phones }; };
  const old = new Date(Date.now() - (kind === "noted" ? 2 : 16) * 86_400_000).toISOString();
  const phones = kind === "nophones" ? { all: 0, nearly: 0, away: 0, note: null, nextAt: "" }
    : ["wallet", "noted"].includes(kind) ? { all: 64, nearly: 6, away: 19, note: { text: "The winter glazes are out. Come and see.", at: old, cameIn: 9 }, nextAt: kind === "noted" ? new Date(Date.now() + 5 * 86_400_000).toISOString() : "" } : null;
  shopCardApi.say = async (_text, to) => ({ sent: { all: 64, nearly: 6, away: 19 }[to] });
  shopCardApi.save = async (next) => { shopCard = next; };
  api.getSettings = async () => { const all = await readSettings(); return { ...all, shopCard, design: { ...all.design, ...(kind === "noaccounts" ? { customerAccounts: false } : {}) } }; };
}

// Sell in person: a busy afternoon (`&till=quiet`: no names, nothing on hold). `window.__tillTold` is what the server heard.
if (new URLSearchParams(location.search).get("page") === "stockroom/pos" && new URLSearchParams(location.search).get("till")) {
  const { sampleTill } = await import("./sampleTill");
  const { tillCounterApi } = await import("../app/admin/stockroom/tillCounterApi");
  const till = sampleTill(new URLSearchParams(location.search).get("till") === "quiet");
  till.records.books = await Promise.all(till.records.books.map(async (b) => {
    const blob = await (await fetch(till.photo(b.id))).blob();
    return { ...b, coverUrl: await new Promise<string>((done) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.readAsDataURL(blob); }) };
  }));
  stockroomApi.load = async () => till.records;
  stockroomApi.setting = till.setting;
  stockroomWriteApi.updateSetting = till.updateSetting as typeof stockroomWriteApi.updateSetting;
  Object.assign(tillCounterApi, till.api);
  (window as unknown as { __tillTold?: unknown }).__tillTold = till.told;
}

// Orders › Repeat deliveries: a busy list (`&repeats=none`: nobody yet, `&repeats=few`: a first one, `&repeats=error`).
if (new URLSearchParams(location.search).get("page") === "repeats") {
  const { repeatsApi } = await import("../app/admin/repeats/repeatsApi");
  const { sampleRepeats } = await import("./sampleRepeats");
  Object.assign(repeatsApi, sampleRepeats(new URLSearchParams(location.search).get("repeats") || ""));
}

// Customers › Trade accounts: a busy list (`&trade=none`: not set up, `first`: nobody yet, `asked`: two waiting, `error`).
if (new URLSearchParams(location.search).get("page") === "trade") {
  const { tradeApi } = await import("../app/admin/trade/tradeApi");
  const { sampleTrade } = await import("./sampleTrade");
  Object.assign(tradeApi, sampleTrade(new URLSearchParams(location.search).get("trade") || ""));
}

// Products › Launches: three coming up and two past, with the busy shop's photos (`&launches=none`: nothing yet,
// `&launches=one`: a first launch nobody has joined, `&launches=error`: they can't be read).
if (new URLSearchParams(location.search).get("page") === "launches") {
  const { launchesApi } = await import("../app/admin/launches/launchesApi");
  const { sampleLaunches } = await import("./sampleLaunches");
  Object.assign(launchesApi, sampleLaunches(new URLSearchParams(location.search).get("launches") || ""));
}

// ?page=overview&setup=new|some|ready: a shop being set up, where everything saves (setupShop.ts).
if (new URLSearchParams(location.search).get("setup")) { ORDERS.splice(0); await import("./setupShop"); }

// Marketing › Links: a page in use (`?link=new`: never opened, so filled in and off; `?link=error`: it can't be read; add
// `&layout=tiles|photo`). Changes stay in memory.
if (new URLSearchParams(location.search).get("page") === "link-page") {
  const asked = new URLSearchParams(location.search), api = adminApi as any, read = api.getSettings;
  const { cleanLinkPage, newLinkCard } = await import("../shared/linkPage");
  const books: any[] = await api.getAllBooks();
  const photo = asked.get("photo") || "";
  let page = asked.get("link") === "new" ? null : cleanLinkPage({ on: true, intro: "Handmade in small batches. New pieces every Friday.", photo, layout: asked.get("layout") || "list", cards: [
    newLinkCard("top", [], { to: `/products/${books[0]?.slug || books[0]?.id}`, note: "The first of the winter pieces.", button: "See it" }),
    newLinkCard("services"), newLinkCard("products"),
    newLinkCard("link", [], { title: "How it's made", to: "https://example.com/film" }), newLinkCard("link", ["link-1"], { to: "/" }),
    ...(asked.get("ways")?.includes("classes") ? [newLinkCard("classes")] : []), ...(asked.get("ways")?.includes("events") ? [newLinkCard("events")] : []), ...(asked.get("ways") ? [newLinkCard("signup")] : []),
    newLinkCard("social"), newLinkCard("hours", [], { note: "Tuesday to Saturday, 11 to 6" }),
  ] });
  // With `&ways=events,classes`: what the shop's own pages would answer, from the designer's samples.
  if (asked.get("ways")) {
    const { previewEventsAnswer } = await import("../app/features/site/eventsPreview"), { previewTimetable } = await import("../app/features/site/classesPreview"), real = window.fetch.bind(window);
    window.fetch = async (to, init) => {
      const body = typeof init?.body === "string" && /"(eventsInfo|classTimetable)"/.test(init.body) ? JSON.parse(init.body) : null;
      return body ? new Response(JSON.stringify(body.action === "eventsInfo" ? previewEventsAnswer("eventsInfo") : previewTimetable(body)), { headers: { "Content-Type": "application/json" } }) : real(to, init);
    };
  }
  const social = { instagram: "https://www.instagram.com/example", tiktok: "https://www.tiktok.com/@example", youtube: "https://www.youtube.com/@example" };
  // `&look=starter-gallery`: the website it follows; `&bookings=live`: the shop takes bookings.
  const look = asked.get("look"), looks = look ? (await import("../app/admin/shopInTheme")).shopInTheme((await import("../app/admin/websiteChoice")).starterTheme(look, asked.get("style")), { kind: "products" }, { design: {}, info: { name: "Fern & Kiln" } }, "other", books) : null;
  api.getSettings = async () => { const s = await read(); return { ...s, ...(looks ? { design: { ...looks.design, copy: { ...looks.design?.copy, siteName: s?.info?.name } } } : {}), ...(asked.get("bookings") === "live" ? { bookingsLive: true } : {}), social: { ...s?.social, ...social }, ...(page ? { linkPage: page } : {}) }; };
  if (asked.get("link") === "error") api.getPages = async () => { throw new Error("offline"); };
  api.saveLinkPage = async (next: any) => (page = cleanLinkPage(next));
  // Four weeks of visits, taps, bookings and orders (`&results=none`: nobody has opened it yet, `&results=error`).
  const { linkPageData } = await import("../app/admin/linkPageResults"), kind = asked.get("results");
  const dayKey = (back: number) => new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
  linkPageData.counts = async (): Promise<import("../app/admin/linkPageResults").LinkCounts> => {
    if (kind === "error") throw new Error("offline");
    if (kind === "none") return { days: [], sales: { count: 0, soldMinor: 0, cards: {}, places: {} } };
    return {
      days: Array.from({ length: 27 }, (_, i) => { const n = 9 + ((i * 7) % 11) + Math.max(0, 14 - i); return { day: dayKey(i), visits: n, taps: Math.round(n * 0.7), cards: { "services-1": Math.round(n * 0.3), "top-1": Math.round(n * 0.2), "products-1": Math.round(n * 0.12), "link-1": Math.round(n * 0.05), "text-9": i % 5 ? 0 : 1 }, places: { instagram: Math.round(n * 0.7), tiktok: Math.round(n * 0.15), qr: 1, direct: n - Math.round(n * 0.7) - Math.round(n * 0.15) - 1 } }; }),
      sales: { count: 14, soldMinor: 91000, cards: { "services-1": { count: 14, soldMinor: 91000 } }, places: { instagram: { count: 12, soldMinor: 78000 }, direct: { count: 2, soldMinor: 13000 } } },
    };
  };
  if (!kind) {
    const listed = api.getFulfillmentOrders.bind(api);
    api.getFulfillmentOrders = async () => [...await listed(), ...[["top-1", 48], ["top-1", 96], ["products-1", 34], ["products-1", 120], ["top-1", 48]].map(([card, total], i) => ({
      id: `link-order-${i}`, orderId: `LP-${i}`, paymentStatus: "paid", total, createdAt: new Date(Date.now() - (i * 4 + 1) * 86_400_000).toISOString(), items: [], customer: {}, acquisition: JSON.stringify({ source: i === 3 ? "tiktok" : "instagram", medium: "social", content: card, landingPage: "/links", firstSeenAt: new Date().toISOString() }),
    }))];
  }
}

// Marketing › Campaign links: five links with four weeks of visits, and the orders they brought (`?campaigns=none`: no links
// yet, `?campaigns=new`: one nobody has opened, `?campaigns=error`: they can't be read). Changes stay in memory.
if (new URLSearchParams(location.search).get("page") === "campaign-links") {
  const asked = new URLSearchParams(location.search).get("campaigns");
  const api = adminApi as any;
  const { campaignLink, campaignSlug } = await import("../shared/campaignLinks");
  const ago = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
  const weeks = (parts: number[]) => Object.fromEntries(parts.map((n, i) => [ago((parts.length - 1 - i) * 7 + 2).slice(0, 10), n]));
  const made = (slug: string, name: string, days: number[], more: object) => campaignLink(slug, { name, createdAt: ago(60), days: weeks(days), opens: "home", path: "/", ...more })!;
  let links = asked === "none" ? [] : asked === "new" ? [made("winter-market", "Winter market poster", [], { place: "poster" })] : [
    made("winter-market", "Winter market poster", [20, 41, 63, 88], { place: "poster" }),
    made("parcel-card", "Card in every parcel", [31, 33, 40, 44], { place: "parcel", opens: "collection", path: "/collections/new-in", opensName: "New in", discount: "WINTER10" }),
    made("mug-launch", "Mug launch", [0, 80, 140, 170], { place: "instagram", opens: "product", path: "/products/stoneware-mug", opensName: "Stoneware mug" }),
    made("shop-window", "Shop window", [15, 17, 16, 19], { place: "window" }),
    made("paper", "Local paper advert", [0, 0, 22, 9], { place: "other", placeName: "Newspaper", opens: "collection", path: "/collections/gifts", opensName: "Gifts" }),
  ];
  const CUT_NAMES = ["Imani Osei", "Theo Marsh", "Lucía Prado", "Hana Sato", "Joel Fraser", "Mira Kohli", "Sam Doyle"];
  const shelf: any[] = await api.getAllBooks().catch(() => []);
  const cutOf = (slug: string, i: number) => { const b = shelf.length ? shelf[slug === "mug-launch" ? (i % 4 ? 0 : 3) : (i * i) % Math.min(6, shelf.length)] : null; return b ? { bookId: b.id, title: b.title, quantity: 1 + (i % 5 === 4 ? 1 : 0), price: 24 } : { title: "Example", quantity: 1 }; };
  const cut = Object.entries({ "winter-market": 14, "parcel-card": 11, "mug-launch": 9, "shop-window": 3 }).flatMap(([slug, n]) => Array.from({ length: n }, (_, i) => ({
    id: `c-${slug}-${i}`, orderId: `C-${slug}-${i}`, total: 24 + ((i * 7) % 22), paymentStatus: "paid", createdAt: ago((i * 2) % 26), items: [cutOf(slug, i)], customer: { name: CUT_NAMES[i % CUT_NAMES.length], email: `reader${i % 11}-${slug}@example.com` },
    acquisition: JSON.stringify({ source: "poster", medium: "link", campaign: slug, landingPage: "/", firstSeenAt: ago(27) }),
  })));
  const listed = api.getFulfillmentOrders;
  if (asked !== "new") api.getFulfillmentOrders = async () => [...cut, ...(await listed())];
  api.getCampaignLinks = async () => { if (asked === "error") throw new Error("offline"); return links; };
  api.saveCampaignLink = async (slug: string | null, link: any) => {
    const id = slug || campaignSlug(link.name, links.map((l) => l.slug));
    const next = campaignLink(id, { createdAt: new Date().toISOString(), ...links.find((l) => l.slug === id), ...link })!;
    links = [next, ...links.filter((l) => l.slug !== id)];
    return next;
  };
  api.deleteCampaignLink = async (slug: string) => { links = links.filter((l) => l.slug !== slug); };
}

// Marketing › Ads (`?page=ads`, `ads/new`) and the "Make an ad" buttons on Channels (sampleAds.ts, `?ads=...`).
{
  const query = new URLSearchParams(location.search);
  const { sampleAds, SAMPLE_AD_ORDERS } = await import("./sampleAds");
  const api = adminApi as any;
  api.marketplaces = async () => ({ enabled: false, places: [], listings: [] });
  api.ads = sampleAds(query.get("ads") || (query.get("page") || "").match(/^(ads|channels)/) ? query.get("ads") || "" : "off");
  if (/^ads/.test(query.get("page") || "") && !query.get("ads")) {
    const from = Object.entries(SAMPLE_AD_ORDERS).flatMap(([ad, n]) => Array.from({ length: n }, () => ad));
    const listed = api.getFulfillmentOrders;
    api.getFulfillmentOrders = async () => (await listed()).map((o: any, i: number) => (i % 2 && from[(i - 1) / 2] ? { ...o, acquisition: JSON.stringify({ source: "google", medium: "ad", campaign: `ad-${from[(i - 1) / 2]}`, landingPage: "/", firstSeenAt: o.createdAt }) } : o));
  }
}

// Marketing › Channels (`?page=channels`, `channels/google`): a shop selling from four places, two products to fix and
// Reddit added by hand (`?channels=new`: nothing connected, added or sold yet). Changes stay in memory.
if ((new URLSearchParams(location.search).get("page") || "").startsWith("channels") && new URLSearchParams(location.search).get("busy")) {
  const api = adminApi as any;
  const fresh = new URLSearchParams(location.search).get("channels") === "new";
  const settings = api.getSettings;
  api.getSettings = async () => ({ ...(await settings()), ...(fresh ? {} : { channelPlaces: { reddit: new Date(Date.now() - 6 * 86_400_000).toISOString() } }) });
  api.setChannelPlaces = async () => {};
  if (fresh) {
    api.social = async (step: string) => (step === "status" ? { enabled: false, networks: [] } : { posts: [] });
    const visits = api.getDailyAnalyticsBetween;
    api.getDailyAnalyticsBetween = async (...a: any[]) => (await visits(...a)).map((r: any) => ({ ...r, sources: { direct: r.visits } }));
  } else {
    const from = ["google", "instagram", "ebay", "pinterest", "google", "reddit", "instagram", ""];
    const listed = api.getFulfillmentOrders;
    api.getFulfillmentOrders = async () => (await listed()).map((o: any, i: number) => (from[i % 8] ? { ...o, referralSource: from[i % 8], ...(from[i % 8] === "ebay" ? { source: "ebay", paymentMethod: "eBay", marketplace: { place: "ebay", orderId: "12-34567-89012", lines: [] } } : {}) } : o));
    const ebay = new URLSearchParams(location.search).get("ebay") || "";
    const amazon = new URLSearchParams(location.search).get("amazon") || "";
    const channels = api.social;
    api.social = async (step: string, ...rest: any[]) => {
      const found = await channels(step, ...rest);
      return step === "status" ? { ...found, networks: [...found.networks, { network: "ebay", name: "eBay", available: true, connected: ebay !== "off" && ebay !== "lost", problem: ebay === "lost" ? "lost" : null, accountName: "examplepress", places: [], catalog: null, canSendCatalog: false, canPost: false },
        { network: "amazon", name: "Amazon", available: true, connected: amazon !== "off" && amazon !== "lost", problem: amazon === "lost" ? "lost" : null, accountName: "Example Press", places: [], catalog: null, canSendCatalog: false, canPost: false }] } : found;
    };
    const { sampleMarket, sampleAmazon } = await import("./sampleMarket");
    const atEbay = sampleMarket(ebay, () => api.getAllBooks()), atAmazon = sampleAmazon(amazon, () => api.getAllBooks());
    api.marketplaces = async (step: string, args: any = {}) => {
      if (step !== "status") return (args.place === "amazon" ? atAmazon : atEbay)(step, args);
      const both: any = await atEbay(step), more: any = await atAmazon(step);
      return { ...both, places: [...both.places, more.place], listings: [...both.listings, ...more.listings] };
    };
    const visits = api.getDailyAnalyticsBetween;
    api.getDailyAnalyticsBetween = async (...a: any[]) => (await visits(...a)).map((r: any, i: number) => ({ ...r, sources: { ...r.sources, pinterest: 2 + (i % 4), reddit: i % 3 } }));
    const books = api.getAllBooks;
    api.getAllBooks = async () => (await books()).map((b: any) => (b.id === "candle" ? { ...b, photos: (b.photos || []).slice(0, 1).map((p: any) => ({ ...p, width: 320, height: 320 })) } : b.id === "stool" ? { ...b, photos: [], photoUrl: "" } : b));
  }
}

// Analytics › Your reports and Notes: three saved reports and four notes with `?busy=1`; nothing saved yet without it.
{
  const { reportsStore } = await import("../app/admin/reports/reportsStore");
  const ago = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
  const full = new URLSearchParams(location.search).get("busy") !== null;
  let reports: any[] = full ? [
    { id: "r1", name: "Best sellers to new people", measure: "sales", by: "product", period: "90d", who: "new" },
    { id: "r2", name: "Sales month by month", measure: "sales", by: "month", period: "365d", who: "everyone" },
    { id: "r3", name: "Where orders go", measure: "orders", by: "country", period: "90d", who: "everyone" },
  ] : [];
  let notes: any[] = full ? [
    { id: "n1", kind: "offer", title: "Gift boxes 10% off", day: ago(4), until: ago(0) },
    { id: "n2", kind: "closed", title: "Closed, storm", day: ago(11) },
    { id: "n3", kind: "newsletter", title: "Newsletter went out", day: ago(20) },
    { id: "n4", kind: "event", title: "Winter market", day: ago(46), until: ago(44) },
  ] : [];
  reportsStore.loadReports = async () => reports;
  reportsStore.loadNotes = async () => notes;
  reportsStore.changeReports = async (change) => { reports = change(reports); return reports; };
  reportsStore.changeNotes = async (change) => { notes = change(notes); return notes; };
}

// Online store › Languages: Spanish nearly written, French done, German off (`?languages=new`: nothing written yet).
if (new URLSearchParams(location.search).get("page") === "languages") {
  const q = new URLSearchParams(location.search), api = adminApi as any, read = api.getSettings, fresh = q.get("languages") === "new";
  const calls = ((window as any).__adminFixture.calls ||= []);
  const [{ shopInTheme }, { starterTheme }] = await Promise.all([import("../app/admin/shopInTheme"), import("../app/admin/websiteChoice")]);
  const design = shopInTheme(starterTheme("starter-gallery"), { kind: "products" }, { design: {}, info: { name: "Fern & Kiln" } }, "other", []).design;
  const { wordsMark } = await import("../shared/shopLanguages");
  let languages: any = fresh ? {} : { es: true, fr: true };
  const words: any = {};
  const { websiteItems } = await import("../app/admin/languages/languageWork");
  const { getSectionFields, getBlockFields, getBlocksKey, PAGE_TEMPLATES } = await import("../app/admin/ThemeEditorExtensions");
  const schema = { sectionFields: getSectionFields as any, blockFields: getBlockFields as any, blocksKey: getBlocksKey, templates: PAGE_TEMPLATES };
  const list = await api.getAllBooks({ includePrivate: false });
  const write = (r: any, lang: string, keys: string[]) => { r.translations = { ...r.translations, [lang]: { ...Object.fromEntries(keys.map((k) => [k, r[k]])), of: Object.fromEntries(keys.map((k) => [k, wordsMark(r[k])])) } }; };
  let pages: any[] = [{ id: "p1", title: "Our story", slug: "our-story", status: "published", body: "<p>We make everything by hand in a <strong>small workshop</strong> by the harbour.</p><p>Come and say hello on Saturdays.</p>" }];
  if (!fresh) {
    list.forEach((b: any, i: number) => { write(b, "fr", ["title", "description"]); if (i > 3) write(b, "es", ["title", "description"]); else if (i === 1) write(b, "es", ["title"]); });
    pages.forEach((p) => write(p, "fr", ["title", "body"]));
    const site = websiteItems({ design }, pages, { words: [], fields: [] }, schema);
    const all = (from: any[]) => ({ words: from.flatMap((i) => i.parts.map((p: any) => ({ from: p.from, to: p.from }))), fields: [] });
    words.fr = all(site); words.es = all(site.slice(1));
  }
  api.getAllBooks = async () => list;
  api.getPages = async () => pages;
  api.getPosts = async () => [];
  api.getSettings = async () => ({ ...(await read()), design, languages });
  api.getWebsiteWords = async (lang: string) => words[lang] || { words: [], fields: [] };
  api.setShopLanguage = async (lang: string, on: boolean) => { languages = { ...languages, [lang]: on }; calls.push(["setShopLanguage", lang, on]); };
  api.saveWebsiteWords = async (lang: string, next: any) => { words[lang] = next; calls.push(["saveWebsiteWords", lang, next]); };
  api.saveTranslation = async (...args: any[]) => { calls.push(["saveTranslation", ...args]); };
}

// `&empty=1`: a shop on its first day, with nothing made, sold or written yet. Every list page's own first screen.
if (new URLSearchParams(location.search).get("empty") === "1") {
  const api = adminApi as any, none = async () => [];
  for (const list of ["getBooks", "getAllBooks", "getOrders", "getAllOrders", "getFulfillmentOrders", "getRecentFulfillmentOrders", "getGiftCards",
    "getDiscounts", "getRecentEmailLog", "getReviews", "listNewsletterIssues", "getDailyAnalyticsBetween"]) api[list] = none;
  api.getAccountEmails = async () => new Set<string>();
}

// ── The designer inside the admin (`?designer=1`): its draft and everything it saves stay in memory, as in studio-fixture.html,
// so a check can walk from an admin page into the designer and back (scripts/designer-links-check.mjs). ──
if (new URLSearchParams(window.location.search).has("designer")) {
  const { createStudioFixture, installFakeStudioApi } = await import("../app/admin/studio/fixture/fakeStudioApi");
  const fixture = createStudioFixture();
  installFakeStudioApi(adminApi, fixture);
  localStorage.setItem((await import("../app/admin/studio/StudioTour")).TOUR_KEY, "1");
  fixture.settings.collections = await (adminApi as any).getCollections();
  // Two blog posts, one of them with a reader's comment waiting.
  const post = (id: string, title: string, slug: string, more: any) => ({ id, kind: "post", title, slug, status: "published", author: "Ana Example", tags: [], excerpt: "", coverImage: "", showInNav: false, showInFooter: false, order: 9, seoTitle: "", metaDescription: "", seoImage: "", ...more });
  fixture.pages.push(
    post("post1", "How we bind a book", "how-we-bind-a-book", { publishedOn: "2026-12-12", commentsOn: true, body: "<p>Every copy is folded, sewn and glued on one long table by the window.</p>" }),
    post("post2", "Spring titles", "spring-titles", { publishedOn: "2026-12-20", status: "draft", body: "<p>Four new books are on their way.</p>" }));
  const { blogCommentsData } = await import("../app/admin/BlogComments");
  blogCommentsData.load = async () => [{ id: "c1", pageId: "post1", authorName: "Sam Reader", body: "I never knew the sewing was done by hand. How long does one copy take?", status: "pending", createdAt: "2026-12-28T15:00:00.000Z" }];
  // The same products on both sides, so one can be followed from its own page to the designer and back.
  Object.assign(adminApi, { getSettings: async () => structuredClone(fixture.settings), getBooks: async () => structuredClone(fixture.books), getAllBooks: async () => structuredClone(fixture.books),
    getBook: async (id: string) => structuredClone(fixture.books.find((b: any) => b.id === id) || null) });
}

if (!helperShown) {
  const page = new URLSearchParams(location.search).get("page") || "";
  // The admin walkthrough's welcome opens by itself on a first visit; screens and scripts here skip it unless the
  // address asks for it (`?tour=1`, admin/guides/GuideWelcome.tsx).
  try {
    if (new URLSearchParams(location.search).get("tour") === "1") localStorage.removeItem("lm:admin-tour");
    else localStorage.setItem("lm:admin-tour", "tour-2");
  } catch { /* storage blocked: the welcome may show */ }
  // Back from an app's pretend sign-in: the page finishes it from the address, as in a real shop.
  const back = new URLSearchParams(location.search).get("appSignIn") ? `&appSignIn=${new URLSearchParams(location.search).get("appSignIn")}&appTicket=${new URLSearchParams(location.search).get("appTicket")}` : "";
  history.replaceState(null, "", `/admin?debug=true${back}${page ? `#${page}` : ""}`);
  await import("../main");
}

// Customers › Saved groups keep to this page in the fixture (a few sample groups).
{
  let groups: any[] = [{ id: "g1", name: "Newsletter regulars", seg: "returning", q: "", consent: "subscribed", tag: "", country: "", sort: "recent" },
    { id: "g2", name: "Best customers", seg: "vip", q: "", consent: "all", tag: "", country: "", sort: "spent" },
    { id: "g3", name: "Quiet for a while", seg: "at-risk", q: "", consent: "all", tag: "", country: "", sort: "recent" },
    { id: "g4", name: "Wholesale", seg: "all", q: "", consent: "all", tag: "wholesale", country: "", sort: "recent" }];
  customerGroupsStore.load = async () => groups;
  customerGroupsStore.change = async (change) => (groups = change(groups));
}
if (MANY_ALERTS) {
  const api = adminApi as any, orders = api.getFulfillmentOrders, settings = api.getSettings;
  api.getFulfillmentOrders = async () => (await orders()).map((o: any, i: number) => (i === 1 ? { ...o, disputeStatus: "needs_response" } : o));
  api.getSettings = async () => { const s = await settings(); return { ...s, payments: { ...s.payments, testMode: true } }; };
}
