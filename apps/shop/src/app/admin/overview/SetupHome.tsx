import { lazy, Suspense, useId, useState, type ReactNode, type Ref } from "react";
import { ArrowRight, CalendarDays, CalendarPlus, Check, CreditCard, Globe, Package, Truck, type LucideIcon } from "lucide-react";
import { coloursOf, starterTheme, thumbUrl } from "../websiteChoice";
import type { StarterChoice } from "../lookGallery";
import { setupHead, nextTile, type SetupTile, type SetupTileId } from "./setupCards";
import { useOpenerShop } from "./openerShop";
import { posterHtml, printPage, publicLink } from "./sharePoster";
import "./setupHome.css";

const LiveShop = lazy(() => import("./LiveShop").then((m) => ({ default: m.LiveShop })));

const ICONS: Record<Exclude<SetupTileId, "website">, LucideIcon> = { product: Package, service: CalendarPlus, pay: CreditCard, delivery: Truck, hours: CalendarDays, address: Globe };

/** A starter's phone picture (scripts/starter-thumbs.mjs makes them beside the cards' pictures). */
export const phoneShot = (id: string, base: string = import.meta.env.BASE_URL || "/") => `${base.replace(/\/?$/, "/")}starters/phones/${id}.jpg`;

/** The website's name as the owner chose it: "Slow Season, Terracotta" (pure). */
export function websiteName(look: { theme: string; style?: string | null } | null | undefined, starters?: StarterChoice): string {
  const name = look ? starterTheme(look.theme, null)?.name : "";
  if (!look || !name) return "";
  const style = coloursOf(look.theme, starters).find((c) => c.id === look.style)?.name;
  return style ? `${name}, ${style}` : name;
}

/**
 * Home while the shop is being set up (new path to creating a shop, 23 December 2026): the website first and biggest,
 * then a card for each thing a shop needs, in any order, and one bar to open it. `setupCards.ts` works out what every card
 * says; a card opens its own page inside the admin.
 */
export function SetupHome({ tiles, needs, name, just, look, design, websites, address, live, services, note, busy, barRef, extra, onTile, onChangeWebsite, onEditWebsite, onOpenShop }: {
  tiles: SetupTile[];
  /** The cards the shop still can't open without. */
  needs: SetupTile[];
  name: string;
  /** The card just finished, for the heading. */
  just: SetupTileId | null;
  look: { theme: string; style?: string | null } | null;
  /** The design the shop wears now, for the live picture. */
  design?: any;
  /** The starters offered to this shop. */
  websites: string[];
  address: string;
  /** Opened in this visit: the shop's link takes the bar's place. */
  live: boolean;
  services: boolean;
  /** Something couldn't be read. */
  note?: ReactNode;
  busy?: boolean;
  barRef?: Ref<HTMLElement>;
  /** "When you have time". */
  extra: { label: string; onClick: () => void }[];
  onTile: (id: SetupTileId) => void;
  onChangeWebsite: () => void;
  onEditWebsite: () => void;
  onOpenShop: () => void;
}) {
  const titleId = useId();
  const [hero, ...rest] = tiles;
  const next = live ? null : nextTile(tiles, needs), ready = !needs.length;
  const done = tiles.filter((t) => t.done).length;
  const head = live
    ? { title: `${name || "Your shop"} is open`, sub: services ? "Send the link to your first client." : "Send the link to your first customer." }
    : setupHead({ tiles, needs, name, just });
  return (
    <section className="rp-setup" aria-labelledby={titleId} data-setup-home="">
      <header className="rp-setup-head">
        <div>
          <h1 id={titleId} className="rp-setup-h1">{head.title}</h1>
          <p>{head.sub}</p>
        </div>
        <div className="rp-setup-count">
          <span>{done} of {tiles.length} done</span>
          <span className="rp-setup-segs" role="progressbar" aria-label="Setting up your shop" aria-valuemin={0} aria-valuemax={tiles.length} aria-valuenow={done}>
            {tiles.map((t, i) => <i key={t.id} data-done={i < done || undefined} />)}
          </span>
        </div>
      </header>
      {note && <p role="alert" className="rp-setup-note">{note}</p>}
      <div className="rp-setup-grid" data-tiles={rest.length}>
        {hero.done
          ? <WebsiteDone name={hero.note} shop={name} look={look} design={design} onChange={onChangeWebsite} onEdit={onEditWebsite} />
          : (
            <button type="button" className="rp-setup-hero" data-next="" disabled={busy} onClick={() => onTile("website")}>
              <span className="rp-setup-hero-head">
                <span><strong>{hero.title}</strong><small>{websites.length > 1 ? `${websites.length} to pick from. ` : ""}{hero.note}</small></span>
                <span className="rp-setup-pill">See them all</span>
              </span>
              <span className="rp-setup-phones" aria-hidden="true">
                {websites.slice(0, 3).map((id) => <span key={id}><img src={phoneShot(id)} alt="" decoding="async" onError={(e) => { e.currentTarget.src = thumbUrl(id, null); e.currentTarget.onerror = null; }} /></span>)}
              </span>
            </button>
          )}
        {rest.map((t) => <Tile key={t.id} tile={t} next={t.id === next} disabled={busy} onClick={() => onTile(t.id)} />)}
      </div>
      {live ? <LiveBar address={address} name={name} services={services} barRef={barRef} /> : (
        <section ref={barRef} className="rp-setup-bar" data-ready={ready || undefined} aria-label="Open your shop" tabIndex={-1}>
          <div>
            <strong>Open your shop</strong>
            <small>{ready ? "Until then, only you can see it." : needsWords(needs)}</small>
          </div>
          <button type="button" className="rp-setup-open" disabled={!ready || busy} onClick={onOpenShop}>Open my shop</button>
        </section>
      )}
      {!live && extra.length > 0 && (
        <p className="rp-setup-also"><span>When you have time</span>{extra.map((e) => <button key={e.label} type="button" onClick={e.onClick}>{e.label}</button>)}</p>
      )}
    </section>
  );
}

const NEED_WORDS: Record<SetupTileId, string> = { website: "a website", product: "one product", service: "one service", pay: "a way to get paid", delivery: "delivery prices", hours: "your hours", address: "a web address" };
/** "Still needs a website, one product and a way to get paid." (pure) */
export function needsWords(needs: SetupTile[]): string {
  const words = needs.map((t) => NEED_WORDS[t.id]);
  return `Still needs ${words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`}.`;
}

function Tile({ tile, next, disabled, onClick }: { tile: SetupTile; next: boolean; disabled?: boolean; onClick: () => void }) {
  const Icon = ICONS[tile.id as Exclude<SetupTileId, "website">];
  const [broken, setBroken] = useState(false);
  return (
    <button type="button" className="rp-setup-tile" data-tile={tile.id} data-done={tile.done || undefined} data-next={next || undefined} disabled={disabled} onClick={onClick}>
      <span className="rp-setup-tile-top">
        {tile.photo && !broken ? <img src={tile.photo} alt="" decoding="async" onError={() => setBroken(true)} /> : <Icon size={28} strokeWidth={1.6} aria-hidden />}
        {tile.done
          ? <span className="rp-setup-tick"><Check size={15} strokeWidth={2.6} aria-hidden /><span className="rp-sr-only">Done</span></span>
          : <span className="rp-setup-arrow" aria-hidden="true"><ArrowRight size={18} /></span>}
      </span>
      <span className="rp-setup-tile-words"><strong>{tile.title}</strong><small>{tile.note}</small></span>
    </button>
  );
}

function WebsiteDone({ name, shop, look, design, onChange, onEdit }: { name: string; shop: string; look: { theme: string; style?: string | null } | null; design?: any; onChange: () => void; onEdit: () => void }) {
  const [broken, setBroken] = useState(false);
  const own = useOpenerShop();
  // The shop itself once its website is on; the website's own picture until then, or the shop's name.
  const running = !!own && !!look && !!design?.themeBase?.id;
  const pictured = !!look && !!starterTheme(look.theme, look.style ?? null) && !broken;
  return (
    <section className="rp-setup-hero" data-done="" aria-label="Your website">
      <span className="rp-setup-hero-head">
        <span><strong>Your website <span className="rp-setup-tick"><Check size={15} strokeWidth={2.6} aria-hidden /><span className="rp-sr-only">Done</span></span></strong><small>{name}</small></span>
        <span className="rp-setup-hero-acts">
          <button type="button" className="rp-setup-pill" data-quiet="" onClick={onChange}>Change</button>
          <button type="button" className="rp-setup-pill" onClick={onEdit}>Edit</button>
        </span>
      </span>
      <span className="rp-setup-shot" data-blank={(!running && !pictured) || undefined}>
        {running ? (
          <Suspense fallback={pictured ? <img src={thumbUrl(look!.theme, look!.style ?? null)} alt="" decoding="async" /> : null}>
            <LiveShop
              shop={own}
              starter={look!.theme}
              style={look!.style ?? null}
              path="/"
              design={design}
              address={own.address || shop}
              showDeviceSwitch
              containScroll={false}
            />
          </Suspense>
        ) : pictured ? <img src={thumbUrl(look!.theme, look!.style ?? null)} alt="" decoding="async" onError={() => setBroken(true)} /> : <span>{shop || "Your shop"}</span>}
      </span>
    </section>
  );
}

/** The shop is open: its link to send, with a poster for the window. */
function LiveBar({ address, name, services, barRef }: { address: string; name: string; services: boolean; barRef?: Ref<HTMLElement> }) {
  const url = publicLink(address);
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setSaid("Copied"); }
    catch { setSaid("Copy it from the address"); }
  };
  const share = async () => {
    try { await navigator.share({ title: name, url }); }
    catch (e) { if ((e as Error)?.name !== "AbortError") await copy(); }
  };
  const poster = async () => {
    setBusy(true);
    try { printPage(await posterHtml(url, name, "Scan to visit")); }
    catch { setSaid("The poster couldn't be made"); }
    finally { setBusy(false); }
  };
  return <>
    <section ref={barRef} className="rp-setup-bar" data-ready="" aria-label="Your shop's link" tabIndex={-1}>
      <div>
        <strong>{url.replace(/^https?:\/\//, "").replace(/\/$/, "") || name}</strong>
        <small>Anyone with this link can visit and {services ? "book" : "buy"}.</small>
      </div>
      {url && <button type="button" className="rp-setup-open" onClick={() => void copy()}>{said || "Copy link"}</button>}
      <span role="status" className="rp-sr-only">{said}</span>
    </section>
    {url && <p className="rp-setup-also">
      <a href={url} target="_blank" rel="noopener noreferrer">Visit your shop</a>
      {typeof navigator !== "undefined" && !!navigator.share && <button type="button" onClick={() => void share()}>Share it</button>}
      <button type="button" disabled={busy} onClick={() => void poster()}>Print a poster</button>
    </p>}
  </>;
}
