// Channels (ads and channels plan, 24 December 2026): every place the shop's products can sell besides its own website.
// The page itself lists them; `#channels/<id>` opens one (channels/PlacePage.tsx). Facebook & Instagram, Pinterest,
// TikTok, Snapchat and Reddit connect in one tap when the platform's social service is on (services/social); every place also works by hand,
// with the link it reads the products from (channels/places.ts says which file and what it refuses).
import { useEffect, useMemo, useState } from "react";
import { Copy, Link2 } from "lucide-react";
import { shopNameFromSettings } from "../features/site/shopIdentity";
import { PRODUCT_LIST_FILE } from "../features/site/merchantFeed.mjs";
import { productSegment } from "../lib/productHref";
import { typeById } from "../../shared/productTypes";
import { BrandLogo } from "../components/brand/BrandLogo";
import { useKnownAds } from "./ads/adsOn";
import type { AdPlaceId } from "./ads/adsView";
import { adminApi } from "./api";
import { channelSales, salesWindow, type ChannelSales } from "./channels/channelSales";
import { MARKETS, marketById, type Market, type MarketStatus } from "./channels/market";
import { MarketPage } from "./channels/MarketPage";
import { PlaceLogo } from "./channels/PlaceLogo";
import { PlacePage } from "./channels/PlacePage";
import { PLACES, addedPlaces, checkPlace, listedProducts, placeById, type AddedPlaces, type Place, type PlaceId } from "./channels/places";
import { usePhotoSides } from "./channels/usePhotoSides";
import { copyText } from "./clipboard";
import { useGoogleConnect } from "./googleConnect";
import { amountText, MONEY_SIGN, SHOP_CURRENCY } from "./moneySign";
import { getOrdersCached } from "./ordersCache";
import { priceInfo } from "./catalogList";
import { plainError } from "./plainError";
import { BigFigure, Board, BoardTile, Meter, PhotoStack } from "./riso/board";
import { ErrorState, LoadingState, PageActions, PrimaryButton, SecondaryButton, StatusBadge, useConfirm } from "./riso/components";
import { connectOutcome, socialError, type NetworkStatus, type SocialNetwork, type SocialStatus } from "./socialChannels";
import { useShopWords } from "./shopWords";
import "./marketing.css";
import "./channels/channels.css";

type Props = {
  /** Opens another admin page: "socialPosts", or a Settings page id. */
  onOpen: (page: string) => void;
  /** Where a network's sign-in page is opened; the page leaves the admin and comes back with `?social=`. */
  openSignIn?: (url: string) => void;
  /** The place on screen (`#channels/<id>`), and moving to one or back to the list. */
  place?: string; onPlace?: (id: string | undefined) => void;
  settings?: any; onSettingsChange?: (patch: any) => void;
  onOpenBook?: (id: string) => void;
  /** Starts a new ad, at one place or any. */ onMakeAd?: (place?: AdPlaceId) => void;
};

/** Takes `?social=…&network=…` off the address after reading it, so a reload doesn't say it again. */
function readOutcome() {
  const params = new URLSearchParams(window.location.search);
  const outcome = connectOutcome(params.get("social"), params.get("network"));
  if (params.has("social")) {
    params.delete("social");
    params.delete("network");
    const rest = params.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`);
  }
  return outcome;
}

export const money = (n: number) => `${MONEY_SIGN}${n.toLocaleString("en-CA", n % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : undefined)}`;
const site = () => `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}`;

export type PlaceState = { on: boolean; how: "connected" | "added" | "off"; lost: boolean; network?: NetworkStatus; posting?: NetworkStatus; canConnect: boolean };
/** Where a place stands: connected in one tap, added by hand, or not yet. */
export function placeState(place: Place, status: SocialStatus | null, added: AddedPlaces, googleSends: boolean, googleOffered: boolean): PlaceState {
  const network = place.network ? status?.networks.find((n) => n.network === place.network) : undefined;
  const posting = place.postsNetwork ? status?.networks.find((n) => n.network === place.postsNetwork) : undefined;
  const connected = place.id === "google" ? googleSends : !!network?.connected;
  const lost = network?.problem === "lost";
  const canConnect = !connected && (place.id === "google" ? googleOffered : !!(status?.enabled && network?.available));
  return { on: connected || lost || !!added[place.id] || !!posting?.connected || posting?.problem === "lost", how: connected ? "connected" : added[place.id] ? "added" : "off", lost, network, posting, canConnect };
}

export function SalesChannels({ onOpen, openSignIn = (url) => window.location.assign(url), place: placeId, onPlace, settings, onSettingsChange, onOpenBook = () => {}, onMakeAd }: Props) {
  const [status, setStatus] = useState<SocialStatus | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>("load");
  const [notice, setNotice] = useState<{ tone: "success" | "warning" | "danger"; text: string } | null>(null);
  const [books, setBooks] = useState<any[] | null>(null);
  const [sales, setSales] = useState<ChannelSales | null | "failed">(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [markets, setMarkets] = useState<MarketStatus | null | "failed">(null);
  // The page works on its own (a test, a fixture) when the shell gives it no address of its own.
  const [ownPlace, setOwnPlace] = useState<string | undefined>();
  const [ownAdded, setOwnAdded] = useState<AddedPlaces | null>(null);
  const w = useShopWords();
  const [confirm, confirmNode] = useConfirm();
  const google = useGoogleConnect();
  const ads = useKnownAds(!!onMakeAd);
  const takesAds = (id?: PlaceId) => !!onMakeAd && !!ads?.enabled && (id ? ads.places.some((p) => p.place === id) : ads.places.length > 0);
  const sides = usePhotoSides(books);

  const place = placeById(onPlace ? placeId : ownPlace);
  const market = marketById(onPlace ? placeId : ownPlace);
  const goTo = (id: string | undefined) => { (onPlace || setOwnPlace)(id); document.querySelector("main")?.scrollTo?.({ top: 0 }); };
  const added = ownAdded || addedPlaces(settings?.channelPlaces);

  const load = async () => {
    setBusy("load");
    setLoadError(null);
    try { setStatus(await adminApi.social("status")); } catch (err) { setLoadError(socialError(err, "load your channels")); } finally { setBusy(null); }
  };
  const loadSales = () => {
    setSales(null);
    const { from, to } = salesWindow();
    Promise.all([getOrdersCached(), adminApi.getDailyAnalyticsBetween(from, to)]).then(([all, daily]) => { setOrders(all); setSales(channelSales(all, daily)); }, () => setSales("failed"));
  };
  const loadMarkets = () => { adminApi.marketplaces("status").then(setMarkets, () => setMarkets("failed")); };
  useEffect(() => {
    loadMarkets();
    setNotice(readOutcome());
    void load();
    loadSales();
    adminApi.getAllBooks({ includePrivate: false }).then(setBooks).catch(() => setBooks([]));
  }, []);

  const listed = useMemo(() => listedProducts(site(), books || [], {
    productBase: productSegment(), shopName: shopNameFromSettings(settings), currency: SHOP_CURRENCY, typeCategory: (id: string) => typeById(id)?.google || "",
  }), [books, settings]);
  const checks = useMemo(() => new Map(PLACES.map((p) => [p.id, checkPlace(p, listed, { measured: sides })])), [listed, sides]);

  if ((busy === "load" && !status) || !books) return <LoadingState label="Loading your channels…" />;
  if (loadError && !status) return <ErrorState title="Channels didn't load" description={loadError} onRetry={load} />;

  const run = async (key: string, job: () => Promise<void>) => {
    if (busy) return;
    setBusy(key);
    try { await job(); } finally { setBusy(null); }
  };
  const connect = (network: SocialNetwork) => run(`connect-${network}`, async () => {
    try {
      const { url } = await adminApi.social("connect", { network, returnUrl: `${window.location.origin}${window.location.pathname}#channels${place || market ? `/${(place || market)!.id}` : ""}` });
      if (url) openSignIn(url);
    } catch (err) { setNotice({ tone: "danger", text: socialError(err, "open the sign-in page") }); }
  });
  /** The place a connection belongs to, by its own name: "TikTok", not "TikTok product list". */
  const placeOf = (n: NetworkStatus) => PLACES.find((p) => p.network === n.network)?.name || n.name;
  const sendCatalog = (n: NetworkStatus, placeId?: string) => run(`catalog-${n.network}`, async () => {
    try {
      await adminApi.social("sendCatalog", { network: n.network, ...(placeId ? { placeId } : {}) });
      setNotice({ tone: "success", text: `Products sent to ${placeOf(n)}. Updated daily.` });
      await load();
    } catch (err) { setNotice({ tone: "danger", text: socialError(err, `send your products to ${placeOf(n)}`) }); }
  });
  const disconnect = async (n: NetworkStatus) => {
    if (!(await confirm({ title: `Disconnect ${n.name}?`, message: MARKETS.some((m) => m.network === n.network) ? "Your listings there come down first, and new orders stop arriving here." : n.canPost === false ? `${placeOf(n)} keeps the products it has until you delete them there.` : `Scheduled posts to ${n.name} won't go out.`, confirmLabel: "Disconnect" }))) return;
    await run(`disconnect-${n.network}`, async () => {
      try { await adminApi.social("disconnect", { network: n.network }); setNotice({ tone: "success", text: `${n.name} is disconnected.` }); await load(); }
      catch (err) { setNotice({ tone: "danger", text: socialError(err, `disconnect ${n.name}`) }); }
    });
  };
  const setAdded = (id: PlaceId, on: boolean) => run(`added-${id}`, async () => {
    const next: AddedPlaces = { ...added };
    if (on) next[id] = new Date().toISOString(); else delete next[id];
    try {
      await adminApi.setChannelPlaces(next);
      setOwnAdded(next);
      onSettingsChange?.({ channelPlaces: next });
      setNotice(null);
    } catch (err) { setNotice({ tone: "danger", text: plainError(err, "That wasn't saved") }); }
  });

  const googleStep = google.status?.steps?.find((s) => s.step === "merchantCenter");
  const googleOffered = google.mode === "platform" && !!google.status?.enabled;
  const stateOf = (p: Place) => placeState(p, status, added, googleOffered && googleStep?.state === "done", googleOffered);
  const noticeNode = notice && (
    <div role={notice.tone === "danger" ? "alert" : "status"} className="rp-alert" data-tone={notice.tone === "success" ? undefined : notice.tone}>
      <span className="rp-alert-glyph" aria-hidden="true">{notice.tone === "success" ? "✓" : "!"}</span>
      <div className="rp-alert-text"><span className="rp-alert-detail">{notice.text}</span></div>
    </div>
  );

  if (place) return (
    <>
      <PlacePage key={place.id} place={place} state={stateOf(place)} check={checks.get(place.id)!} sales={sales} onSalesRetry={loadSales} busy={busy} notice={noticeNode} settings={settings} siteUrl={site()}
        onBack={() => goTo(undefined)} onOpen={onOpen} onOpenBook={onOpenBook} onConnect={(network) => (network ? void connect(network) : onOpen("google"))}
        onSend={sendCatalog} onDisconnect={(n) => { void disconnect(n); }} onAdded={(on) => { void setAdded(place.id, on); }}
        onMakeAd={takesAds(place.id) ? () => onMakeAd!(place.id as AdPlaceId) : undefined} />
      {confirmNode}
    </>
  );

  const networkOf = (m: Market) => status?.networks.find((n) => n.network === m.network);
  if (market) return (
    <>
      <MarketPage key={market.id} market={market} network={networkOf(market)} status={markets} onStatus={setMarkets} onRetry={() => { loadMarkets(); }} sales={sales} onSalesRetry={loadSales} orders={orders} books={books} price={money}
        busy={busy} notice={noticeNode} onBack={() => goTo(undefined)} onOpenBook={onOpenBook} onConnect={() => { void connect(market.network); }} onDisconnect={() => { const n = networkOf(market); if (n) void disconnect(n); }} />
      {confirmNode}
    </>
  );

  // A marketplace shows once Colophon can connect it: unlike the others, it can't be added by hand.
  const joined = MARKETS.filter((m) => networkOf(m)?.connected || networkOf(m)?.problem === "lost");
  const offered = MARKETS.filter((m) => !joined.includes(m) && status?.enabled && networkOf(m)?.available);
  const listedAt = (m: Market) => (markets && markets !== "failed" ? markets.listings.filter((l) => l.place === m.id && l.state === "on").length : null);
  const on = PLACES.filter((p) => stateOf(p).on);
  const more = PLACES.filter((p) => !stateOf(p).on);
  // What needs the owner: at the places the shop is on, or anywhere while it is on none.
  const watched = on.length ? on : PLACES;
  const worst = [...watched].sort((a, b) => checks.get(b.id)!.fix.length - checks.get(a.id)!.fix.length)[0];
  const toFix = [...new Map(watched.flatMap((p) => checks.get(p.id)!.fix).map((r) => [r.id, r])).values()];
  const samples = checks.get("pinterest")!.ready.filter((r) => r.photo);
  const priceOf = (id: string) => { const b = books.find((x) => x.id === id); return b ? priceInfo(b).text : ""; };
  const sold = sales !== "failed" ? sales : null;
  const topSold = sold?.rows.slice(0, 4) || [];
  const most = Math.max(...topSold.map((r) => r.sold), 0);
  const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-CA")} ${w(n === 1 ? one : many)}`;

  return (
    <div className="ch" data-testid="sales-channels">
      {takesAds() && <PageActions><PrimaryButton onClick={() => onMakeAd!()}>Make an ad</PrimaryButton></PageActions>}
      {noticeNode}
      <Board label="At a glance">
        <BoardTile title="Sold from other places" aside="Last 4 weeks" tone="mint" className="ch-sold" media={topSold.length ? (
          <ul className="ch-rank">{topSold.map((r) => (
            <li key={r.place.id}><PlaceLogo id={r.place.logos[0]} /><span>
              <span><b>{r.place.name}</b><em>{r.sold ? `${MONEY_SIGN}${amountText(r.sold)}` : plural(r.visits, "visit", "visits")}</em></span>
              <Meter value={r.sold} of={most} label={`${r.place.name}: ${MONEY_SIGN}${amountText(r.sold)}`} /></span></li>))}</ul>
        ) : <ul className="ch-logos" aria-hidden="true">{PLACES.flatMap((p) => p.logos.slice(0, 2)).slice(0, 9).map((id) => <li key={id}><BrandLogo id={id} size="lg" /></li>)}</ul>}>
          {sales === "failed" ? <>
            <p className="rp-btile-big" data-size="words">Your sales couldn't be read</p>
            <div className="rp-btile-foot"><SecondaryButton onClick={loadSales}>Try again</SecondaryButton></div>
          </> : !sold ? <p className="rp-btile-big">…</p> : sold.orders ? <>
            <BigFigure text={money(sold.sold)} />
            <p className="rp-btile-line">{plural(sold.orders, "order", "orders")} from there.</p>
          </> : <>
            <p className="rp-btile-big" data-size="words">Nothing sold from other places yet</p>
            <p className="rp-btile-line">Add a place below. What it sells shows here by itself.</p>
          </>}
        </BoardTile>
        {toFix.length ? (
          <BoardTile title="Needs you" tone="apricot" phone className="ch-needs">
            <p className="rp-btile-big" data-size="words">{plural(toFix.length, "product", "products")} {toFix.length === 1 ? "is" : "are"} missing something</p>
            <div className="ch-stack"><PhotoStack items={toFix.slice(0, 3).map((r) => ({ src: r.photo, name: r.title }))} size={56} /></div>
            <div className="rp-btile-foot"><SecondaryButton onClick={() => goTo(worst.id)}>Fix {toFix.length === 1 ? "it" : "them"}</SecondaryButton></div>
          </BoardTile>
        ) : (
          <BoardTile title="Your list" tone="sky" phone className="ch-needs" art={samples.length ? undefined : "bag"}>
            <p className="rp-btile-big" data-size="words">{listed.items.length ? `All ${plural(checks.get("pinterest")!.ready.length, "product", "products")} are ready` : w("No products on sale yet")}</p>
            {samples.length > 0 && <div className="ch-stack"><PhotoStack items={samples.slice(0, 3).map((r) => ({ src: r.photo, name: r.title }))} size={56} /></div>}
          </BoardTile>
        )}
      </Board>

      {on.length + joined.length > 0 && <>
        <h2 className="ch-h">Selling on</h2>
        <ul className="ch-on" aria-label="Selling on" data-n={on.length + joined.length}>{joined.map((m) => {
          const n = listedAt(m), lost = networkOf(m)?.problem === "lost";
          const item = samples[0];
          return (
            <li key={m.id} data-channel={m.id}>
              <button type="button" className="ch-card" onClick={() => goTo(m.id)}>
                <span className="sc-place" data-tone={m.tone} data-of={m.id} aria-hidden="true"><span className="sc-post">
                  {item ? <img src={item.photo} alt="" loading="lazy" /> : <span className="sc-post-blank"><PlaceLogo id={m.logos[0]} size="lg" /></span>}
                  {item ? <span className="sc-post-words"><b>{item.title}</b><span>{priceOf(item.id)}</span></span> : <span className="sc-post-lines"><i /><i /></span>}
                </span></span>
                <span className="ch-card-words">
                  <span className="ch-card-logos"><PlaceLogo id={m.logos[0]} />{lost && <StatusBadge tone="warning" glyph={false}>Connection lost</StatusBadge>}</span>
                  <strong>{m.name}</strong>
                  <span>{lost ? "Connect it again to keep selling there" : n === null ? "Connected" : n ? `${plural(n, "product", "products")} listed` : "Connected, nothing listed yet"}</span>
                </span>
              </button>
            </li>
          );
        })}{on.map((p, i) => {
          const s = stateOf(p);
          const item = samples.length ? samples[(i + joined.length) % samples.length] : undefined;
          const ready = checks.get(p.id)!.ready.length;
          return (
            <li key={p.id} data-channel={p.id}>
              <button type="button" className="ch-card" onClick={() => goTo(p.id)}>
                <span className="sc-place" data-tone={p.tone} data-of={p.id} aria-hidden="true"><span className="sc-post">
                  {item ? <img src={item.photo} alt="" loading="lazy" /> : <span className="sc-post-blank"><BrandLogo id={p.logos[0]} size="lg" /></span>}
                  {item && p.id !== "tiktok" ? <span className="sc-post-words"><b>{item.title}</b><span>{priceOf(item.id)}</span></span> : <span className="sc-post-lines"><i /><i /></span>}
                </span></span>
                <span className="ch-card-words">
                  <span className="ch-card-logos">{p.logos.map((l) => <BrandLogo key={l} id={l} />)}{s.lost && <StatusBadge tone="warning" glyph={false}>Connection lost</StatusBadge>}</span>
                  <strong>{p.name}</strong>
                  <span>{s.lost ? "Connect it again to keep selling there" : s.network?.connected && s.network.canSendCatalog && !s.network.catalog ? "Connected, products not sent yet" : s.how === "off" ? "Connected for posts" : `${plural(ready, "product", "products")} in your list`}</span>
                </span>
              </button>
            </li>
          );
        })}</ul>
      </>}

      {more.length + offered.length > 0 && <>
        <h2 className="ch-h">{on.length + joined.length ? "Add a place" : "Where to sell next"}</h2>
        <ul className="ch-more" aria-label="Add a place" data-n={more.length + offered.length}>{[...offered, ...more].map((p) => (
          <li key={p.id} data-channel={p.id}><PlaceLogo id={p.logos[p.id === "meta" ? 1 : 0]} size="lg" /><span><strong>{p.name}</strong><em>{p.does}</em></span>
            <SecondaryButton size="sm" aria-label={`Add ${p.name}`} onClick={() => goTo(p.id)}>Add</SecondaryButton></li>))}
        </ul>
      </>}

      <button type="button" className="ch-else" onClick={() => { void copyText(`${site()}/${PRODUCT_LIST_FILE}`, "Product list link"); }}>
        <Link2 size={18} aria-hidden /><span><strong>Something else?</strong> Copy your product list link. It works with most places that take one.</span><Copy size={18} aria-hidden />
      </button>
      {confirmNode}
    </div>
  );
}

