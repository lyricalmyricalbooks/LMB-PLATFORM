// A marketplace's own page (`#channels/ebay`, `#channels/amazon`): what sold there, the prices there, and each product listed or not yet.
// The sale, the payment and refunds happen at the marketplace; orders arrive in Orders and stock is shared.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "../api";
import { priceInfo } from "../catalogList";
import { amountText, MONEY_SIGN } from "../moneySign";
import { plainError } from "../plainError";
import { productPhoto as photoOf } from "../productPhoto";
import { BigFigure, Board, BoardTile, FilterTabs, ListCard, Photo } from "../riso/board";
import { MoreMenu } from "../riso/calm";
import { Dialog, PageActions, PageHead, PrimaryButton, SecondaryButton, TextField, useConfirm } from "../riso/components";
import { useShopWords } from "../shopWords";
import type { NetworkStatus } from "../socialChannels";
import type { ChannelSales } from "./channelSales";
import { ListOnMarket } from "./ListOnMarket";
import { ListOnPages } from "./ListOnPages";
import { MAX_MARKUP, listingFigures, notThere, priceThere, toPack, type Listing as ListingOf, type Market, type MarketReady, type MarketStatus } from "./market";

const PAGE = 30;
type Tab = "on" | "off" | "never";
type Props = {
  market: Market; network?: NetworkStatus; status: MarketStatus | null | "failed"; onStatus: (s: MarketStatus) => void; onRetry: () => void;
  sales: ChannelSales | null | "failed"; onSalesRetry: () => void; orders: any[]; books: any[]; price: (n: number) => string;
  busy: string | null; notice: ReactNode; onBack: () => void; onOpenBook: (id: string) => void; onConnect: () => void; onDisconnect: () => void;
};

export function MarketPage({ market, network, status, onStatus, onRetry, sales, onSalesRetry, orders, books, price, busy, notice, onBack, onOpenBook, onConnect, onDisconnect }: Props) {
  const w = useShopWords();
  const [ready, setReady] = useState<MarketReady | null | "failed">(null);
  const [picked, setPicked] = useState<Tab | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [ticked, setTicked] = useState<string[]>([]);
  const [listing, setListing] = useState<string[] | null>(null);
  const [percent, setPercent] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [wrong, setWrong] = useState("");
  const [confirm, confirmNode] = useConfirm();

  const connected = !!network?.connected;
  const lost = network?.problem === "lost";
  const ask = () => { setReady(null); adminApi.marketplaces("ready", { place: market.id }).then(setReady, () => setReady("failed")); };
  useEffect(() => { if (connected) ask(); }, [connected, market.id]);

  const known = status && status !== "failed" ? status : null;
  const here = known?.places.find((p) => p.place === market.id);
  const markup = here?.markup || 0;
  const listings = useMemo(() => new Map((known?.listings || []).filter((l) => l.place === market.id).map((l) => [l.productId, l])), [known, market.id]);
  const byId = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const rows = useMemo(() => {
    const out: Record<Tab, { id: string; title: string; photo: string; web: string; listing?: ListingOf; why?: string }[]> = { on: [], off: [], never: [] };
    for (const l of listings.values()) if (l.state === "on") { const b = byId.get(l.productId); out.on.push({ id: l.productId, title: b?.title || l.title, photo: photoOf(b), web: b ? priceInfo(b).text : "", listing: l, why: l.problem || (b ? "" : "It isn't in your products any more") }); }
    for (const b of books) {
      const l = listings.get(b.id);
      if (l?.state === "on" || b.status === "archived") continue;
      const why = notThere(b);
      const row = { id: b.id, title: String(b.title || "Untitled"), photo: photoOf(b), web: priceInfo(b).text, listing: l };
      if (why) out.never.push({ ...row, why }); else out.off.push({ ...row, why: l?.state === "failed" ? l.problem || "It wasn't listed. Try again" : "" });
    }
    out.on.sort((a, b) => Number(!!b.why) - Number(!!a.why) || a.title.localeCompare(b.title));
    out.off.sort((a, b) => Number(!!b.why) - Number(!!a.why) || a.title.localeCompare(b.title));
    return out;
  }, [listings, books, byId]);

  const open = ready && ready !== "failed" && ready.state === "ready" ? ready : null;
  const Listing = market.byPage ? ListOnPages : ListOnMarket;
  const tab: Tab = picked || (rows.on.length ? "on" : "off");
  const row = sales && sales !== "failed" ? sales.of(market.id) : null;
  const waiting = toPack(orders, market.id);
  const keep = (l: ListingOf) => { if (known) onStatus({ ...known, listings: [...known.listings.filter((x) => x.productId !== l.productId || x.place !== l.place), l] }); };
  const go = (t: Tab) => { setPicked(t); setShown(PAGE); setTicked([]); };
  const start = () => { if (ticked.length) setListing(ticked); else { go("off"); window.setTimeout(() => document.querySelector<HTMLElement>(".mk-rows input")?.focus(), 0); } };

  const end = async (id: string, title: string) => {
    if (!(await confirm({ title: `Take it off ${market.name}?`, message: `${title} stays for sale on your website.`, confirmLabel: "Take it off" }))) return;
    try {
      await adminApi.marketplaces("end", { place: market.id, productIds: [id] });
      if (known) onStatus({ ...known, listings: known.listings.filter((l) => l.productId !== id || l.place !== market.id) });
      toast.success(`Taken off ${market.name}`);
    } catch (err) { toast.error(plainError(err, "It wasn't taken off")); }
  };
  const save = async () => {
    const n = Number(percent);
    if (percent === null || !percent.trim() || !(n >= 0) || n > MAX_MARKUP) { setWrong(`Pick a number from 0 to ${MAX_MARKUP}.`); return; }
    setSaving(true);
    try {
      await adminApi.marketplaces("markup", { place: market.id, percent: n });
      setPercent(null);
      onRetry();
      toast.success(rows.on.length ? `Your ${market.name} prices are changing now` : "Saved");
    } catch (err) { setWrong(plainError(err, "It wasn't saved")); }
    finally { setSaving(false); }
  };
  const example = books.map((b) => (notThere(b) ? 0 : priceInfo(b).price)).find((n) => n > 0) || 20;
  const troubles = [here?.problem, here?.untold ? `${market.name} hasn't heard about ${here.untold === 1 ? "one parcel" : `${here.untold} parcels`} you sent. We keep trying.` : ""].filter(Boolean);

  return (
    <div className="ch" data-testid={`place-${market.id}`}>
      <PageHead title={market.name} description={market.does} back={{ label: "Channels", onClick: onBack }} logo={market.logos[0]}
        badge={connected ? { label: "Connected", tone: "success" } : lost ? { label: "Connection lost", tone: "warning" } : undefined} />
      {open && <PageActions>
        <MoreMenu label={`More for ${market.name}`} actions={[
          { label: `Open ${market.name}`, onSelect: () => { window.open(open.link, "_blank", "noopener"); } },
          { label: "Disconnect", tone: "danger" as const, onSelect: onDisconnect },
        ]} />
        <PrimaryButton onClick={start}>{ticked.length ? `List ${ticked.length} ${w(ticked.length === 1 ? "product" : "products")}` : w("List products")}</PrimaryButton>
      </PageActions>}
      {notice}
      {connected && troubles.length > 0 && <div role="status" className="rp-alert" data-tone="warning"><span className="rp-alert-glyph" aria-hidden="true">!</span><div className="rp-alert-text"><span className="rp-alert-detail">{troubles.join(" ")}</span></div></div>}

      {!connected ? (
        <section className="ch-steps" aria-label={`Sell on ${market.name}`}>
          <h2 className="mk-lead">{lost ? `Connect ${market.name} again` : `Your shop, on ${market.name} too`}</h2>
          {lost ? <p className="mk-line">{market.name} stopped letting your shop in. Your listings are still up there, but stock and orders wait until you connect again.</p>
            : <ol><li><span>Sign in to your {market.account || `${market.name} account`}.</span></li><li><span>{market.byPage ? w(`Pick the products, and which one each is on ${market.name}.`) : w("Pick the products to list.")}</span></li><li><span>Pack the orders here. Stock stays right in both places.</span></li></ol>}
          <div className="ch-steps-foot">{network?.available
            ? <PrimaryButton disabled={!!busy} onClick={onConnect}>{busy === `connect-${market.network}` ? "Opening the sign-in page…" : lost ? "Connect again" : `Connect ${market.name}`}</PrimaryButton>
            : <p className="mk-line">{market.name} isn't open for new shops yet. It shows here by itself when it is.</p>}</div>
        </section>
      ) : ready === null ? <section className="ch-set" aria-busy="true"><div><strong>Asking {market.name} if you're ready…</strong></div></section>
        : ready === "failed" ? <section className="ch-set"><div><strong>{market.name} didn't answer</strong><em>Your listings carry on as they are</em></div><SecondaryButton size="sm" onClick={ask}>Try again</SecondaryButton></section>
        : !open && (
          <section className="ch-steps" aria-label="One thing first">
            <h2 className="mk-lead">One thing to set up first</h2><p className="mk-line">{ready.words}</p>
            <div className="ch-steps-foot">{ready.link && <a className="rp-btn rp-btn-primary" href={ready.link} target="_blank" rel="noopener noreferrer">Set it up on {market.name} <ExternalLink size={15} aria-hidden /></a>}
              <SecondaryButton onClick={ask}>Check again</SecondaryButton></div>
          </section>
        )}

      {connected && (open || rows.on.length > 0) && <Board label="At a glance">
        <BoardTile title={`Sold on ${market.name}`} aside="Last 4 weeks" tone="sky" media={rows.on.some((r) => r.photo) ? rows.on.filter((r) => r.photo).slice(0, 3).map((r) => <Photo key={r.id} src={r.photo} name={r.title} />) : undefined}>
          {sales === "failed" ? <><p className="rp-btile-big" data-size="words">Your sales couldn't be read</p><div className="rp-btile-foot"><SecondaryButton onClick={onSalesRetry}>Try again</SecondaryButton></div></> : <>
            <BigFigure text={row ? price(row.sold) : "…"} />
            <p className="rp-btile-line">{!row ? "" : row.orders ? `${row.orders} ${row.orders === 1 ? "order" : "orders"}, ${waiting.length ? `${waiting.length} to pack` : "all packed"}.` : "Orders from there join your Orders by themselves."}</p>
            {waiting.length > 0 && <div className="rp-btile-foot"><SecondaryButton onClick={() => { window.location.hash = waiting.length === 1 ? `#orders/${encodeURIComponent(waiting[0].id)}` : "#orders"; }}>{waiting.length === 1 ? "Open the order" : "Open Orders"}</SecondaryButton></div>}
          </>}
        </BoardTile>
        <BoardTile title={`Your ${market.name} prices`} tone="lilac" phone>
          <p className="rp-btile-big">{markup ? `+${markup}%` : "The same"}</p>
          <p className="rp-btile-line">{markup ? `Added to your website price, to cover ${market.name}'s fees.` : `${market.name} takes a fee from each sale. You can ask a little more there.`}</p>
          <div className="rp-btile-foot"><SecondaryButton disabled={!known} onClick={() => { setPercent(String(markup)); setWrong(""); }}>Change</SecondaryButton></div>
        </BoardTile>
      </Board>}

      {connected && status === "failed" && <section className="ch-set"><div><strong>Your listings didn't load</strong></div><SecondaryButton size="sm" onClick={onRetry}>Try again</SecondaryButton></section>}
      {connected && known && (open || rows.on.length > 0) && (
        <ListCard label="Listings" head={<FilterTabs<Tab> label="Listings" value={tab} onChange={go}
          tabs={[{ id: "on", label: "Listed", count: rows.on.length }, { id: "off", label: "Not listed", count: rows.off.length }, ...(rows.never.length ? [{ id: "never" as const, label: "Can't go there", count: rows.never.length }] : [])]} />}>
          {rows[tab].length ? <ul className="ch-rows mk-rows" data-tab={tab}>{rows[tab].slice(0, shown).map((r) => {
            const f = r.listing && tab === "on" ? listingFigures(r.listing) : null;
            const body = <><Photo src={r.photo} name={r.title} size={56} /><span className="ch-name"><strong>{r.title}</strong><em data-warn={(tab !== "never" && r.why) || undefined}>{r.why || (tab === "on" && r.web ? `${r.web} on your website` : r.web)}{tab === "on" && r.listing?.problem && open && byId.has(r.id) && !notThere(byId.get(r.id)) && <button type="button" className="rp-link" aria-label={`Fix ${r.title}`} onClick={() => setListing([r.id])}>Fix it</button>}</em></span></>;
            return tab === "off" ? (
              <li key={r.id}><label><input type="checkbox" checked={ticked.includes(r.id)} disabled={!open} onChange={(e) => setTicked((t) => (e.target.checked ? [...t, r.id] : t.filter((x) => x !== r.id)))} />{body}</label></li>
            ) : tab === "never" ? <li key={r.id}>{body}<SecondaryButton size="sm" aria-label={`Open: ${r.title}`} onClick={() => onOpenBook(r.id)}>Open</SecondaryButton></li> : (
              <li key={r.id}>{body}
                <span className="mk-fig"><b>{f!.from ? "from " : ""}{MONEY_SIGN}{amountText(f!.price)}</b><em>on {market.name}</em></span>
                <span className="mk-fig"><b>{f!.left ? f!.left.toLocaleString("en-CA") : "Sold out"}</b><em>{f!.left ? "for sale" : "there"}</em></span>
                <MoreMenu label={`More for ${r.title}`} actions={[
                  !!r.listing!.url && { label: `See it on ${market.name}`, onSelect: () => { window.open(r.listing!.url!, "_blank", "noopener"); } },
                  open && byId.has(r.id) && !notThere(byId.get(r.id)) && { label: market.byPage ? "Change its page" : "Change its details", onSelect: () => setListing([r.id]) },
                  byId.has(r.id) && { label: w("Open the product"), onSelect: () => onOpenBook(r.id) },
                  { label: `Take it off ${market.name}`, tone: "danger" as const, onSelect: () => { void end(r.id, r.title); } },
                ]} /></li>
            );
          })}</ul> : <p className="ch-none">{tab === "on" ? "Nothing listed yet." : rows.on.length ? `Everything you can list is on ${market.name}.` : w("Put a product on sale on your website first.")}</p>}
          {rows[tab].length > shown && <div className="ch-showmore"><SecondaryButton onClick={() => setShown(shown + PAGE)}>Show more</SecondaryButton></div>}
        </ListCard>
      )}

      {listing && open && <Listing market={market} ids={listing} books={byId} listings={listings} ready={open} price={price} onListed={keep}
        onClose={(n: number) => { setListing(null); setTicked([]); if (n && !(listing.length === 1 && listings.get(listing[0])?.state === "on")) { go("on"); toast.success(`${n === 1 ? w("Your product is") : `${n} ${w("products")} are`} on ${market.name}`); } else if (n) toast.success("Saved"); }} />}
      <Dialog open={percent !== null} onClose={() => { if (!saving) setPercent(null); }} title={`Your ${market.name} prices`} appearance="light"
        footer={<><SecondaryButton disabled={saving} onClick={() => setPercent(null)}>Cancel</SecondaryButton><PrimaryButton disabled={saving} onClick={() => { void save(); }}>{saving ? "Saving…" : "Save"}</PrimaryButton></>}>
        <TextField label="Add to every price, %" type="number" inputMode="decimal" min={0} max={MAX_MARKUP} step="any" value={percent ?? ""} disabled={saving} error={wrong || undefined}
          hint={Number(percent) >= 0 && Number(percent) <= MAX_MARKUP ? `${price(example)} on your website is ${price(priceThere(example, Number(percent)))} on ${market.name}` : undefined} onChange={(e) => { setPercent(e.target.value); setWrong(""); }} />
      </Dialog>
      {confirmNode}
    </div>
  );
}
