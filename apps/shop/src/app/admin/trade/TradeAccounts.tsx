// Customers › Trade accounts (24 December 2026): what shops that resell your products pay, the smallest order they may
// place, what they have bought, and who they are. Their own page is /account/trade; prices are worked out on the server
// (functions/tradeDesk.js), this page only says who and how much.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import type { TradeRules } from "../../../shared/tradeRules";
import { shopProfile } from "../../../lib/shopProfile";
import { moneyText } from "../eventsView";
import { SHOP_CURRENCY } from "../moneySign";
import { loadOrderBooks } from "../ordersStore";
import { plainError } from "../plainError";
import { productPhoto } from "../productPhoto";
import { Bars, BoardTile, FilterTabs, Initials, ListCard, Photo } from "../riso/board";
import { MoreMenu, NotesLine } from "../riso/calm";
import { Palette } from "lucide-react";
import { openInDesigner } from "../studioBridge";
import { EmptyState, ErrorState, LoadingState, PageActions, PrimaryButton, SearchField, SecondaryButton, useConfirm } from "../riso/components";
import { tradeApi, type TradePage } from "./tradeApi";
import { TradeRulesDialog, TradeShopDialog } from "./TradeDialogs";
import { inTab, ladderOf, minimumWords, shownTrade, standing, stepWords, termsWords, tradeBars, tradeRows, type TradeRow, type TradeShop, type TradeTab } from "./tradeView";
import "./trade.css";

const PAGE = 40;
const money = (minor: number) => moneyText(minor, SHOP_CURRENCY).replace(/[.,]00(?=\D*$)/, "");
const TABS: Array<[TradeTab, string]> = [["shops", "Shops"], ["asked", "Asked to join"], ["owes", "Owes you"]];
const NOTHING: Record<TradeTab, [string, string]> = {
  shops: ["No shops yet", "Add the first one, or say yes to a shop that asked."], asked: ["Nobody is waiting", "New asks show here, and we email you."], owes: ["Nobody owes you", "Unpaid invoices from trade orders show here."],
};

export function TradeAccounts({ onOpenCustomer }: { onOpenCustomer: (email: string) => void }) {
  const [page, setPage] = useState<TradePage | null>(null);
  const [failed, setFailed] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [tab, setTab] = useState<TradeTab>("shops");
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [pricing, setPricing] = useState(false);
  const [shop, setShop] = useState<TradeShop | "new" | null>(null);
  const [busy, setBusy] = useState("");
  const [confirm, confirmNode] = useConfirm();
  const alive = useRef(true);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const found = await tradeApi.load();
      if (!alive.current) return;
      setPage(found);
      // A shop waiting for an answer comes first when nobody has been approved yet.
      if (found.shops.length && found.shops.every((s) => s.status === "asked")) setTab("asked");
    } catch { if (alive.current) setFailed(true); }
  }, []);
  useEffect(() => { alive.current = true; void load(); return () => { alive.current = false; }; }, [load]);
  useEffect(() => { void loadOrderBooks().then((books) => { if (alive.current) setPhotos((books || []).map((b: any) => productPhoto(b)).filter(Boolean).slice(0, 4)); }); }, []);

  const rows = useMemo(() => (page ? tradeRows(page.shops, page.orders) : []), [page]);
  const bars = useMemo(() => (page ? tradeBars(rows, page.orders, money) : []), [page, rows]);
  const list = useMemo(() => shownTrade(rows, tab, search), [rows, tab, search]);

  if (failed) return <ErrorState title="Your trade accounts couldn't be loaded" description="Nothing has been changed. Check your connection, then try again." onRetry={() => { void load(); }} />;
  if (!page) return <LoadingState label="Loading…" />;

  const put = (id: string, change: Partial<TradeShop> | null) => setPage((now) => now && ({
    ...now, shops: change === null ? now.shops.filter((s) => s.id !== id) : now.shops.some((s) => s.id === id) ? now.shops.map((s) => (s.id === id ? { ...s, ...change } : s)) : [...now.shops, { id, name: id, status: "approved", createdAt: "", ...change }],
  }));
  const save = async (id: string, change: Partial<TradeShop>, done: string): Promise<boolean> => {
    setBusy(id);
    try { await tradeApi.saveShop(id, change); if (alive.current) put(id, change); if (done) toast.success(done); return true; }
    catch (err) { toast.error(plainError(err, "That didn't save")); return false; }
    finally { if (alive.current) setBusy(""); }
  };
  const saveShop = async (id: string, change: { name: string; terms: number }) => {
    const known = page.shops.find((s) => s.id === id);
    const joins = !known || known.status === "asked";
    if (!(await save(id, { ...change, ...(joins ? { status: "approved" as const } : {}), ...(known ? {} : { createdAt: new Date().toISOString() }) }, joins ? "" : "Saved"))) return false;
    setShop(null);
    if (joins) {
      setTab("shops");
      try { await tradeApi.welcome(id); toast.success(`${change.name} is in. We emailed them where to order.`); }
      catch { toast.error(`${change.name} is in, but the email didn't go. Send them your order page link from More.`); }
    }
    return true;
  };
  const saveRules = async (rules: TradeRules) => {
    try { await tradeApi.saveRules(rules); setPage((now) => now && { ...now, rules }); setPricing(false); toast.success("Trade prices saved"); return true; }
    catch (err) { toast.error(plainError(err, "That didn't save")); return false; }
  };
  const remove = async (r: TradeRow) => {
    const no = r.status === "asked";
    if (!(await confirm({ title: no ? `Say no to ${r.name}?` : `Remove ${r.name}?`, message: no ? "They come off this list. We don't email them." : "They pay your normal prices again. Their orders stay.", confirmLabel: no ? "Say no" : "Remove them", tone: "danger" }))) return;
    setBusy(r.id);
    try { await tradeApi.removeShop(r.id); if (alive.current) put(r.id, null); toast.success(no ? "Taken off the list" : `${r.name} was removed`); }
    catch (err) { toast.error(plainError(err, "That didn't save")); } finally { if (alive.current) setBusy(""); }
  };
  const copyLink = async () => {
    const link = `${shopProfile.siteUrl}/account/trade`;
    try { await navigator.clipboard.writeText(link); toast.success("Link copied. Shops sign in there to order."); } catch { toast(`Your order page: ${link}`); }
  };

  const ladder = ladderOf(page.rules), least = minimumWords(page.rules, money);
  const count = (id: TradeTab) => rows.filter((r) => inTab(r, id)).length;
  const stack = (n: number) => <span className="ta-stack" aria-hidden="true">{Array.from({ length: n }, (_, i) => <Photo key={i} src={photos[i % (photos.length || 1)]} />)}</span>;
  const dialogs = <>
    {pricing && <TradeRulesDialog rules={page.rules} onClose={() => setPricing(false)} onSave={saveRules} />}
    {shop && <TradeShopDialog shop={shop === "new" ? undefined : shop} taken={(id) => page.shops.some((s) => s.id === id && s.status !== "asked")} onClose={() => setShop(null)} onSave={saveShop}
      onNo={() => { const r = rows.find((x) => shop !== "new" && x.id === shop.id); setShop(null); if (r) void remove(r); }} />}
    {confirmNode}
  </>;

  if (!rows.length && !ladder.length) return (
    <>
      <EmptyState sketch="rows" tone="lilac" title="Sell to other shops"
        description="Give shops that resell your products their own prices, a smallest order and one quick page to order many things at once."
        action={<PrimaryButton onClick={() => setPricing(true)}>Set your trade prices</PrimaryButton>} />
      {dialogs}
    </>
  );

  return (
    <div className="ta-page">
      <PageActions>
        <MoreMenu label="More for trade accounts" actions={[
          { label: "Copy the order page's link", onSelect: () => { void copyLink(); } },
          { label: "Design account page", icon: <Palette size={16} aria-hidden />, onSelect: () => openInDesigner({ templateId: "accountPage", leftTab: "sections" }) },
        ]} />
        <PrimaryButton onClick={() => setShop("new")}>Add a shop</PrimaryButton>
      </PageActions>
      <div className="rp-board ta-lead" data-alone={!bars.length || undefined}>
        <BoardTile tone="lilac" className="ta-prices" title="Your trade prices" aside={<SecondaryButton onClick={() => setPricing(true)}>{ladder.length ? "Change" : "Set them"}</SecondaryButton>}>
          <p className="ta-say">{ladder.length > 1 ? "The more a shop buys, the less it pays" : ladder.length ? "One price for every shop" : "Only products with their own wholesale price cost less"}</p>
          {ladder.length > 0 && <ol className="ta-ladder" data-steps={ladder.length}>
            {ladder.map((s, i) => <li key={s.minQty}>{stack(4 * (i + 1))}<b>{s.percentOff ? `${s.percentOff}% off` : "Your price"}</b><span>{stepWords(s)}</span></li>)}
          </ol>}
        </BoardTile>
        <div className="ta-side" data-phone="">
          <BoardTile tone="mint" title="Smallest order" art="bag" phone><p className="rp-btile-big">{least.big}</p><p className="rp-btile-note">{least.note}</p></BoardTile>
          {bars.length > 0 && <BoardTile title="Trade sales, last 6 months" chart="lilac"><Bars label="Trade sales by month" bars={bars} /></BoardTile>}
        </div>
      </div>
      <ListCard label="Trade accounts" head={<>
        <FilterTabs label="Show" value={tab} onChange={(t) => { setTab(t); setShown(PAGE); }} tabs={TABS.filter(([id]) => id === "shops" || id === tab || count(id) > 0).map(([id, label]) => ({ id, label, count: count(id) }))} />
        <SearchField label="Search trade accounts" placeholder="Shop or email" value={search} onChange={(e) => { setSearch(e.target.value); setShown(PAGE); }} />
      </>}>
        {list.length ? (
          <ul className="ta-rows">
            {list.slice(0, shown).map((r) => {
              const line = standing(r, money), asked = r.status === "asked";
              return (
                <li key={r.id} data-asked={asked || undefined} data-quiet={r.status === "paused" || undefined} aria-busy={busy === r.id || undefined}>
                  <Initials name={r.name} size={44} />
                  <div className="ta-t"><strong>{r.name}</strong><em>{r.id}</em><em className="ta-phone" data-warn={line.warn || undefined}>{line.text}</em></div>
                  <span className="ta-note">{asked ? r.note : termsWords(r.terms)}</span>
                  <span className="ta-note" data-warn={line.warn || undefined}>{line.text}</span>
                  {asked ? <SecondaryButton onClick={() => setShop(r)}>Answer</SecondaryButton> : <span className="ta-money">{r.minor ? money(r.minor) : ""}</span>}
                  {!asked && <MoreMenu label={`More for ${r.name}`} actions={[
                    r.orders > 0 && { label: "See what they bought", onSelect: () => onOpenCustomer(r.id) },
                    { label: "Change name or how they pay", onSelect: () => setShop(r) },
                    r.status === "approved" ? { label: "Pause trade prices", onSelect: () => { void save(r.id, { status: "paused" }, `${r.name} pays your normal prices for now`); } }
                      : { label: "Turn trade prices back on", onSelect: () => { void save(r.id, { status: "approved" }, `${r.name} pays trade prices again`); } },
                    { label: "Remove", tone: "danger", onSelect: () => { void remove(r); } },
                  ]} />}
                </li>
              );
            })}
          </ul>
        ) : <EmptyState inline title={search.trim() ? "No shop matches that" : NOTHING[tab][0]} description={search.trim() ? "Try a shorter name, or their email." : NOTHING[tab][1]} />}
        {list.length > shown && <div className="ta-more"><SecondaryButton onClick={() => setShown(shown + PAGE)}>Show more</SecondaryButton></div>}
      </ListCard>
      {page.more && <NotesLine notes={["The first 500 shops and 1,000 trade orders are shown and counted."]} />}
      {dialogs}
    </div>
  );
}
