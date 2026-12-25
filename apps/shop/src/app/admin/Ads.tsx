// Marketing › Ads (ads and channels plan, stage 3): the shop's ads, what each spent and sold, and making one (`#ads/new`,
// ads/NewAd.tsx). Every ad lives in the owner's own ad account at Google, Facebook and the rest, which charges their
// card; the platform's ads service switches it on and off (functions/adsLink.js).
import { useEffect, useMemo, useState } from "react";
import { Pause, Play } from "lucide-react";
import toast from "react-hot-toast";
import { BrandLogo } from "../components/brand/BrandLogo";
import { adminApi } from "./api";
import { NewAd } from "./ads/NewAd";
import { readAds, shareAds, useKnownAds } from "./ads/adsOn";
import { MAX_DAYS, adLogo, adMoney, adState, adsBoard, backWords, daysTo, endWords, leaveSeed, mostOf, type AdRow, type ShopAd } from "./ads/adsView";
import { placeById } from "./channels/places";
import { getOrdersCached } from "./ordersCache";
import { addDays } from "./overview/overviewInsights";
import { plainError } from "./plainError";
import { productPhoto as photoOf } from "./productPhoto";
import { Bars, Board, BoardTile, FilterTabs, ListCard, Meter, Photo, PhotoStack } from "./riso/board";
import { MoreMenu } from "./riso/calm";
import { Dialog, EmptyState, ErrorState, LoadingState, PageActions, PrimaryButton, SecondaryButton, TextField, useConfirm } from "./riso/components";
import { useShopWords } from "./shopWords";
import "./newsletter.css";
import "./campaignLinks.css";
import "./ads/ads.css";

type Props = {
  /** `#ads/new`: the form for a new ad. */ making: boolean;
  /** The control room has Ads off: no new ones, and those running can still be paused, changed and ended. */ closed?: boolean;
  onMaking: (on: boolean) => void;
  /** Opens Channels, or one place there. */ onChannels: (place?: string) => void;
  shopName: string; settings?: any;
};

export function Ads({ making, closed = false, onMaking, onChannels, shopName, settings }: Props) {
  const w = useShopWords();
  const status = useKnownAds();
  const [failed, setFailed] = useState(false);
  const [orders, setOrders] = useState<any[] | null | "failed">(null);
  const [books, setBooks] = useState<any[]>([]);
  const [tab, setTab] = useState<"now" | "ended">("now");
  const [busy, setBusy] = useState("");
  const [changing, setChanging] = useState<ShopAd | null>(null);
  const [confirm, confirmNode] = useConfirm();

  const load = () => {
    setFailed(false);
    readAds().catch(() => setFailed(true));
    getOrdersCached().then(setOrders, () => setOrders("failed"));
  };
  useEffect(() => { load(); adminApi.getAllBooks({ includePrivate: false }).then(setBooks, () => { /* rows show a letter in place of a photo */ }); }, []);
  const board = useMemo(() => adsBoard(status?.ads || [], Array.isArray(orders) ? orders : null), [status, orders]);

  if (!status && failed) return <ErrorState title="Your ads couldn't be loaded" description="Ads that are running keep running. Check your connection, then try again." onRetry={load} />;
  if (!status || (orders === null && !making)) return <LoadingState label="Loading…" />;
  if (!status.enabled || (!status.places.length && !status.ads.length)) return (
    <EmptyState sketch="rows" title="Ads aren't open for your shop yet" description="Get your products ready in the meantime. Channels shows which ones Google, Instagram and the others would take."
      action={<PrimaryButton onClick={() => onChannels()}>Open Channels</PrimaryButton>} />
  );
  const keep = (ad: ShopAd) => shareAds({ ...status, ads: [ad, ...status.ads.filter((a) => a.adId !== ad.adId)] });
  if (making) return <NewAd places={status.places} books={books} shopName={shopName} settings={settings} onBack={() => onMaking(false)} onChannels={onChannels}
    onStarted={(ad) => { keep(ad); setTab("now"); onMaking(false); }} />;

  const nameOf = (ad: ShopAd) => placeById(ad.place)?.name || status.places.find((p) => p.place === ad.place)?.name || ad.place;
  const act = async (ad: ShopAd, step: "pause" | "resume" | "end", done: string) => {
    if (busy) return;
    setBusy(ad.adId);
    try {
      const { ad: next } = await adminApi.ads(step, { adId: ad.adId });
      if (next) keep(next);
      toast.success(done);
    } catch (err) {
      toast.error(plainError(err, step === "resume" ? "It didn't start" : "It may still be running"), { duration: 9000 });
      readAds().catch(() => { /* the list keeps what it had */ });
    } finally { setBusy(""); }
  };
  const end = async (ad: ShopAd) => {
    if (await confirm({ title: `End ${ad.name}?`, message: "It stops now and can't be started again. What it spent and sold stays here.", confirmLabel: "End it" })) await act(ad, "end", "Ended");
  };
  const again = (ad: ShopAd) => { leaveSeed({ place: ad.place, productIds: ad.products.map((p) => p.id), words: ad.words, audience: ad.audience, daily: ad.daily }); onMaking(true); };

  const photo = new Map(books.map((b) => [b.id, photoOf(b)]));
  const shots = (ad: ShopAd) => ad.products.map((p) => ({ src: photo.get(p.id), name: p.title }));
  const known = orders !== "failed";
  const now = board.rows.filter((r) => r.ad.status !== "ended");
  const ended = board.rows.filter((r) => r.ad.status === "ended");
  const shownTab = !now.length ? "ended" : !ended.length ? "now" : tab;
  const best = [...board.rows].sort((a, b) => b.sold - a.sold)[0];
  const back = backWords(board);

  const row = ({ ad, orders: n, sold }: AdRow) => {
    const state = adState(ad, nameOf(ad));
    const lost = known ? endWords({ ad, sold, orders: n }) : "";
    const running = ad.status === "on" || ad.stillRunning;
    return (
      <li key={ad.adId} data-off={!running || undefined} data-ad={ad.adId}>
        <BrandLogo id={adLogo(ad.place)} size="lg" />
        <span className="cl-name"><strong>{ad.name}</strong><em data-warn={state.warn || undefined}>{nameOf(ad)}. {state.text}{lost && `. ${lost}`}</em></span>
        <PhotoStack items={shots(ad)} size={44} />
        <span className="cl-visits"><span>{adMoney(ad.spent, ad.currency)} of {adMoney(ad.total, ad.currency)} spent</span><Meter value={ad.spent} of={ad.total} label={`${adMoney(ad.spent, ad.currency)} of ${adMoney(ad.total, ad.currency)}`} /></span>
        {known && <span className="ad-back"><b>{adMoney(sold)}</b><em>{n.toLocaleString("en-CA")} {n === 1 ? "order" : "orders"}</em></span>}
        {ad.status === "ended" ? closed ? <span /> : <SecondaryButton size="sm" onClick={() => again(ad)}>Make another</SecondaryButton>
          : ad.pausedBy === "soldout" ? <span /> : <SecondaryButton size="sm" disabled={busy === ad.adId || ad.status === "starting"} aria-label={`${running ? "Pause" : "Start"} ${ad.name}`} onClick={() => { void act(ad, running ? "pause" : "resume", running ? "Paused" : "Running again"); }}>
              {running ? <><Pause size={15} aria-hidden /> Pause</> : <><Play size={15} aria-hidden /> Start</>}</SecondaryButton>}
        <MoreMenu label={`More for ${ad.name}`} actions={[
          ad.status !== "ended" && ad.status !== "starting" && { label: "Change it", onSelect: () => setChanging(ad) },
          !closed && ad.status !== "ended" && { label: "Make another like it", onSelect: () => again(ad) },
          { label: `Open ${nameOf(ad)}`, onSelect: () => { window.open(ad.atHome, "_blank", "noopener"); } },
          ad.problem === "lost" && { label: `Connect ${nameOf(ad)} again`, onSelect: () => onChannels(ad.place) },
          ad.status !== "ended" && ad.status !== "starting" && { label: "End it", tone: "danger", onSelect: () => { void end(ad); } },
        ]} />
      </li>
    );
  };

  return (
    <div className="es-page ad-page">
      {!closed && <PageActions><PrimaryButton disabled={!status.places.length} onClick={() => onMaking(true)}>Make an ad</PrimaryButton></PageActions>}
      {!board.rows.length ? (
        <EmptyState sketch="rows" title="No ads yet" description={w("Pick a few products, how much a day and when it ends. You'll see what each ad spent and what it sold.")} />
      ) : (
        <>
          <Board label="At a glance">
            <BoardTile title="Sold from ads" aside="Last 4 weeks" tone="mint" media={best && shots(best.ad).some((p) => p.src) ? shots(best.ad).filter((p) => p.src).slice(0, 3).map((p, i) => <Photo key={i} {...p} />) : undefined}>
              {known ? <>
                <p className="rp-btile-big">{adMoney(board.sold)}</p>
                <p className="rp-btile-line">{back || `From ${board.orders.toLocaleString("en-CA")} ${board.orders === 1 ? "order" : "orders"}.`}</p>
                <p className="ad-small">Counts shoppers who say yes to cookies.</p>
              </> : <>
                <p className="rp-btile-big" data-size="words">Your orders couldn't be read</p>
                <div className="rp-btile-foot"><SecondaryButton onClick={load}>Try again</SecondaryButton></div>
              </>}
            </BoardTile>
            <BoardTile title="Spent" aside="Last 4 weeks" chart="apricot" phone>
              {board.currency ? <>
                <p className="rp-btile-big">{adMoney(board.spent, board.currency)}</p>
                {board.spent > 0 ? <Bars ends label="Spent each week" bars={board.bars} /> : <p className="rp-btile-note">Each company charges your card itself, and says here what it charged.</p>}
              </> : <><p className="rp-btile-big" data-size="words">In more than one currency</p><p className="rp-btile-note">Each ad below shows what it spent.</p></>}
            </BoardTile>
          </Board>
          <ListCard label="Your ads" head={now.length && ended.length ? <FilterTabs label="Your ads" value={shownTab} onChange={setTab} tabs={[{ id: "now", label: "Now", count: now.length }, { id: "ended", label: "Ended", count: ended.length }]} /> : undefined}>
            <ul className="ad-list" data-no-sales={known ? undefined : ""}>{(shownTab === "now" ? now : ended).map(row)}</ul>
          </ListCard>
        </>
      )}
      {changing && <ChangeAd ad={changing} name={nameOf(changing)} onClose={() => setChanging(null)} onSaved={(ad) => { keep(ad); setChanging(null); toast.success("Changed"); }} />}
      {confirmNode}
    </div>
  );
}

/** Change how much a day and the last day. What the ad may cost in all is worked out from what it has spent. */
function ChangeAd({ ad, name, onClose, onSaved }: { ad: ShopAd; name: string; onClose: () => void; onSaved: (ad: ShopAd) => void }) {
  const today = addDays(ad.end, 1 - Math.max(1, ad.daysLeft));
  const [daily, setDaily] = useState(String(ad.daily));
  const [end, setEnd] = useState(ad.end);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const amount = Number(daily);
  const days = end ? daysTo(today, end) : 0;
  const ok = amount > 0 && days >= 1 && days <= MAX_DAYS;
  const most = mostOf(amount, days, ad.spent);
  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const { ad: next } = await adminApi.ads("change", { adId: ad.adId, daily: amount, end, total: most });
      onSaved(next!);
    } catch (err) { setError(plainError(err, "It wasn't changed")); setSaving(false); }
  };
  return (
    <Dialog open onClose={onClose} title={`Change ${ad.name}`} description={`It has spent ${adMoney(ad.spent, ad.currency)} so far.`} footer={<>
      <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
      <PrimaryButton disabled={!ok || saving || (amount === ad.daily && end === ad.end)} onClick={() => { void save(); }}>{saving ? "Saving…" : "Save"}</PrimaryButton></>}>
      <div className="ad-two">
        <TextField label={`Each day, ${ad.currency}`} type="number" inputMode="decimal" min={1} step="any" value={daily} onChange={(e) => setDaily(e.target.value)} />
        <TextField label="Last day" type="date" min={today} max={addDays(today, MAX_DAYS - 1)} value={end} onChange={(e) => setEnd(e.target.value)} />
      </div>
      {ok && <p className="rp-hint">{name} can charge you up to {adMoney(most, ad.currency)} for this ad in all.</p>}
      {error && <p className="rp-error-text" role="alert">{error}</p>}
    </Dialog>
  );
}
