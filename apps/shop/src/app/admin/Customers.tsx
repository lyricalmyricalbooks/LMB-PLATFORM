import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { adminApi } from "./api";
import { copyText } from "./clipboard";
import { getOrdersCached } from "./ordersCache";
import { useShopWords } from "./shopWords";
import { groupNameProblem, matchingGroup, removeGroup, saveGroup, type CustomerGroup, type GroupFilters } from "./customerGroups";
import { inGroup } from "../../shared/customerGroups";
import { customerGroupsStore } from "./customerGroupsStore";
import {
  buildCustomers, withMovedCustomers, withBookings, withInPerson, consentOf, customerCountries, customerStats, customersToCsv, parseTags, SEGMENT_LABELS,
  type Consent, type CustomerRow, type CustomerSegment, type InPersonBuying, type StockroomBuyer,
} from "./customerInsights";
import {
  ActionMenu, PageActions, PageHead, Dialog, EmptyState, ErrorState, GhostButton, LoadingState, Pagination, PrimaryButton, SearchField,
  SecondaryButton, TextField, useConfirm,
} from "./riso/components";
import { Board, BoardTile, Donut, FilterTabs, Initials, InitialsStack, ListCard, Photo, RowBar } from "./riso/board";
import { MoreMenu } from "./riso/calm";
import { usePhone } from "./usePhone";
import { bestCustomers, dayWords, lastBought, namesInLine, quietCustomers } from "./customerBoard";
import { channelWords } from "./channelWords";
import { usePhotoFinder } from "./productPhotos";
import "./customers.css";
import { MONEY_SIGN } from "./moneySign";
import { combinedAdmin } from "./combined";
import { bookingsAdmin, readBookingsBetween, useBookingsOn, type Booking, type PackRow } from "./bookingsApi";
import { moneyText } from "./bookingsView";
import type { BookAgain } from "./BookingWindows";
import { useShopSells } from "./shopWords";
import { sellsServices } from "../../shared/shopSells";
import { emailHash } from "./emailHash";
import type { CustomerNote } from "./customers/CustomerNotes";
import { CustomerPage } from "./customers/CustomerPage";
import { TagDialog } from "./customers/TagDialog";
import { shopDay } from "./shopMoments";

const money = (n: number) => `${MONEY_SIGN}${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// Opened rarely, so it loads only when asked for (plan 3.1).
const CustomerMoveDialog = lazy(() => import("./ShopMoveDialogs").then(m => ({ default: m.CustomerMoveDialog })));
// Book again (services plan, phase 5): the New booking window from Bookings, loaded only when asked for.
const BookAgainDialog = lazy(() => import("./BookingWindows").then(m => ({ default: m.BookAgainDialog })));
const PAGE_SIZE = 25;
type Sort = "spent" | "orders" | "recent" | "name";
const SORTS: Record<Sort, string> = { spent: "Most spent", orders: "Most orders", recent: "Most recent", name: "Name A to Z" };
type Note = { note: string; tags: string[]; phone?: string };
/** How far back and ahead the Customers page reads bookings: a year back, six months ahead. */
const BOOKINGS_BACK_DAYS = 365, BOOKINGS_AHEAD_DAYS = 183;
const shortDate = (at: number | string) => shopDay(at);

export { emailHash };

/** `#customers?q=…` prefills the search (global search links here). */
const hashQuery = () => {
  try { return new URLSearchParams(window.location.hash.split("?")[1] || "").get("q") || ""; } catch { return ""; }
};

/** "3 sales · CA$120.00 · last Nov 2, 2026 · Fairs and markets, In person": one buyer's in-person sales in a line. */
function inPersonLine(p: InPersonBuying): string {
  const spend = Object.entries(p.spend).map(([cur, n]) => moneyText(Math.round(n * 100), cur)).join(" + ");
  const last = p.last ? new Date(`${p.last}T12:00:00`).toLocaleDateString("en-CA", { day: "numeric", month: "short", year: "numeric" }) : "";
  return [`${p.sales} ${p.sales === 1 ? "sale" : "sales"}`, spend, last && `last ${last}`, [...new Set(p.channels.map(channelWords))].join(", ")].filter(Boolean).join(" · ") + ".";
}

export function Customers({ initialQuery, withAccount: startWithAccount = false, openKey = null, onOpen, onOpenOrder, shopName = "" }: {
  initialQuery?: string;
  /** Opened from Settings › Customer accounts (`#customers?has=account`), on the people who have one. */
  withAccount?: boolean;
  /** Whose page is open: their email in small letters (`#customers/<email>`), or null for the list. */
  openKey?: string | null; onOpen: (key: string | null) => void; onOpenOrder: (id: string) => void; shopName?: string;
}) {
  const phone = usePhone();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [seg, setSeg] = useState<"all" | CustomerSegment>("all");
  const [q, setQ] = useState(() => initialQuery || hashQuery());
  const [sort, setSort] = useState<Sort>("spent");
  const [consentFilter, setConsentFilter] = useState<"all" | Consent>("all");
  const [tagFilter, setTagFilter] = useState("");
  const [country, setCountry] = useState("");
  // Who has an account on the website. Kept out of saved groups: a newsletter group is worked out without it.
  const [accounts, setAccounts] = useState<Set<string> | null>(null);
  const [onlyAccounts, setOnlyAccounts] = useState(startWithAccount);
  const [page, setPage] = useState(1);
  // People ticked on the list, by key. On a phone the boxes show only while picking.
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [picking, setPicking] = useState(false);
  const [tagging, setTagging] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [consent, setConsent] = useState<{ subscribed: Set<string>; optedOutHashes: Set<string> | null } | null>(null);
  const [hashes, setHashes] = useState<Map<string, string>>(new Map());
  const [notes, setNotes] = useState<Map<string, Note>>(new Map());
  // The stored notes as read, for the customers brought over who haven't ordered here yet.
  const [noteRows, setNoteRows] = useState<{ email?: string; name?: string; place?: string; note?: string }[]>([]);
  const [notesState, setNotesState] = useState<"loading" | "ok" | "failed">("loading");
  const [ask, confirmNode] = useConfirm();
  const w = useShopWords();
  // Saved groups: the filters below under a name (customerGroups.ts), kept on the shop's account.
  const [groups, setGroups] = useState<CustomerGroup[]>([]);
  const [naming, setNaming] = useState<string | null>(null);
  const [groupBusy, setGroupBusy] = useState(false);
  // Bookings (beta): who booked, read once when the shop has Bookings. A failed read just leaves them out.
  const bookingsOn = useBookingsOn(true);
  const [bookings, setBookings] = useState<Booking[]>([]);
  // Packs of visits (read through the server: no browser may read them), for the client card. A failed read leaves them out.
  const [packs, setPacks] = useState<PackRow[]>([]);
  const [bookingsRead, setBookingsRead] = useState(0);
  useEffect(() => {
    if (!bookingsOn) return;
    let alive = true;
    const now = Date.now();
    readBookingsBetween(new Date(now - BOOKINGS_BACK_DAYS * 86_400_000).toISOString(), new Date(now + BOOKINGS_AHEAD_DAYS * 86_400_000).toISOString())
      .then((rows) => { if (alive) setBookings(rows); }).catch(() => { if (alive) setBookings([]); });
    bookingsAdmin<{ packs: PackRow[] }>("packs").then((a) => { if (alive) setPacks(a.packs || []); }).catch(() => { if (alive) setPacks([]); });
    return () => { alive = false; };
  }, [bookingsOn, bookingsRead]);
  const servicesShop = sellsServices(useShopSells());
  // A services shop's own names for the people who only booked or were brought over.
  const segLabel = (seg: CustomerSegment) => (servicesShop && seg === "booked" ? "Booked" : servicesShop && seg === "moved" ? "Brought over" : SEGMENT_LABELS[seg]);
  const [bookAgain, setBookAgain] = useState<BookAgain | null>(null);

  useEffect(() => { if (initialQuery !== undefined) setQ(initialQuery); }, [initialQuery]);

  const load = async (force = false) => {
    setFailed(false); setLoading(true);
    try { setOrders(await getOrdersCached({ force })); }
    catch (e) { console.error(e); setFailed(true); toast.error("Customers could not be loaded"); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    load();
    adminApi.getMarketingConsent().then(setConsent).catch(() => setConsent(null));
    adminApi.getAccountEmails().then(setAccounts).catch(() => { setAccounts(null); setOnlyAccounts(false); });
    loadNotes();
    customerGroupsStore.load().then(setGroups).catch(() => setGroups([]));
  }, []);
  const loadNotes = () => {
    setNotesState("loading");
    adminApi.listCustomerNotes()
      .then((rows) => { setNoteRows(rows); setNotes(new Map(rows.map((r) => [r.id, { note: r.note || "", tags: r.tags || [], phone: r.phone || "" }]))); setNotesState("ok"); })
      .catch((e) => { console.error(e); setNotesState("failed"); });
  };

  // Calmer admin, choice C: with the stockroom in this admin, its buyers in person join this list (owner only; a refusal
  // or a failed read just leaves them out).
  const [buyers, setBuyers] = useState<StockroomBuyer[]>([]);
  useEffect(() => {
    if (!combinedAdmin()) return;
    let alive = true;
    Promise.all([import("./stockroom/stockroomData"), import("./stockroom/customers")])
      .then(async ([data, list]) => list.buildCustomers(await data.stockroomApi.load()).customers)
      .then((rows) => { if (alive) setBuyers(rows); }, () => { if (alive) setBuyers([]); });
    return () => { alive = false; };
  }, []);
  const all = useMemo(() => withInPerson(withBookings(withMovedCustomers(buildCustomers(orders), noteRows), bookings), buyers), [orders, noteRows, bookings, buyers]);
  useEffect(() => {
    let alive = true;
    Promise.all(all.map(async (c) => [c.key, await emailHash(c.key)] as const))
      .then((pairs) => { if (alive) setHashes(new Map(pairs)); }).catch(() => {});
    return () => { alive = false; };
  }, [all]);

  const consentFor = (c: CustomerRow): Consent => consent ? consentOf(c.email, consent.subscribed, consent.optedOutHashes, hashes.get(c.key)) : "none";
  const noteFor = (c: CustomerRow): Note | undefined => { const h = hashes.get(c.key); return h ? notes.get(h) : undefined; };
  const hasAccount = (c: CustomerRow) => !!accounts?.has(c.key);
  const withAccount = useMemo(() => all.filter(hasAccount).length, [all, accounts]);
  const allTags = useMemo(() => Array.from(new Set(Array.from(notes.values()).flatMap((n) => n.tags))).sort(), [notes]);

  const stats = useMemo(() => customerStats(all), [all]);
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: all.length, vip: 0, "vip-lapsed": 0, returning: 0, new: 0, "at-risk": 0, moved: 0, booked: 0, "in-person": 0 };
    all.forEach((x) => { c[x.segment]++; if (x.segment !== "returning" && x.orderCount >= 2) c.returning++; if (x.inPerson && x.segment !== "in-person") c["in-person"]++; });
    return c;
  }, [all]);

  const countries = useMemo(() => customerCountries(all), [all]);

  const rows = useMemo(() => {
    const filters = { seg, q, consent: consentFilter, tag: tagFilter, country };
    return all
      // The same rule picks who a newsletter to a saved group reaches (src/shared/customerGroups.ts).
      .filter((c) => inGroup(c, filters, { consent: consentFor(c), tags: noteFor(c)?.tags || [] }) && (!onlyAccounts || hasAccount(c)))
      .sort((a, b) =>
        sort === "orders" ? b.orderCount - a.orderCount
        : sort === "recent" ? b.lastOrderAt - a.lastOrderAt
        : sort === "name" ? (a.name || a.email).localeCompare(b.name || b.email)
        : b.totalSpent - a.totalSpent);
  }, [all, seg, country, q, sort, consentFilter, tagFilter, consent, hashes, notes, onlyAccounts, accounts]);

  useEffect(() => setPage(1), [seg, country, q, sort, consentFilter, tagFilter, onlyAccounts]);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const pageRows = rows.slice((Math.min(page, pageCount) - 1) * PAGE_SIZE, Math.min(page, pageCount) * PAGE_SIZE);

  // How many filters the Filter menu holds right now (segments the tiles don't show, consent, tag, country).
  const extraFilters = (["vip-lapsed", "moved", "booked", "in-person"].includes(seg) ? 1 : 0) + (consentFilter !== "all" ? 1 : 0) + (tagFilter ? 1 : 0) + (country ? 1 : 0) + (onlyAccounts ? 1 : 0);
  const filtered = seg !== "all" || !!q.trim() || consentFilter !== "all" || !!tagFilter || !!country || onlyAccounts;
  const current: GroupFilters = { seg, q, consent: consentFilter, tag: tagFilter, country, sort };
  const currentGroup = filtered && !onlyAccounts ? matchingGroup(groups, current) : null;
  const applyGroup = (id: string) => {
    const g = groups.find((x) => x.id === id);
    if (!g) return;
    setSeg(g.seg as any); setQ(g.q); setConsentFilter(g.consent as any); setTagFilter(g.tag); setCountry(g.country); setOnlyAccounts(false); setSort(g.sort);
  };
  const storeGroups = async (next: CustomerGroup[], done: string) => {
    setGroupBusy(true);
    try { await customerGroupsStore.save(next); setGroups(next); toast.success(done); return true; }
    catch (e) { console.error(e); toast.error("The groups couldn't be saved. Try again."); return false; }
    finally { setGroupBusy(false); }
  };
  const nameProblem = naming === null ? null : groupNameProblem(naming, groups);
  const saveNamed = async () => {
    if (naming === null || nameProblem) return;
    if (await storeGroups(saveGroup(groups, naming, current, () => crypto.randomUUID().slice(0, 12)), `Saved “${naming.trim()}”`)) setNaming(null);
  };
  const deleteGroup = async (g: CustomerGroup) => {
    if (!(await ask({ title: `Delete “${g.name}”?`, message: "Only the saved group goes. No customer is changed.", confirmLabel: "Delete group" }))) return;
    await storeGroups(removeGroup(groups, g.id), "Group deleted");
  };
  const clearFilters = () => { setSeg("all"); setQ(""); setConsentFilter("all"); setTagFilter(""); setCountry(""); setOnlyAccounts(false); };

  // The ticked people, or everyone the filters show.
  const exporting = picked.size ? all.filter((c) => picked.has(c.key)) : rows;
  const exportCsv = () => {
    if (!exporting.length) return toast.error("Nothing to export");
    const blob = new Blob([customersToCsv(exporting, consentFor, (c) => noteFor(c)?.tags || [])], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `customers-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    URL.revokeObjectURL(url);
    setExportOpen(false);
  };

  // A customer opens on a page of their own (customers/CustomerPage.tsx). Someone only just added by a new order or
  // booking isn't on the list yet, so the page says so instead of staying blank.
  const openCustomer = (c: CustomerRow) => onOpen(c.key);
  const one = openKey ? all.find((c) => c.key === openKey.trim().toLowerCase()) || null : null;
  const storedNote = useMemo((): CustomerNote | null => {
    if (!one || notesState !== "ok" || !hashes.has(one.key)) return null;
    const n = noteFor(one);
    return { note: n?.note || "", tags: n?.tags || [], phone: n?.phone || "" };
  }, [one, notesState, hashes, notes]); // eslint-disable-line react-hooks/exhaustive-deps
  const keepNote = async (c: CustomerRow, next: CustomerNote) => {
    const id = hashes.get(c.key) || await emailHash(c.key);
    const data = { email: c.key, note: next.note.slice(0, 5000), tags: next.tags, phone: next.phone.trim().slice(0, 40) };
    await adminApi.saveCustomerNote(id, data);
    setNotes((m) => new Map(m).set(id, { note: data.note, tags: data.tags, phone: data.phone }));
  };

  const pickedRows = all.filter((c) => picked.has(c.key));
  const pick = (keys: string[], on: boolean) => setPicked((s) => { const n = new Set(s); for (const k of keys) { if (on) n.add(k); else n.delete(k); } return n; });
  /** One tag on, or off, everyone ticked. Each person's own note stays as it is. */
  const tagPicked = async (tag: string, on: boolean, group: boolean) => {
    const changes = pickedRows.map((c) => {
      const n = noteFor(c), have = n?.tags || [];
      const has = have.some((t) => t.toLowerCase() === tag.toLowerCase());
      if (has === on) return null;
      return { c, next: { note: n?.note || "", phone: n?.phone || "", tags: on ? parseTags([...have, tag].join(",")) : have.filter((t) => t.toLowerCase() !== tag.toLowerCase()) } };
    }).filter((x) => x !== null);
    let failed = 0;
    for (let i = 0; i < changes.length; i += 20) {
      const done = await Promise.allSettled(changes.slice(i, i + 20).map((x) => keepNote(x.c, x.next)));
      failed += done.filter((r) => r.status === "rejected").length;
    }
    if (failed) { toast.error(`${failed} of ${pickedRows.length} couldn't be changed. Try again.`); return false; }
    const people = pickedRows.length === 1 ? "1 customer" : `${pickedRows.length} customers`;
    if (!on || !group) { toast.success(on ? `Tagged ${people}` : `Took the tag off ${people}`); return true; }
    const filters: GroupFilters = { seg: "all", q: "", consent: "all", tag, country: "", sort: "spent" };
    return storeGroups(saveGroup(groups, tag, filters, () => crypto.randomUUID().slice(0, 12)), `Tagged ${people} and kept them as the group “${tag}”`);
  };

  const photoOf = usePhotoFinder();
  const best = useMemo(() => bestCustomers(all), [all]);
  const quiet = useMemo(() => quietCustomers(all), [all]);
  const most = useMemo(() => all.reduce((n, c) => Math.max(n, c.totalSpent), 0), [all]);
  // The line under a name: where they are, else their email, then anything worth knowing at a glance.
  const under = (c: CustomerRow) => [[c.city, c.country].filter(Boolean).join(", ") || (c.name ? c.email : ""), ...(noteFor(c)?.tags || [])].filter(Boolean).join(", ");
  const boughtWords = (c: CustomerRow) => c.orderCount ? `${c.orderCount} ${c.orderCount === 1 ? "order" : "orders"}` : c.inPerson ? `${c.inPerson.sales} in person` : segLabel(c.segment);

  if (loading) return <LoadingState label="Loading customers…" />;
  if (failed) return <ErrorState title="Customers could not be loaded" onRetry={() => load(true)} />;

  if (openKey) {
    return (
      <>
        {one ? (
          <CustomerPage key={one.key} customer={one} onBack={() => onOpen(null)} onOpenOrder={onOpenOrder} shopName={shopName} group={segLabel(one.segment)} consent={consentFor(one)} hasAccount={hasAccount(one)}
            note={storedNote} notesState={notesState} onRetryNotes={loadNotes} onSaveNote={(next) => keepNote(one, next)} knownTags={allTags} photoOf={photoOf}
            inPerson={one.inPerson ? inPersonLine(one.inPerson) : undefined} bookingsOn={bookingsOn} services={servicesShop} packs={packs} onBook={setBookAgain} />
        ) : (
          <>
            <PageHead title={openKey} back={{ label: w("Customers"), onClick: () => onOpen(null) }} />
            <EmptyState sketch="rows" title="Not on your list yet" description="People join this list with their first paid order or booking." action={<SecondaryButton onClick={() => onOpen(null)}>See everyone</SecondaryButton>} />
          </>
        )}
        {bookAgain && <Suspense fallback={null}><BookAgainDialog initial={bookAgain} onClose={() => setBookAgain(null)} onBooked={() => setBookingsRead((n) => n + 1)} /></Suspense>}
      </>
    );
  }

  return (
    <div className="rp-stack">
      {/* Calmer admin (4 December 2026): one More menu by the title; the tiles are the segment filters (no tab row repeating
          their counts); one toolbar with search, one Filter menu and the sort. */}
      <PageActions>
        <MoreMenu actions={[
          phone && all.length > 0 && { label: picking ? "Stop picking" : "Pick several", onSelect: () => { setPicking(!picking); setPicked(new Set()); } },
          { label: "Export CSV", onSelect: () => setExportOpen(true) },
          { label: w("Bring customers over"), onSelect: () => setMoveOpen(true) },
        ]} />
      </PageActions>
      {all.length > 0 && (
        <Board label="Your customers at a glance">
          {best ? (
            <BoardTile title="Your best customers" tone="lilac">
              <p className="rp-btile-big" data-size="words">{best.words}</p>
              <ul className="rp-cust-best">{best.people.map((c) => (
                <li key={c.key}><button type="button" onClick={() => openCustomer(c)}><Initials name={c.name || c.email} plain size={46} /><span><strong>{c.name || c.email}</strong><span>{money(c.totalSpent)}</span></span></button></li>
              ))}</ul>
            </BoardTile>
          ) : <BoardTile title="Your best customers" tone="lilac"><p className="rp-btile-big" data-size="words">No website orders yet</p><p className="rp-btile-note">Once someone buys from your website, who buys the most shows here.</p></BoardTile>}
          <BoardTile title="First order or back again" chart="lilac">
            {stats.total ? <Donut share={stats.repeatRate} part="Came back" rest="First order" /> : <p className="rp-btile-empty">Fills in with your first orders.</p>}
          </BoardTile>
          <BoardTile title="Worth a hello" art={quiet.length ? undefined : "chat"} chart="lilac" tone={quiet.length ? "apricot" : undefined}>
            {quiet.length ? <>
              <div className="rp-cust-quiet"><InitialsStack names={quiet.map((c) => c.name || c.email)} />
                <div><strong>{namesInLine(quiet)}</strong><p className="rp-btile-note">{quiet.length === 1 ? `Last order ${shortDate(quiet[0].lastOrderAt)}` : "No order in six months or more"}</p></div></div>
              <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={() => setSeg("at-risk")}>See who</SecondaryButton></div>
            </> : <p className="rp-btile-empty">{stats.total ? "Everyone has ordered in the last six months." : "People who haven’t ordered in six months show here."}</p>}
          </BoardTile>
        </Board>
      )}
      {all.length > 0 && <ListCard label="Customers" head={<>
        <FilterTabs<"all" | CustomerSegment> label="Which customers" value={seg === "vip-lapsed" ? "at-risk" : ["moved", "booked", "in-person"].includes(seg) ? "" : seg} onChange={setSeg}
          tabs={[
            { id: "all", label: "Everyone", count: counts.all },
            { id: "new", label: "New", count: counts.new },
            { id: "returning", label: "Came back", count: counts.returning },
            { id: "vip", label: "Best", count: counts.vip },
            { id: "at-risk", label: "Drifting away", count: counts["at-risk"] + counts["vip-lapsed"] },
          ]} />
        <SearchField label="Search customers" placeholder={phone ? "Search" : "Name, email or city"} value={q} onChange={(e) => setQ(e.target.value)} />
        <ActionMenu label="Filter customers" text={extraFilters ? `Filter · ${extraFilters}` : "Filter"} pressed={extraFilters > 0} actions={[
          ...(counts["vip-lapsed"] ? [{ label: "Best customers drifting away", hint: String(counts["vip-lapsed"]), checked: seg === "vip-lapsed", onSelect: () => setSeg(seg === "vip-lapsed" ? "all" : "vip-lapsed") }] : []),
          ...(counts.moved ? [{ label: segLabel("moved"), hint: String(counts.moved), checked: seg === "moved", onSelect: () => setSeg(seg === "moved" ? "all" : "moved") }] : []),
          ...(counts.booked ? [{ label: segLabel("booked"), hint: String(counts.booked), checked: seg === "booked", onSelect: () => setSeg(seg === "booked" ? "all" : "booked") }] : []),
          ...(counts["in-person"] ? [{ label: segLabel("in-person"), hint: String(counts["in-person"]), checked: seg === "in-person", onSelect: () => setSeg(seg === "in-person" ? "all" : "in-person") }] : []),
          ...(withAccount || onlyAccounts ? [{ label: "Has an account", hint: String(withAccount), checked: onlyAccounts, onSelect: () => setOnlyAccounts(!onlyAccounts) }] : []),
          ...(["subscribed", "none", "opted-out"] as const).map((v) => ({
            label: v === "subscribed" ? "Newsletter: subscribed" : v === "none" ? "Newsletter: not subscribed" : "Newsletter: opted out",
            checked: consentFilter === v, onSelect: () => setConsentFilter(consentFilter === v ? "all" : v),
          })),
          ...allTags.map((t) => ({ label: `Tag: ${t}`, checked: tagFilter === t, onSelect: () => setTagFilter(tagFilter === t ? "" : t) })),
          ...(countries.length > 1 ? countries.map((c) => ({ label: `Country: ${c.country}`, hint: String(c.count), checked: country === c.country, onSelect: () => setCountry(country === c.country ? "" : c.country) })) : []),
          ...groups.map((g) => ({ label: `Group: ${g.name}`, checked: currentGroup?.id === g.id, onSelect: () => (currentGroup?.id === g.id ? clearFilters() : applyGroup(g.id)) })),
          ...(filtered && !currentGroup && !onlyAccounts ? [{ label: "Save these filters as a group", onSelect: () => setNaming("") }] : []),
          ...(currentGroup ? [{ label: `Delete the group “${currentGroup.name}”`, tone: "danger" as const, onSelect: () => { if (!groupBusy) void deleteGroup(currentGroup); } }] : []),
          ...(filtered ? [{ label: "Clear filters", onSelect: clearFilters }] : []),
        ]} />
        <ActionMenu label="Sort customers" text={phone ? "Sort" : SORTS[sort]} actions={(Object.keys(SORTS) as Sort[]).map((id) => ({ label: SORTS[id], checked: sort === id, onSelect: () => setSort(id) }))} />
      </>}>
        {picked.size > 0 && (
          <div className="rp-cust-bulk" role="region" aria-label="Customers you ticked">
            <strong>{picked.size} ticked</strong>
            {picked.size < rows.length && <button type="button" className="rp-cust-all" onClick={() => pick(rows.map((c) => c.key), true)}>Tick all {rows.length}</button>}
            <span>
              <PrimaryButton size="sm" disabled={notesState !== "ok"} onClick={() => setTagging(true)}>Tag them</PrimaryButton>
              <SecondaryButton size="sm" onClick={() => { void copyText(pickedRows.map((c) => c.email).join(", "), picked.size === 1 ? "Email address" : "Email addresses"); }}>Copy emails</SecondaryButton>
              <SecondaryButton size="sm" onClick={() => setExportOpen(true)}>Export</SecondaryButton>
              <GhostButton size="sm" onClick={() => setPicked(new Set())}>Clear</GhostButton>
            </span>
          </div>
        )}
        {pageRows.length ? (
          <table className="rp-listtable rp-cust-table" data-picking={picking || undefined}>
            <caption className="rp-sr-only">Customers</caption>
            <thead className="rp-sr-only"><tr><th scope="col">Tick</th><th scope="col">Initials</th><th scope="col">Customer</th><th scope="col">Orders</th><th scope="col">Share of the most spent</th><th scope="col">Spent</th><th scope="col">Last order</th></tr></thead>
            <tbody>
              {pageRows.map((c) => {
                const bought = c.lastOrderAt ? lastBought(c) : null;
                return (
                  <tr key={c.key} data-open="" onClick={() => openCustomer(c)}>
                    <td className="rp-cust-tick" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Tick ${c.name || c.email}`} checked={picked.has(c.key)} onChange={(e) => pick([c.key], e.target.checked)} /></td>
                    <td className="rp-cust-who"><Initials name={c.name || c.email} /></td>
                    <td><button type="button" className="rp-row-name" onClick={(e) => { e.stopPropagation(); openCustomer(c); }} aria-label={`View ${c.name || c.email}`}>{c.name || c.email || "No name"}</button>
                      <span className="rp-row-sub"><span className="rp-narrow">{boughtWords(c)}{under(c) ? ", " : ""}</span>{under(c)}</span></td>
                    <td className="rp-wide rp-cust-orders">{boughtWords(c)}</td>
                    <td className="rp-wide rp-cust-bar"><RowBar value={c.totalSpent} max={most} /></td>
                    <td className="rp-num">{c.orderCount ? money(c.totalSpent) : ""}</td>
                    <td className="rp-wide">{c.lastOrderAt ? <span className="rp-cust-last"><Photo src={bought ? photoOf(bought) : ""} name={bought?.title} size={42} /><span>Last order<b>{dayWords(c.lastOrderAt, c.daysSinceLast)}</b></span></span> : null}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : <EmptyState inline title="No customers match" description="Try another group, search or filter." action={<SecondaryButton onClick={clearFilters}>Show everyone</SecondaryButton>} />}
        {rows.length > PAGE_SIZE && <Pagination page={Math.min(page, pageCount)} pageCount={pageCount} onPage={setPage} />}
        <p className="rp-cust-foot">{`Money counts paid website orders, refunds taken off${counts.moved || counts.booked ? `. The list also has ${[counts.moved ? "customers you brought over" : "", counts.booked ? "people who booked a time" : ""].filter(Boolean).join(" and ")}` : ""}.`}</p>
      </ListCard>}
      {all.length === 0 && (
        <EmptyState sketch="rows" title="No customers yet" description="Customers appear here after their first paid order."
          action={<SecondaryButton onClick={() => {
            const url = typeof window !== "undefined" ? window.location.origin : "";
            if (url && navigator.clipboard?.writeText) { void navigator.clipboard.writeText(url).then(() => toast.success("Shop link copied")); }
            else if (url) window.open(url, "_blank", "noopener");
          }}>Copy shop link</SecondaryButton>} />
      )}
      {naming !== null && (
        <Dialog open onClose={() => setNaming(null)} title="Save as group" description="Keeps these filters under a name, so you can pick them again from Saved groups."
          footer={<><SecondaryButton onClick={() => setNaming(null)}>Cancel</SecondaryButton><PrimaryButton disabled={groupBusy || !!nameProblem} onClick={() => void saveNamed()}>{groupBusy ? "Saving…" : "Save group"}</PrimaryButton></>}>
          <form onSubmit={(e) => { e.preventDefault(); void saveNamed(); }}>
            <TextField label="Group name" placeholder="e.g. Local regulars" maxLength={60} value={naming} onChange={(e) => setNaming(e.target.value)} data-autofocus
              hint={naming.trim() && nameProblem ? nameProblem : `${rows.length} customer${rows.length === 1 ? "" : "s"} match now. The group updates as customers change.`} />
          </form>
        </Dialog>
      )}
      {bookAgain && <Suspense fallback={null}><BookAgainDialog initial={bookAgain} onClose={() => setBookAgain(null)} onBooked={() => setBookingsRead((n) => n + 1)} /></Suspense>}
      {moveOpen && <Suspense fallback={null}><CustomerMoveDialog services={servicesShop} onClose={() => setMoveOpen(false)} onDone={() => { loadNotes(); adminApi.getMarketingConsent().then(setConsent).catch(() => {}); }} /></Suspense>}
      <Dialog open={exportOpen} onClose={() => setExportOpen(false)} title="Export customers"
        description={`${exporting.length} customer${exporting.length === 1 ? "" : "s"}${picked.size ? " you ticked" : " in the current view"}.`}
        footer={<><SecondaryButton onClick={() => setExportOpen(false)}>Cancel</SecondaryButton><PrimaryButton onClick={exportCsv}>Download CSV</PrimaryButton></>}>
        <p>The file includes a <strong>Consented to marketing</strong> column. Only email marketing (newsletters, offers) to customers marked <strong>Yes</strong> — buying from you is not consent to marketing under Canada's anti-spam law (CASL).</p>
        {!consent && <p className="rp-hint">Newsletter sign-ups couldn't be read, so every customer shows No.</p>}
      </Dialog>

      {tagging && <TagDialog people={pickedRows.length} known={allTags} worn={[...new Set(pickedRows.flatMap((c) => noteFor(c)?.tags || []))]} onClose={() => setTagging(false)}
        onSave={async (tag, on, group) => { const ok = await tagPicked(tag, on, group); if (ok) { setTagging(false); setPicked(new Set()); setPicking(false); } return ok; }} />}
      {confirmNode}
    </div>
  );
}
