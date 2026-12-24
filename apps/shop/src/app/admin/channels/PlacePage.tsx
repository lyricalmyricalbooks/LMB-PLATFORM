// One place the shop sells (`#channels/<id>`): how many products it would take, the visits it sends, how to add it, and
// each product it would refuse with the button that fixes it.
import { useEffect, useState, type ReactNode } from "react";
import { Copy, ExternalLink, ImageOff, Ruler, Tag, type LucideIcon } from "lucide-react";
import { adIdsOf } from "../../lib/adPixels";
import { AD_APPS } from "../apps/appIds";
import { copyText } from "../clipboard";
import { Bars, Board, BoardTile, FilterTabs, ListCard, Photo } from "../riso/board";
import { MoreMenu } from "../riso/calm";
import { PageActions, PageHead, PrimaryButton, SecondaryButton, SelectField } from "../riso/components";
import { PLACE_WORDS, PROFILE_LINKS, profileLink, whenText, type NetworkStatus, type SocialNetwork } from "../socialChannels";
import { useShopWords } from "../shopWords";
import type { PlaceState } from "../SalesChannels";
import type { ChannelSales } from "./channelSales";
import { FIX_WORDS, type Place, type PlaceCheck, type Trouble } from "./places";

const ICONS: Record<Trouble, LucideIcon> = { photo: ImageOff, small: ImageOff, price: Tag, wearing: Ruler };
/** How many products a tab shows before "Show more". */
const PAGE = 30;
const PROFILES: Partial<Record<Place["id"], string[]>> = { meta: ["instagram", "facebook"], pinterest: ["pinterest"] };

type Tab = "fix" | "ready" | "left";
type Props = {
  place: Place; state: PlaceState; check: PlaceCheck; sales: ChannelSales | null | "failed"; onSalesRetry: () => void; busy: string | null; notice: ReactNode; settings: any; siteUrl: string;
  onBack: () => void; onOpen: (page: string) => void; onOpenBook: (id: string) => void; onConnect: (network?: SocialNetwork) => void;
  onSend: (n: NetworkStatus, placeId?: string) => void; onDisconnect: (n: NetworkStatus) => void; onAdded: (on: boolean) => void;
  /** There once this place takes ads from Colophon. */ onMakeAd?: () => void;
};

export function PlacePage({ place, state, check, sales, onSalesRetry, busy, notice, settings, siteUrl, onBack, onOpen, onOpenBook, onConnect, onSend, onDisconnect, onAdded, onMakeAd }: Props) {
  const w = useShopWords();
  const link = `${siteUrl}/${place.file}`;
  const [live, setLive] = useState<boolean | null>(null);
  const [byHand, setByHand] = useState(false);
  const [picked, setPicked] = useState<Tab | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [chosen, setChosen] = useState("");
  useEffect(() => {
    let here = true;
    fetch(link, { method: "HEAD", cache: "no-store" })
      .then((r) => { if (here) setLive(r.ok && !/text\/html/.test(r.headers.get("content-type") || "")); }, () => { /* offline: say nothing */ });
    return () => { here = false; };
  }, [link]);

  const n = state.network;
  const connected = state.how === "connected";
  const total = check.ready.length + check.fix.length;
  const tab: Tab = picked || (check.fix.length ? "fix" : "ready");
  const rows = check[tab];
  const adOn = !!adIdsOf(settings)[AD_APPS[place.adApp]];
  const steps = !connected && state.how === "off" && (!state.canConnect || byHand);
  const row = sales && sales !== "failed" ? sales.of(place.id) : null;
  const sending = busy === `catalog-${place.network}`;
  const connecting = busy === `connect-${place.network}`;

  // A connection that takes no posts keeps the products in a business account; with several, the owner says which.
  const productsOnly = n?.canPost === false;
  const businesses = connected && productsOnly && n ? n.places : [];
  const business = businesses.find((p) => p.id === (chosen || n?.catalog?.placeId)) || businesses[0];
  const posting = state.posting;

  const line = connected && n && productsOnly
    ? [business ? `Connected to ${business.name}.` : "Connected.", n.catalog ? `Products sent ${whenText(n.catalog.sentAt)}, then read again every day.` : w("Products not sent yet.")].join(" ")
    : connected
    ? [n?.accountName ? `Connected as ${n.accountName}.` : "Connected.", n?.places.length ? `${n.places.map((p) => `${PLACE_WORDS[p.kind]} ${p.name}`).join(", ")}.` : "",
        n ? (n.canSendCatalog ? (n.catalog ? `Products sent ${whenText(n.catalog.sentAt)}.` : w("Products not sent yet.")) : "") : "Prices and stock are sent every day."].filter(Boolean).join(" ")
    : state.lost ? `${place.name} stopped letting your shop in. Connect again to keep selling there.`
    : live === false ? "Your link starts working after your website's next update."
    : state.how === "added" ? `${place.name} reads your list by itself, so prices and stock stay right.`
    : `Ready for ${place.name}. Prices and stock stay right by themselves.`;

  const lead = state.canConnect
    ? <PrimaryButton disabled={!!busy} onClick={() => onConnect(place.network)}>{connecting ? "Opening the sign-in page…" : state.lost ? "Connect again" : `Connect ${place.name}`}</PrimaryButton>
    : connected && n?.canSendCatalog && !n.catalog ? <PrimaryButton disabled={!!busy} onClick={() => onSend(n, businesses.length > 1 ? business?.id : undefined)}>{sending ? "Sending…" : w("Send my products")}</PrimaryButton>
    : connected && onMakeAd ? <PrimaryButton onClick={onMakeAd}>Make an ad</PrimaryButton>
    : connected && productsOnly ? <a className="rp-btn rp-btn-secondary" href={place.open.url} target="_blank" rel="noopener noreferrer">Open {place.name} <ExternalLink size={15} aria-hidden /></a>
    : connected && n ? <SecondaryButton onClick={() => onOpen("socialPosts")}>Create a post</SecondaryButton>
    : connected ? <SecondaryButton onClick={() => onOpen("google")}>Open Google settings</SecondaryButton>
    : state.how === "added" ? <SecondaryButton icon={<Copy size={16} aria-hidden />} onClick={() => { void copyText(link, "Link"); }}>Copy your link</SecondaryButton> : null;

  return (
    <div className="ch" data-testid={`place-${place.id}`}>
      <PageHead title={place.name} description={place.does} back={{ label: "Channels", onClick: onBack }} logo={place.logos[place.id === "meta" ? 1 : 0]}
        badge={connected ? { label: "Connected", tone: "success" } : state.lost ? { label: "Connection lost", tone: "warning" } : state.how === "added" ? { label: "Added", tone: "success" } : undefined} />
      <PageActions><MoreMenu label={`More for ${place.name}`} actions={[
        connected && n?.catalog && n.canSendCatalog && { label: w("Send products again"), onSelect: () => onSend(n) },
        ...(PROFILES[place.id] || []).map((id) => { const p = PROFILE_LINKS.find((x) => x.id === id)!; return { label: `Copy the link for your ${p.name}`, onSelect: () => { void copyText(profileLink(siteUrl, p), "Link"); } }; }),
        !connected && state.canConnect && !byHand && { label: "Add it by hand instead", onSelect: () => setByHand(true) },
        (connected || state.canConnect) && { label: "Copy your list's link", onSelect: () => { void copyText(link, "Link"); } },
        state.how === "added" && { label: "Take it off this list", onSelect: () => onAdded(false) },
        posting?.connected && { label: "Stop posting there", onSelect: () => onDisconnect(posting) },
        connected && n && { label: "Disconnect", tone: "danger" as const, onSelect: () => onDisconnect(n) },
      ]} /></PageActions>
      {notice}

      <Board label="At a glance">
        <BoardTile title={w(connected || state.how === "added" ? "Products there" : "Products ready to go")} tone={place.tone === "apricot" ? "mint" : place.tone}
          media={check.ready.some((r) => r.photo) ? check.ready.filter((r) => r.photo).slice(0, 3).map((r) => <Photo key={r.id} src={r.photo} name={r.title} />) : undefined}>
          <p className="rp-btile-big">{total ? `${check.ready.length} of ${total}` : "None yet"}</p>
          <p className="rp-btile-line">{total ? line : w("Put a product on sale and it joins your list by itself.")}</p>
          {lead && <div className="rp-btile-foot">{lead}</div>}
        </BoardTile>
        <BoardTile title={`Visits from ${place.name}`} aside="Last 4 weeks" chart="sky" phone>
          {sales === "failed" ? <><p className="rp-btile-big" data-size="words">Couldn't be read</p><div className="rp-btile-foot"><SecondaryButton onClick={onSalesRetry}>Try again</SecondaryButton></div></> : <>
            <p className="rp-btile-big">{row ? row.visits.toLocaleString("en-CA") : "…"}</p>
            {row && row.visits > 0 ? <Bars ends label="Visits each week" bars={row.bars} /> : <p className="rp-btile-note">People who come from {place.name} count here.</p>}
          </>}
        </BoardTile>
      </Board>

      {steps && (
        <section className="ch-steps" aria-label={`Add ${place.name}`}>
          <div className="ch-link"><strong>Your link</strong><code>{link}</code>
            <PrimaryButton icon={<Copy size={16} aria-hidden />} onClick={() => { void copyText(link, "Link"); }}>Copy</PrimaryButton></div>
          <ol>{place.steps.map((s) => <li key={s}><span>{s}</span></li>)}</ol>
          <div className="ch-steps-foot">
            <a className="rp-btn rp-btn-secondary" href={place.open.url} target="_blank" rel="noopener noreferrer">{place.open.label} <ExternalLink size={15} aria-hidden /></a>
            <SecondaryButton disabled={!!busy} onClick={() => onAdded(true)}>I've added it</SecondaryButton>
          </div>
        </section>
      )}

      {(total > 0 || check.left.length > 0) && (
        <ListCard label={w("Products")} head={<FilterTabs<Tab> label={w("Products")} value={tab} onChange={(t) => { setPicked(t); setShown(PAGE); }}
          tabs={[{ id: "fix", label: "Needs you", count: check.fix.length }, { id: "ready", label: "Ready", count: check.ready.length }, ...(check.left.length ? [{ id: "left" as const, label: "Left out", count: check.left.length }] : [])]} />}>
          {rows.length ? <ul className="ch-rows">{rows.slice(0, shown).map((r) => {
            const Icon = r.trouble ? ICONS[r.trouble] : null;
            return (
              <li key={r.id}><Photo src={r.photo} name={r.title} size={56} />
                <span className="ch-name"><strong>{r.title}</strong>{r.why && <em>{Icon && <Icon size={15} aria-hidden />} {r.why}</em>}</span>
                <SecondaryButton size="sm" aria-label={`${r.trouble ? FIX_WORDS[r.trouble] : "Open"}: ${r.title}`} onClick={() => onOpenBook(r.id)}>{r.trouble ? FIX_WORDS[r.trouble] : "Open"}</SecondaryButton></li>
            );
          })}</ul> : <p className="ch-none">{tab === "fix" ? `Nothing to fix. ${place.name} can take everything here.` : "None yet. Fix the ones that need you first."}</p>}
          {rows.length > shown && <div className="ch-showmore"><SecondaryButton onClick={() => setShown(shown + PAGE)}>Show more</SecondaryButton></div>}
        </ListCard>
      )}

      {businesses.length > 1 && n && (
        <section className="ch-set" data-pick aria-label="Business account">
          <div><strong>Which business holds your products?</strong><em>{w("Your products and their ads belong to it")}</em></div>
          <SelectField label="Business account" hideLabel value={business?.id} disabled={!!busy} onChange={(e) => {
            const id = e.target.value;
            if (id === "else") { onConnect(place.network); return; }
            if (n.catalog) onSend(n, id); else setChosen(id);
          }}>
            {businesses.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            <option value="else">Something else…</option>
          </SelectField>
        </section>
      )}

      {posting && (posting.available || posting.connected) && (
        <section className="ch-set" aria-label={`Post to ${place.name}`}>
          <div><strong>Post photos to {place.name}</strong><em>{posting.connected ? `Posting as ${posting.accountName || place.name}` : posting.problem === "lost" ? "The connection was lost. Connect again to keep posting" : w("Share a product with your followers, now or later")}</em></div>
          {posting.connected ? <SecondaryButton size="sm" onClick={() => onOpen("socialPosts")}>Create a post</SecondaryButton>
            : <SecondaryButton size="sm" disabled={!!busy} onClick={() => onConnect(posting.network)}>{busy === `connect-${posting.network}` ? "Opening…" : posting.problem === "lost" ? "Connect again" : "Connect"}</SecondaryButton>}
        </section>
      )}

      <section className="ch-set" aria-label="Count sales from ads">
        <div><strong>Count sales from {place.name} ads</strong><em>{adOn ? "On, for shoppers who say yes to cookies" : "See which ads sold something, for shoppers who say yes to cookies"}</em></div>
        <SecondaryButton size="sm" onClick={() => { window.location.hash = `#settings/apps/${place.adApp}`; }}>{adOn ? "Change" : "Set up"}</SecondaryButton>
      </section>
    </div>
  );
}
