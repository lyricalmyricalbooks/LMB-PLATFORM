// Stockroom › Sell in person › Till, drawn by the admin itself (mockup "Stockroom-Sell_in_person"): tiles to tap on the
// left, the cart and four payment buttons on the right. A payment button records the sale at once on this device; it is
// stored in the stockroom's records a few seconds later (time to Undo a wrong tap), and waits on the device while there
// is no connection. Rules in till.ts; saves through stockroomWrite.ts (WRITING.md).
import { useEffect, useMemo, useRef, useState } from "react";
import { FAIR_UNDO_MS, readCurrentFair, registerSalesForDay, saveCurrentFair } from "@stockroom/fair-mode.js";
import { localDay } from "@stockroom/calendar-day.js";

import { ChevronDown, PauseCircle, ShoppingBag, UserPlus, X } from "lucide-react";
import { usePhotoFinder } from "../productPhotos";
import { Initials, Photo } from "../riso/board";
import { Dialog, InkButton, PageActions, PrimaryButton, SecondaryButton, TextField } from "../riso/components";
import { useShopWords } from "../shopWords";
import type { NativePageProps } from "./nativePages";
import { RecordsGate } from "./RecordsGate";
import { stockroomApi, tillOnlyItems, type StockroomRecords } from "./stockroomData";
import { CashCount } from "./CashCount";
import { FairNames } from "./FairNames";
import { rememberFair } from "./recentFairs";
import { TillExtrasDialog } from "./TillExtrasDialog";
import { TillReceiptDialog, type TillReceiptSale } from "./TillReceiptDialog";
import { withExtraSale } from "./tillExtras";
import { MARKET_DAY_SHOWN_KEY, marketDayCard } from "./marketDay";
import { describeResult, stockroomWriteApi } from "./stockroomWrite";
import {
  ALL_METHODS, FREE_COPY, addTillLine, cartLines, findItems, leftFor, money, newTillSale, readQueue, rowId, tillItems,
  totalText, totalsOf, uploadLine, waitingCopies, writeQueue, type Cart, type TillSale,
  addSaleToDay, readTillDay, removeSaleFromDay, toCents, writeTillDay, keepTillDay, retryTillDays,
} from "./till";
import { openCashDrawer } from "./tillDrawer";
import {
  PEOPLE_SETTING, cartOf, cleanSellers, firstName, heldAgo, keepSeller, keepSellers, newSaleKey, readHeld, readOutbox, readSeller, readSellers, readyToTell,
  rewardMinor, soldByDay, spreadReward, tell, writeHeld, writeOutbox, type HeldSale, type Outbox, type TillCan, type TillCustomer,
} from "./tillCounter";
import { TillRefusal, tillCounterApi } from "./tillCounterApi";
import { EndOfDay } from "./TillDay";
import { PaySheet, type PayExtra } from "./TillPay";
import { FindCustomer, HoldDialog, WhoSells, canLine } from "./TillPeople";
import { plainError } from "../plainError";
import "./stockroom.css";
import "./till.css";
import toast from "react-hot-toast";
import { cleanCardCode } from "../../../shared/shopCard";
import { useAdminFeatures } from "../featuresApi";
import { SHOP_CURRENCY } from "../moneySign";
import { useBookingsOn } from "../bookingsApi";
import { CheckInDialog } from "../CheckInDialog";
import { MoreMenu } from "../riso/calm";
import { cleanCheckInCode } from "../../../shared/bookingTimes";

const RETRYABLE = new Set(["offline", "read-failed", "write-failed"]);
const RETRY_MS = 30_000;

export function TillPage({ load = stockroomApi.load }: Partial<NativePageProps> & { load?: () => Promise<StockroomRecords> }) {
  return <RecordsGate what="the till" load={load}>{(records) => <Till records={records} />}</RecordsGate>;
}

const online = () => (typeof navigator === "undefined" ? true : navigator.onLine !== false);

export function Till({ records, now = () => Date.now() }: { records: StockroomRecords; now?: () => number }) {
  const w = useShopWords();
  const [states, setStates] = useState(records.states);
  const [cart, setCart] = useState<Cart>({});
  const [query, setQuery] = useState("");
  const [queue, setQueueState] = useState<TillSale[]>(() => readQueue());
  const queueRef = useRef(queue);
  const [kept, setKept] = useState(true);
  const [dayKept, setDayKept] = useState(true);
  const [isOnline, setOnline] = useState(online);
  const [last, setLast] = useState<{ num: string; at: number; text: string } | null>(null);
  const [problem, setProblem] = useState("");
  const [payOpen, setPayOpen] = useState(false);
  const [eventOpen, setEventOpen] = useState(false);
  const [dayOpen, setDayOpen] = useState(false);
  const [floatOpen, setFloatOpen] = useState(false);
  const today = localDay(new Date(now()));
  // The morning after a market day: shown once, then marked seen on this device (the old app's key).
  const [marketDay, setMarketDay] = useState(() => {
    let shown = "";
    try { shown = localStorage.getItem(MARKET_DAY_SHOWN_KEY) || ""; } catch { /* storage blocked */ }
    const card = marketDayCard(records, today, shown);
    if (card) try { localStorage.setItem(MARKET_DAY_SHOWN_KEY, card.day); } catch { /* storage blocked */ }
    return card?.title ? card : null;
  });
  const [fair, setFair] = useState(() => readCurrentFair(today)?.name || "");
  const flushing = useRef(false);
  const search = useRef<HTMLInputElement>(null);

  // Bookings on: the till also checks people in (a code typed or scanned into the search box opens it).
  const bookingsOn = useBookingsOn(true);
  const [arrivalCode, setArrivalCode] = useState("");
  const [checkingIn, setCheckingIn] = useState(false);
  const [extras, setExtras] = useState(records.extras || []);
  const [extrasOpen, setExtrasOpen] = useState(false);
  // The stockroom's own cover, else the website's photo of the same product.
  const photoOf = usePhotoFinder();
  const items = useMemo(() => tillItems({ ...records, states, extras }).map((i) => (i.photo ? i : { ...i, photo: photoOf(i) })), [records, states, extras, photoOf]);
  const books = useMemo(() => new Map(records.books.map((b) => [b.id, b])), [records.books]);
  const shown = useMemo(() => findItems(items, query), [items, query]);
  const waiting = useMemo(() => waitingCopies(queue), [queue]);
  const lines = cartLines(cart, items);
  const totals = totalsOf(lines);
  const short = lines.filter((l) => { const item = items.find((i) => i.id === l.id)!; const left = leftFor(item, waiting, cart); return left != null && left < 0; });

  const setQueue = (next: TillSale[]) => { queueRef.current = next; setQueueState(next); setKept(writeQueue(next)); };

  // ── Who's buying, sales on hold and who's selling (the fuller till, tillCounter.ts) ──
  const [customer, setCustomer] = useState<TillCustomer | null>(null);
  const [can, setCan] = useState<TillCan | "loading" | "failed" | null>(null);
  const [findOpen, setFindOpen] = useState(false);
  const asked = useRef("");
  const pickCustomer = (who: TillCustomer | null, known?: TillCan) => {
    setCustomer(who); setFindOpen(false);
    asked.current = who?.email || "";
    setCan(who ? known || "loading" : null);
    if (!who || known) return;
    tillCounterApi.look(who.email).then((c) => { if (asked.current === who.email) setCan(c); },
      (e) => { console.warn("[admin] till customer", e); if (asked.current === who.email) setCan("failed"); });
  };

  // A shop card on the customer's phone (Customers › Shop card): typed, scanned with a hand scanner, or with the camera.
  const cardsOn = useAdminFeatures().on.includes("shopcard");
  const [finding, setFinding] = useState(false);
  const scanCard = async (code: string) => {
    if (finding) return;
    if (!isOnline) { toast.error("Cards need the internet. The sale can go on without a name."); return; }
    setFinding(true);
    try { const { email, name, can: theirs } = await tillCounterApi.person(code); pickCustomer({ email, name, card: true }, theirs); toast.success(`It’s ${name || email}`); }
    catch (e) { if (!(e instanceof TillRefusal)) console.warn("[admin] shop card", e); toast.error(e instanceof TillRefusal ? e.message : "That card couldn’t be read. Try again, or find them by name."); }
    finally { setFinding(false); }
  };

  const [held, setHeldState] = useState<HeldSale[]>(() => readHeld());
  const [holdOpen, setHoldOpen] = useState(false);
  const [heldKept, setHeldKept] = useState(true);
  const setHeld = (next: HeldSale[]) => { setHeldState(next); setHeldKept(writeHeld(next)); };
  const putAside = (name: string): HeldSale => ({ id: `held-${now().toString(36)}-${held.length}`, at: now(), name, cart, customer });
  const hold = (name: string) => { setHeld([...held, putAside(name)]); setCart({}); pickCustomer(null); setHoldOpen(false); };
  /** Bring one back. What is in the cart now takes its place on hold, so nothing is lost. */
  const resume = (one: HeldSale) => {
    const rest = held.filter((h) => h.id !== one.id);
    setHeld(lines.length ? [...rest, putAside(customer ? customer.name : "The other sale")] : rest);
    setCart(one.cart);
    pickCustomer(one.customer);
  };

  const [sellers, setSellers] = useState<string[]>(() => readSellers());
  const [seller, setSellerState] = useState(() => readSeller());
  const [whoOpen, setWhoOpen] = useState(false);
  const setSeller = (name: string) => { setSellerState(name); keepSeller(name); };
  const namesChanged = (value: unknown) => { const names = cleanSellers(value); setSellers(names); keepSellers(names); };
  useEffect(() => {
    let open = true; // an answer that lands after the page is closed is dropped
    stockroomApi.setting(PEOPLE_SETTING).then((value) => { if (open) namesChanged(value); }, () => { /* the names kept on this device stand */ });
    return () => { open = false; };
  }, []);
  const selling = sellers.includes(seller) ? seller : "";

  /** What the server still has to hear about, kept on the device; in memory while the browser refuses to store it. */
  const unsaved = useRef<Outbox[] | null>(null);
  const outbox = () => unsaved.current ?? readOutbox();
  const setOutbox = (next: Outbox[]) => { unsaved.current = writeOutbox(next) ? null : next; };
  const telling = useRef(false);
  async function tellServer() {
    if (telling.current) return;
    telling.current = true;
    try {
      for (const o of outbox().filter((x) => readyToTell(x, now()))) {
        try { if (o.op === "sold") await tillCounterApi.sold(o.key, o.sale || {}); else await tillCounterApi.back(o.key); }
        // Already settled there: asking again won't change it.
        catch (e) { if (!(e instanceof TillRefusal)) return; console.warn("[admin] till", e); }
        setOutbox(outbox().filter((x) => x.key !== o.key || x.op !== o.op));
      }
    } finally { telling.current = false; }
  }

  /** Store every sale old enough to be past its Undo, oldest first. Stops at the first connection problem. */
  async function flush() {
    if (flushing.current) return;
    flushing.current = true;
    try {
      for (const sale of [...queueRef.current]) {
        if (sale.problem || now() - sale.at < FAIR_UNDO_MS) continue;
        for (const line of sale.lines) {
          if (line.stored) continue;
          let result;
          // Not in the catalogue: a till-only item (its tally lives in the catalogue, never in stock records).
          const extra = !books.has(line.bookId);
          try {
            result = extra
              ? await stockroomWriteApi.updateSetting("catalog", withExtraSale(line.bookId, line.rowId, line.qty, line.price))
              : await stockroomWriteApi.saveBookState(line.bookId, addTillLine(sale, line, books.get(line.bookId)));
          }
          catch (error) { console.error("Till sale not stored", error); return; }
          if (extra && (result.status === "saved" || result.status === "unchanged")) {
            line.stored = true;
            setExtras(tillOnlyItems((result as { value: unknown }).value));
            setQueue(queueRef.current.map((s) => (s.num === sale.num && s.at === sale.at ? { ...sale } : s)));
            continue;
          }
          if (result.status === "saved" || result.status === "unchanged") {
            line.stored = true;
            setStates((s) => ({ ...s, [line.bookId]: (result as { state: unknown }).state as Record<string, unknown> }));
            setQueue(queueRef.current.map((s) => (s.num === sale.num && s.at === sale.at ? { ...sale } : s)));
            continue;
          }
          if (result.status === "failed" && RETRYABLE.has(result.reason)) return;
          sale.problem = describeResult(result).text;
          setQueue(queueRef.current.map((s) => (s.num === sale.num && s.at === sale.at ? { ...sale } : s)));
          setProblem(`A sale couldn't be stored: ${sale.problem}`);
          break;
        }
        if (sale.lines.every((l) => l.stored)) {
          if (sale.key) setOutbox(tell(outbox(), {
            op: "sold", key: sale.key, at: now(),
            sale: { email: sale.customer?.email || "", name: sale.customer?.name || "", num: sale.num, paidMinor: sale.paidMinor || 0, soldBy: sale.soldBy || "", day: sale.day, ...(sale.customer?.card ? { scanned: true } : {}) },
          }));
          setQueue(queueRef.current.filter((s) => !(s.num === sale.num && s.at === sale.at)));
        }
      }
    } finally {
      flushing.current = false;
      void tellServer();
    }
  }

  useEffect(() => {
    const up = () => { setOnline(true); void flush(); };
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    void flush();
    const t = window.setInterval(() => { setDayKept(retryTillDays()); if (queueRef.current.length || outbox().length) void flush(); }, RETRY_MS);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); window.clearInterval(t); };
  }, []);

  const add = (id: string, by = 1) => setCart((c) => { const n = Math.max(0, (c[id] || 0) + by); const next = { ...c }; if (n) next[id] = n; else delete next[id]; return next; });

  // The last sale, kept until the next one so a receipt can still be emailed after its Undo has passed.
  const [receipt, setReceipt] = useState<(TillReceiptSale & { at: number }) | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  /** Records the sale. With credit, a gift card or a reward the server takes those first; the answer is why it couldn't. */
  async function charge(method: string, extra: PayExtra = {}): Promise<string | void> {
    if (!lines.length) return;
    const parts = extra.parts || [], key = customer || parts.length ? newSaleKey(now()) : "";
    if (parts.length) {
      setOutbox(tell(outbox(), { op: "trying", key, at: now() }));
      try { await tillCounterApi.spend(key, customer, parts); }
      catch (e) {
        // A plain no took nothing. No answer may have: whatever was taken is given back.
        const no = e instanceof TillRefusal;
        setOutbox(no ? outbox().filter((o) => o.key !== key) : tell(outbox(), { op: "back", key, at: now() }));
        if (no) { if (customer) pickCustomer(customer); return e.message; }
        void tellServer();
        return plainError(e, "Nothing was charged");
      }
    }
    const made = newTillSale(lines, method, fair, now());
    const reward = rewardMinor(parts);
    const sold = reward ? spreadReward(made.lines, reward, () => rowId(made.at)) : made.lines;
    const inShopMoney = sold.filter((l) => l.cur === SHOP_CURRENCY).reduce((n, l) => n + toCents(l.qty * l.price), 0);
    const byCredit = parts.filter((p) => p.kind !== "reward").reduce((n, p) => n + p.minor, 0);
    const sale: TillSale = {
      ...made, lines: sold, ...(extra.tipCents ? { tipCents: extra.tipCents } : {}), ...(extra.tenders ? { tenders: extra.tenders } : {}),
      ...(selling ? { soldBy: selling } : {}), ...(customer ? { customer } : {}), ...(parts.length ? { used: parts } : {}),
      ...(key ? { key, paidMinor: method === FREE_COPY ? 0 : Math.max(0, inShopMoney - byCredit) } : {}),
    };
    setDayKept(keepTillDay(addSaleToDay(readTillDay(sale.day), sale)));
    setQueue([...queueRef.current, sale]);
    if (parts.length) setOutbox(outbox().filter((o) => o.key !== key));
    setCart({});
    setPayOpen(false);
    pickCustomer(null);
    const label = extra.tenders ? (extra.tenders.length === 1 ? extra.tenders[0].method : "Split") : ALL_METHODS.find((m) => m.value === method)?.label || method;
    const tip = sale.tipCents ? ` + ${money(sale.tipCents / 100, lines[0].cur)} tip` : "";
    const cost = totalsOf(sold.map((l) => ({ cur: l.cur, amount: l.qty * l.price })));
    setReceipt({
      at: sale.at, currency: lines[0].cur, total: (lines.reduce((sum, l) => sum + toCents(l.amount), 0) - reward) / 100, tip: (sale.tipCents || 0) / 100, method: label, email: customer?.email,
      lines: lines.map((l) => ({ title: l.title, qty: l.qty, amount: sold.filter((x) => x.bookId === l.id).reduce((n, x) => n + toCents(x.qty * x.price), 0) / 100 })),
    });
    setLast({ num: sale.num, at: sale.at, text: `Sold${customer ? ` to ${firstName(customer)}` : ""} · ${method === FREE_COPY ? totalText(totals) : totalText(cost)}${tip} · ${label}` });
    window.setTimeout(() => { setLast((l) => (l && l.at === sale.at ? null : l)); void flush(); }, FAIR_UNDO_MS + 100);
  }

  function undo() {
    if (!last) return;
    const sale = queueRef.current.find((s) => s.num === last.num && s.at === last.at);
    if (sale && !sale.lines.some((l) => l.stored)) {
      // Said before the sale leaves the device, so its credit is never forgotten.
      if (sale.used?.length && sale.key) { setOutbox(tell(outbox(), { op: "back", key: sale.key, at: now() })); }
      setQueue(queueRef.current.filter((s) => s !== sale));
      if (lines.length) setHeld([...held, putAside(customer ? customer.name : "The next sale")]);
      setCart(cartOf(sale.lines));
      setDayKept(keepTillDay(removeSaleFromDay(readTillDay(sale.day), sale)));
      setReceipt(null);
      const who = sale.customer || null;
      if (sale.used?.length) { setCustomer(who); setCan(who ? "loading" : null); void tellServer().then(() => pickCustomer(who)); } else pickCustomer(who);
    }
    setLast(null);
  }

  const upload = uploadLine({ online: isOnline, waiting: queue.length, kept });
  const stuck = queue.filter((s) => s.problem);
  const know = can && typeof can === "object" ? can : null;
  /** Today's sales for each seller: the stored ones and those still on this device. */
  const soldToday = useMemo(() => {
    if (!whoOpen) return {};
    const books = records.books.map((b) => ({ id: b.id, title: b.title, hist: (states[b.id]?.hist as unknown[]) || [] }));
    const out: Record<string, number> = Object.fromEntries(soldByDay(books, registerSalesForDay(books, today), today).map((s) => [s.name, s.sales]));
    for (const s of queue) if (s.soldBy && s.day === today && !s.lines.some((l) => l.stored)) out[s.soldBy] = (out[s.soldBy] || 0) + 1;
    return out;
  }, [whoOpen, records.books, states, queue, today]);

  return (
    <div className="rp-till">
      {/* Calmer admin plan, part 3: End of day is the page's one button; the rest wait in More. */}
      <PageActions>
        {sellers.length > 0 && (
          <button type="button" className="rp-till-seller" onClick={() => setWhoOpen(true)} aria-label={selling ? `${selling} is selling. Change` : "Who's selling?"}>
            {selling ? <Initials name={selling} size={34} /> : <span className="rp-till-nobody" aria-hidden="true"><UserPlus size={17} /></span>}
            {selling ? selling.split(" ")[0] : "Who's selling?"}<ChevronDown size={16} aria-hidden />
          </button>
        )}
        <MoreMenu actions={[
          !sellers.length && { label: "Who's selling", onSelect: () => setWhoOpen(true) },
          bookingsOn && { label: "Check in a booking", onSelect: () => setCheckingIn(true) },
          { label: "Till-only items", onSelect: () => setExtrasOpen(true) },
          { label: "Cash float", onSelect: () => setFloatOpen(true) },
          { label: "Event settings", onSelect: () => setEventOpen(true) },
        ]} />
        <PrimaryButton onClick={() => setDayOpen(true)}>End of day</PrimaryButton>
      </PageActions>
      {bookingsOn && (checkingIn || !!arrivalCode) && (
        <CheckInDialog first={arrivalCode} onClose={() => { setCheckingIn(false); setArrivalCode(""); }} />
      )}

      {marketDay && (
        <div className="rp-card rp-till-morning" role="status">
          <div><strong>{marketDay.title}</strong><p>{marketDay.detail}</p></div>
          <SecondaryButton size="sm" onClick={() => setMarketDay(null)}>Got it</SecondaryButton>
        </div>
      )}

      <section className="rp-till-shelf" aria-label={w("Books")}>
        <input ref={search} type="search" className="rp-till-search" placeholder={cardsOn ? "Search, or scan a product or a card…" : "Search or scan a barcode…"} aria-label={cardsOn ? "Search, or scan a product or a card" : "Search or scan a barcode"} aria-busy={finding || undefined}
          value={query} onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            const card = cardsOn ? cleanCardCode(query) : "";
            if (card) { void scanCard(card); setQuery(""); return; }
            const hit = findItems(items, query);
            if (hit.length === 1) { add(hit[0].id); setQuery(""); return; }
            const arrival = bookingsOn && !hit.length ? cleanCheckInCode(query) : "";
            if (arrival) { setArrivalCode(arrival); setQuery(""); }
          }} />
        {shown.length === 0
          ? <p className="rp-till-none">{items.length ? `Nothing matches “${query}”.` : w("No books in the stockroom yet.")}</p>
          : <ul className="rp-till-grid">
            {shown.map((item) => {
              const left = leftFor(item, waiting, cart);
              const inCart = cart[item.id] || 0;
              return (
                <li key={item.id}>
                  <button type="button" className="rp-till-tile" data-in-cart={inCart ? "" : undefined} onClick={() => add(item.id)}
                    aria-label={`Add ${item.title}, ${money(item.price, item.cur)}${left != null ? `, ${left > 0 ? `${left} left` : "sold out"}` : ""}${inCart ? `, ${inCart} in the cart` : ""}`}>
                    <span className="rp-till-cover" data-tone={item.tone} data-photo={item.photo ? "" : undefined} aria-hidden="true">{item.photo ? <img src={item.photo} alt="" loading="lazy" /> : item.initials}{inCart > 0 && <span className="rp-till-count">{inCart}</span>}</span>
                    <span className="rp-till-title">{item.title}</span>
                    <span className="rp-till-meta">
                      <span>{money(item.price, item.cur)}</span>
                      {left != null && <span data-out={left <= 0 ? "" : undefined}>{left > 0 ? `${left} left` : "Sold out"}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>}
      </section>

      {lines.length > 0 && (
        <button type="button" className="rp-till-jump" onClick={() => setPayOpen(true)}>
          <span>{lines.reduce((n, l) => n + l.qty, 0)} in the cart · {totalText(totals)}</span><span>Charge</span>
        </button>
      )}

      <aside className="rp-till-side">
        <section className="rp-till-cart" aria-label="Cart">
          <div className="rp-till-cart-top">
            <h2 className="rp-till-cart-title">Cart{lines.length > 0 && <span>{lines.reduce((n, l) => n + l.qty, 0)}</span>}</h2>
            {lines.length > 0 && <button type="button" className="rp-till-hold" onClick={() => (customer ? hold(customer.name) : setHoldOpen(true))}><PauseCircle size={18} aria-hidden />Hold</button>}
          </div>
          {customer
            ? <div className="rp-till-who">
              <Initials name={customer.name || customer.email} size={46} />
              <div><strong>{customer.name || customer.email}</strong><p role="status">{canLine(can, customer)}</p></div>
              <button type="button" onClick={() => pickCustomer(null)} aria-label={`Take ${customer.name || customer.email} off this sale`}><X size={18} aria-hidden /></button>
            </div>
            : (lines.length > 0 || cardsOn) && <button type="button" className="rp-till-addwho" onClick={() => setFindOpen(true)}><UserPlus size={18} aria-hidden />Add the customer</button>}
          {lines.length === 0
            ? <div className="rp-till-empty"><span aria-hidden="true"><ShoppingBag size={26} /></span><p>{w("Tap a book to add it.")}</p></div>
            : <ul className="rp-till-lines">
              {lines.map((l) => (
                <li key={l.id}>
                  <Photo src={items.find((i) => i.id === l.id)?.photo} name={l.title} size={44} />
                  <span className="rp-till-line-name">{l.title}<span className="rp-sr-only"> × {l.qty}</span></span>
                  <span className="rp-till-step">
                    <button type="button" onClick={() => add(l.id, -1)} aria-label={`One less ${l.title}`}>−</button>
                    <b aria-hidden="true">{l.qty}</b>
                    <button type="button" onClick={() => add(l.id, 1)} aria-label={`One more ${l.title}`}>+</button>
                  </span>
                  <span className="rp-till-line-amt">{money(l.amount, l.cur)}</span>
                </li>
              ))}
            </ul>}
          {short.length > 0 && <p className="rp-till-warn" role="status">{w(`More copies than on hand: ${short.map((l) => l.title).join(", ")}. The sale still records.`)}</p>}
          <p className="rp-till-total"><span>Total</span><strong>{totalText(totals)}</strong></p>
        </section>

        <section className="rp-till-pay" id="rp-till-pay" aria-label="Take payment">
          <InkButton size="lg" disabled={!lines.length} onClick={() => setPayOpen(true)}>Charge {totalText(totals)}</InkButton>
        </section>

        {held.length > 0 && (
          <section className="rp-till-held" aria-label="On hold">
            <h3>On hold</h3>
            {held.map((h) => {
              const things = cartLines(h.cart, items);
              const count = things.reduce((n, l) => n + l.qty, 0);
              return (
                <button type="button" key={h.id} onClick={() => resume(h)}>
                  <span className="rp-till-two" aria-hidden="true">{things.slice(0, 2).map((l) => <Photo key={l.id} src={items.find((i) => i.id === l.id)?.photo} name={l.title} size={42} />)}</span>
                  <span><strong>{h.name}</strong><span>{count} {count === 1 ? "thing" : "things"}, {totalText(totalsOf(things))}</span></span>
                  <time>{heldAgo(h.at, now())}</time>
                </button>
              );
            })}
          </section>
        )}
        {!heldKept && <p className="rp-till-warn" role="alert">This device couldn't save the sales on hold. Keep this page open until they are paid.</p>}

        {last && (
          <p className="rp-till-sold" role="status">
            <span>{last.text}</span>
            <SecondaryButton size="sm" onClick={undo}>Undo</SecondaryButton>
          </p>
        )}
        {receipt && (
          <div className="rp-till-receipt">
            <SecondaryButton size="sm" disabled={!isOnline} onClick={() => setReceiptOpen(true)}>Email a receipt</SecondaryButton>
            {!isOnline && <span>Receipts need a signal.</span>}
          </div>
        )}
        <p className="rp-till-upload" data-tone={upload.tone} role="status"><i aria-hidden="true" />{upload.text}</p>
        {!dayKept && <p className="rp-till-warn" role="alert">This device couldn't save today's cash and tips. Keep this page open, and note the End of day figures before closing it.</p>}
        {stuck.length > 0 && (
          <div className="rp-till-stuck" role="alert">
            <p>{problem || "A sale couldn't be stored."} It stays on this device until it is stored.</p>
            <SecondaryButton size="sm" onClick={() => { setQueue(queueRef.current.map((s) => ({ ...s, problem: undefined }))); setProblem(""); void flush(); }}>Try again</SecondaryButton>
          </div>
        )}
      </aside>

      <PaySheet open={payOpen && lines.length > 0} totals={totals} customer={customer} can={know} online={isOnline} onClose={() => setPayOpen(false)} onCharge={charge} />

      {findOpen && <FindCustomer online={isOnline} onClose={() => setFindOpen(false)} onPick={pickCustomer} onCard={cardsOn ? (code) => { setFindOpen(false); void scanCard(code); } : undefined} />}
      {holdOpen && <HoldDialog onClose={() => setHoldOpen(false)} onHold={hold} />}
      {whoOpen && <WhoSells names={sellers} now={selling} sold={soldToday} onClose={() => setWhoOpen(false)} onPick={(n) => { setSeller(n); setWhoOpen(false); }} onNames={namesChanged} />}

      {receipt && receiptOpen && <TillReceiptDialog sale={receipt} onClose={() => setReceiptOpen(false)} />}

      <TillExtrasDialog open={extrasOpen} onClose={() => setExtrasOpen(false)} extras={extras} onSaved={setExtras}
        currency={String(records.books[0]?.currency || SHOP_CURRENCY)} />

      <CashFloatDialog open={floatOpen} day={today} now={now} onClose={() => setFloatOpen(false)} />

      <EventDialog open={eventOpen} fair={fair} onClose={() => setEventOpen(false)}
        onSave={(name) => { setFair(saveCurrentFair(name, today) || ""); rememberFair(name); setEventOpen(false); }} />

      <EndOfDay open={dayOpen} onClose={() => setDayOpen(false)} records={records} states={states} day={today} fair={fair} waiting={queue.length} />
    </div>
  );
}

/** The cash in the drawer at the start of today, kept on this device. Changing it keeps the sales already counted. */
function CashFloatDialog({ open, day, now, onClose }: { open: boolean; day: string; now: () => number; onClose: () => void }) {
  const [value, setValue] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!open) return;
    const drawer = readTillDay(day).drawer;
    setValue(drawer ? (drawer.openingFloatCents / 100).toFixed(2) : "");
    setFailed(false);
  }, [open, day]);
  const amount = Number(value);
  const ready = value.trim() !== "" && Number.isFinite(amount) && amount >= 0;
  const save = () => {
    if (!ready) return;
    const record = readTillDay(day);
    const drawer = record.drawer
      ? { ...record.drawer, openingFloatCents: toCents(amount) }
      : openCashDrawer({ id: day, openingFloatCents: toCents(amount), currency: SHOP_CURRENCY, openedBy: "till", openedAt: new Date(now()).toISOString() });
    if (writeTillDay({ ...record, drawer })) onClose(); else setFailed(true);
  };
  return (
    <Dialog open={open} onClose={onClose} title="Cash float" description="Count what is in the drawer before you start selling."
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton onClick={save} aria-disabled={!ready || undefined}>Save</PrimaryButton></>}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }}>
        {open && <CashCount label="Cash in the drawer at the start" value={value} onChange={setValue} hint="Kept on this device for today. End of day checks your count against it." />}
      </form>
      {failed && <p className="rp-till-sheet-warn" role="alert">This browser wouldn't save it. Turn off private browsing and try again.</p>}
    </Dialog>
  );
}

function EventDialog({ open, fair, onClose, onSave }: { open: boolean; fair: string; onClose: () => void; onSave: (name: string) => void }) {
  const [name, setName] = useState(fair);
  useEffect(() => { if (open) setName(fair); }, [open]);
  return (
    <Dialog open={open} onClose={onClose} title="Event settings"
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton onClick={() => onSave(name)}>Save</PrimaryButton></>}>
      <form onSubmit={(e) => { e.preventDefault(); onSave(name); }}>
        <TextField label="Where you're selling today" hint="Shown with each sale. Forgotten tomorrow." maxLength={80} value={name}
          placeholder="Harbour Fair" onChange={(e) => setName(e.target.value)} />
        {open && <FairNames value={name} onPick={setName} />}
      </form>
    </Dialog>
  );
}
