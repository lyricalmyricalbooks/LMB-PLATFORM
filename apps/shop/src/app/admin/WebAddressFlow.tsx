// Get your web address (plan of 23 December 2026, https://claude.ai/artifact/B4KmfoG4S8tCVfFqdQcEp1): one question a
// page over the whole screen, with the shop at that address beside it. Opened from Settings › General › Web address,
// for an address the owner has, one they want to buy, or one that isn't finished. Which page an unfinished address is on
// comes only from what the platform found (`viewOf`), so closing and coming back always lands on the right one.
import { lazy, Suspense, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, Check, ChevronRight, Clock, Cloud, ExternalLink, Globe, Lock, Mail, Minus, Pencil, Search, ShieldCheck, Store, X } from "lucide-react";
import { createPortal } from "react-dom";
import { adminApi } from "./api";
import { BrandLogo, isBrandId } from "../components/brand/BrandLogo";
import { useFocusTrap } from "../lib/useFocusTrap";
import { copyText } from "./clipboard";
import { friendlyError } from "./settingsLayout";
import { shopNameFromSettings } from "../../shared/shopIdentity";
import { shopKindOf } from "./servicesSetup";
import { BUY_DOMAIN_URL, boughtPartOf, buyAt, cleanDomainDraft, draftProblem, guideMailto, handTitle, leaveForSeller, lineTitle, PADLOCK_LINES, RECHECK_MS, slipNote, viewOf, wwwPartnerOf, type DomainCheck, type DomainGuide, type DomainView, type FoundName, type GuideLine } from "./customDomains";
import type { OpenerShop } from "./overview/openerShop";
import "./webAddress.css";
import "./websiteFrame.css";

const LiveShop = lazy(() => import("./overview/LiveShop").then((m) => ({ default: m.LiveShop })));

/** Where the flow opens: an address to type, a name to find, a name being bought, or an address already being connected. */
export type FlowStart = { at: "own" } | { at: "find" } | { at: "watch"; name: string } | { at: "address"; name: string };
type Page = "own" | "find" | "buy" | "watch" | "address";

/** How often we look for a name the owner is buying in the other tab. */
const WATCH_MS = 15_000;

const sellerIcon = (seller: string | null | undefined, size: "sm" | "md" = "sm") => {
  const id = (seller || "").toLowerCase().replace(/[^a-z]/g, "");
  return isBrandId(id) ? <BrandLogo id={id} size={size} /> : null;
};

export function WebAddressFlow({ start, settings, finds, main, mainIsOwn, onClose, onChanged }: {
  start: FlowStart;
  /** The shop's main address now, and whether it is one the owner brought: only then does a new one not take over. */
  main: string; mainIsOwn: boolean;
  /** settings/website, for the picture of the shop. */
  settings?: any;
  /** Find a name works on this shop. */
  finds: boolean;
  onClose: () => void;
  /** Something was saved: Settings reads its list again. */
  onChanged: () => void;
}) {
  const [page, setPage] = useState<Page>(start.at);
  const [name, setName] = useState("name" in start ? start.name : "");
  const [check, setCheck] = useState<DomainCheck>();
  const [byHand, setByHand] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // The unfinished address being put right, and a name nobody seems to own yet.
  const [instead, setInstead] = useState("");
  const [nobody, setNobody] = useState("");
  const [query, setQuery] = useState(() => shopNameFromSettings(settings || {}) || "");
  const sheet = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useFocusTrap(sheet, true, onClose);
  // The page behind stays where it was.
  useEffect(() => {
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = was; };
  }, []);

  const found = viewOf(check);
  const view: DomainView = found === "allow" && byHand ? "hand" : found;
  // A new page is announced, and starts at its top.
  const shown = page === "address" ? view : page;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const heading = sheet.current?.querySelector<HTMLElement>("[data-title]");
    // A page that asks for one thing puts the cursor in its box; any other page is read out from its title.
    (sheet.current?.querySelector<HTMLElement>("[data-autofocus]") ?? heading)?.focus({ preventScroll: true });
    heading?.closest(".rp-wa-words")?.scrollTo?.({ top: 0 });
  }, [shown]);

  const go = (next: Page) => { setError(""); setNobody(""); setPage(next); };
  const look = async (which: string, quiet = false) => {
    if (!quiet) { setBusy(true); setError(""); }
    try { setCheck(await adminApi.customDomains("check", which)); }
    catch (err: any) { if (!quiet) setError(friendlyError(err, `check ${which}`)); }
    finally { if (!quiet) setBusy(false); }
  };
  const choose = async (keep: boolean) => {
    if (busy) return;
    setBusy(true); setError("");
    try { setCheck(await adminApi.customDomains(keep ? "keepOld" : "switchNow", name)); }
    catch (err: any) { setError(friendlyError(err, "save that")); }
    finally { setBusy(false); }
  };
  const connect = async (which: string, sure = false) => {
    if (busy) return;
    setBusy(true); setError(""); setNobody("");
    try {
      const answer = await adminApi.customDomains("connect", which, { ...(sure ? { sure } : {}), ...(instead ? { instead } : {}) });
      setInstead(""); setName(answer.name); setCheck(answer); setByHand(false); setPage("address");
      onChanged();
    } catch (err: any) {
      if (err?.code === "not_registered") return setNobody(which);
      // The service answers in plain words ("That address is already connected to another shop").
      setError(err?.code && err?.message ? err.message : friendlyError(err, "connect that address"));
    } finally { setBusy(false); }
  };

  useEffect(() => { if (start.at === "address") void look(start.name); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // An address that isn't finished is looked at again by itself while the page is on screen.
  const waiting = page === "address" && !!name && check?.state !== "live";
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => { if (document.visibilityState !== "hidden") void look(name, true); }, RECHECK_MS);
    return () => window.clearInterval(timer);
  }, [waiting, name]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = check?.state === "live";
  useEffect(() => { if (live) onChanged(); }, [live]); // eslint-disable-line react-hooks/exhaustive-deps

  // A name being bought: moves on by itself once it exists.
  const [bought, setBought] = useState(false);
  useEffect(() => {
    if (page !== "watch" || !name) return;
    let on = true;
    setBought(false);
    const ask = async () => {
      try {
        const answer: any = await adminApi.customDomains("watchFor", name);
        if (on && answer.bought) { setBought(true); window.clearInterval(timer); }
      } catch { /* the next look tries again */ }
    };
    const timer = window.setInterval(() => { if (document.visibilityState !== "hidden") void ask(); }, WATCH_MS);
    void ask().then(() => { if (on) onChanged(); });
    return () => { on = false; window.clearInterval(timer); };
  }, [page, name]); // eslint-disable-line react-hooks/exhaustive-deps

  const picture = (address: string, props: Partial<PictureProps> = {}) => <Picture address={address} settings={settings} {...props} />;
  const common = { titleId, error, onClose };

  let body: ReactNode;
  if (page === "own") body = <OwnPage {...common} busy={busy} finds={finds} instead={instead} nobody={nobody} onTyped={() => setNobody("")} onConnect={connect} onFind={() => go("find")} picture={picture}
    onBuy={(n) => { setName(n); go("buy"); }} onBack={instead ? () => { setName(instead); setInstead(""); go("address"); } : undefined} />;
  else if (page === "find") body = <FindPage {...common} query={query} setQuery={setQuery} picture={picture} onOwn={() => go("own")} onPick={(n) => { setName(n); go("buy"); }} />;
  else if (page === "buy") body = (
    <Step {...common} tone="lilac" title={`Buy ${name}`} sub="You buy it in your own name, so it's always yours. Then we connect it." onBack={() => go("find")}
      side={picture(name, { soon: true })} foot={<button type="button" className="rp-wa-link" onClick={() => void connect(name, true)} disabled={busy}>I've already bought it</button>}>
      <div className="rp-wa-card">
        {buyAt(name).map((s, i) => (
          <Row key={s.id} icon={isBrandId(s.id) ? <span className="rp-wa-seller">{sellerIcon(s.title, "md")}</span> : <Dot tone="apricot"><Cloud size={20} aria-hidden /></Dot>} title={s.title}
            note={s.id === "cloudflare" ? "Sells at cost, so the price stays low every year." : "The one most people know. Check the price after the first year."}
            end={<a className="rp-wa-pill" data-main={i === 0 || undefined} href={s.url} target="_blank" rel="noopener noreferrer" onClick={() => go("watch")}>Buy there<span className="rp-sr-only"> ({s.title}, opens in a new tab)</span></a>} />
        ))}
        <Row icon={<Dot tone="plain"><Globe size={20} aria-hidden /></Dot>} title="Somewhere else" note="Any seller works."
          end={<button type="button" className="rp-wa-pill" onClick={() => go("watch")}>I will</button>} />
      </div>
      <p className="rp-wa-hint">The seller shows the exact price before you pay. Turn on automatic renewal there, so you never lose the name.</p>
    </Step>
  );
  else if (page === "watch") body = (
    <Step {...common} tone="lilac" title={bought ? `${name} is bought` : `We're watching for ${name}`} onBack={finds ? () => go("find") : undefined}
      sub={bought ? "Is it yours? Then let's connect it to your shop." : "Buy it in the other tab. This page moves on once it's there, and Settings remembers if you close it."}
      side={picture(name, { soon: true })}
      foot={<>
        <Main busy={busy} onClick={() => void connect(name, true)}>{bought ? "Connect it" : "I've bought it"}</Main>
        {finds && <button type="button" className="rp-wa-link" onClick={() => go("find")}>Pick another name</button>}
      </>}>
      <div className="rp-wa-card">
        <Row icon={<Dot tone="mint"><Check size={20} aria-hidden /></Dot>} title="Picked" note={name} />
        <Row icon={<Dot tone={bought ? "mint" : "sky"}>{bought ? <Check size={20} aria-hidden /> : <Clock size={20} aria-hidden />}</Dot>} title={bought ? "Bought" : "Waiting for you to buy it"} note={bought ? "It has an owner now." : "Usually shows within minutes."} />
        <Row icon={<Dot tone="plain"><Globe size={20} aria-hidden /></Dot>} title="Connect" note="Straight after." />
      </div>
    </Step>
  );
  else body = <AddressPage {...common} name={name} check={check} view={view} busy={busy} isMain={name === main} takesOver={!mainIsOwn} picture={picture}
    onOther={name === main || check?.state === "live" ? undefined : () => { setInstead(name); go("own"); }}
    onLook={() => void look(name)} onChoose={(keep) => void choose(keep)} onByHand={() => setByHand(true)} onAllow={found === "allow" && byHand ? () => setByHand(false) : undefined} />;

  const root = document.querySelector<HTMLElement>(".rp:not(.studio-editor)") ?? document.body;
  return createPortal(
    <div ref={sheet} className="rp-wa" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} data-web-address-flow>
      {body}
    </div>, root);
}

// ── The page around every question ──

type StepProps = {
  titleId: string; error?: string; onClose: () => void; onBack?: () => void;
  /** Leaves an unfinished address for another one. */ onOther?: () => void;
  title: string; sub?: ReactNode; tone?: "sky" | "mint" | "apricot" | "lilac";
  side: ReactNode; foot: ReactNode; children?: ReactNode;
};
function Step({ titleId, error, onClose, onBack, onOther, title, sub, tone = "sky", side, foot, children }: StepProps) {
  return (
    <>
      <header className="rp-wa-top">
        {onBack ? <button type="button" className="rp-wa-top-btn" onClick={onBack}><ArrowLeft size={18} aria-hidden />Back</button>
          : onOther ? <button type="button" className="rp-wa-top-btn" onClick={onOther}><Pencil size={17} aria-hidden />Use a different address</button> : <b>Your web address</b>}
        <button type="button" className="rp-wa-top-btn" onClick={onClose}><X size={18} aria-hidden />Close</button>
      </header>
      <div className="rp-wa-main">
        <div className="rp-wa-left">
          <div className="rp-wa-words">
            <h2 id={titleId} className="rp-wa-title" tabIndex={-1} data-title>{title}</h2>
            {sub && <p className="rp-wa-sub">{sub}</p>}
            {children}
            {error && <p role="alert" className="rp-wa-error">{error}</p>}
          </div>
          <footer className="rp-wa-foot">{foot}</footer>
        </div>
        <div className="rp-wa-side" data-tone={tone}>{side}</div>
      </div>
    </>
  );
}

const Main = ({ children, busy, disabled, onClick, type = "button", form }: { children: ReactNode; busy?: boolean; disabled?: boolean; onClick?: () => void; type?: "button" | "submit"; form?: string }) => (
  <button type={type} form={form} className="rp-wa-main-btn" disabled={busy || disabled} aria-busy={busy || undefined} onClick={onClick}>{busy ? "One moment…" : children}</button>
);
const Dot = ({ tone, children }: { tone: "mint" | "sky" | "apricot" | "lilac" | "plain"; children: ReactNode }) => <span className="rp-wa-dot" data-tone={tone} aria-hidden="true">{children}</span>;
const Row = ({ icon, title, note, end }: { icon?: ReactNode; title: string; note?: ReactNode; end?: ReactNode }) => (
  <div className="rp-wa-row">{icon}<span className="rp-wa-row-words"><b>{title}</b>{note && <small>{note}</small>}</span>{end}</div>
);

// ── The shop at that address ──

type PictureProps = { address: string; settings?: any; soon?: boolean; old?: string };
/** The owner's own shop in a browser window, at the address being connected. */
function Picture({ address, settings, soon, old }: PictureProps) {
  const [books, setBooks] = useState<any[] | null>(null);
  useEffect(() => {
    let on = true;
    Promise.resolve().then(() => adminApi.getBooks(12)).then((b: any[]) => { if (on) setBooks(b.map(({ _lastDoc, ...book }) => book)); }, () => { if (on) setBooks([]); });
    return () => { on = false; };
  }, []);
  const name = shopNameFromSettings(settings || {}) || "Your shop";
  const shop = settings && books ? {
    name, address, look: null, sells: settings.sells ?? null, groups: [], kind: shopKindOf(settings), lead: "products", settings, books,
  } as OpenerShop : null;
  if (!shop) {
    return (
      <div className="rp-wf rp-wa-frame" data-website-frame="">
        <div className="rp-wf-bar">
          <div className="rp-wf-url">
            {soon ? <Clock size={13} aria-hidden="true" /> : <Lock size={13} aria-hidden="true" />}
            <span title={address}>{address}</span>
            {soon && <em>Not yet</em>}
          </div>
        </div>
        <div className="rp-wf-body">
          <div className="rp-wf-screen">
            <span className="rp-wa-blank" aria-hidden="true">{name}</span>
          </div>
          {old && <div className="rp-wa-old">Your old site<small>{old}</small></div>}
        </div>
      </div>
    );
  }
  return (
    <Suspense fallback={null}>
      <LiveShop
        shop={shop}
        starter={null}
        style={null}
        path="/"
        books={shop.books}
        address={address}
        locked={!soon}
        status={soon ? "Not yet" : undefined}
        containScroll
        placeholder={<span className="rp-wa-blank" aria-hidden="true">{name}</span>}
        overlay={old ? <div className="rp-wa-old">Your old site<small>{old}</small></div> : undefined}
        className="rp-wa-frame"
      />
    </Suspense>
  );
}
type Draw = (address: string, props?: Partial<PictureProps>) => ReactNode;
type Common = { titleId: string; error: string; onClose: () => void; picture: Draw };

// ── I have my own ──

function OwnPage({ busy, finds, instead, nobody, onTyped, onConnect, onFind, onBuy, onBack, picture, ...common }: Common & {
  busy: boolean; finds: boolean; /** The unfinished address this one takes the place of. */ instead: string; /** Typed, but nobody owns it. */ nobody: string;
  onTyped: () => void; onConnect: (name: string, sure?: boolean) => void; onFind: () => void; onBuy: (name: string) => void; onBack?: () => void;
}) {
  const [draft, setDraft] = useState(instead);
  const [wrong, setWrong] = useState("");
  const form = useId();
  const { cleaned, suggestion } = cleanDomainDraft(draft);
  const send = (e: FormEvent) => {
    e.preventDefault();
    const problem = draftProblem(cleaned);
    setWrong(problem);
    if (problem) return;
    onConnect(cleaned);
  };
  return (
    <Step {...common} error={wrong || common.error} onBack={onBack} title={instead ? "What's the right address?" : "What's your address?"} sub={instead ? `It takes the place of ${instead}.` : "It stays yours, where you bought it."} side={picture(cleaned.includes(".") ? cleaned : "yourshop.com")}
      foot={<>
        <Main type="submit" form={form} busy={busy} disabled={!draft.trim() || !!nobody}>Continue</Main>
        {finds ? <button type="button" className="rp-wa-link" onClick={onFind}>I don't have one yet</button>
          : <a className="rp-wa-link" href={BUY_DOMAIN_URL} target="_blank" rel="noopener noreferrer">I don't have one yet</a>}
      </>}>
      <form id={form} onSubmit={send} noValidate>
        <input className="rp-wa-input" data-autofocus aria-label="Your address" value={draft} inputMode="url" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} placeholder="yourshop.com"
          onChange={(e) => { setDraft(e.target.value); setWrong(""); onTyped(); }} />
      </form>
      <p className="rp-wa-hint">{suggestion
        ? <button type="button" className="rp-wa-link" data-domain-suggestion onClick={() => { setDraft(suggestion); setWrong(""); onTyped(); }}>Did you mean {suggestion}?</button>
        : nobody ? "" : "Paste it any way you like. We tidy it up."}</p>
      {nobody && (
        <div className="rp-wa-card" role="alert" data-nobody>
          <Row icon={<Dot tone="apricot"><Search size={20} aria-hidden /></Dot>} title={`Nobody owns ${boughtPartOf(nobody)} yet`} note="Check the spelling. If it's right, you can buy it."
            end={finds ? <button type="button" className="rp-wa-pill" onClick={() => onBuy(boughtPartOf(nobody))}>Buy it</button> : <a className="rp-wa-pill" href={BUY_DOMAIN_URL} target="_blank" rel="noopener noreferrer">Buy it</a>} />
          <Row icon={<Dot tone="plain"><Clock size={20} aria-hidden /></Dot>} title="Just bought it?" note="A new name can take a few minutes to show."
            end={<button type="button" className="rp-wa-pill" disabled={busy} onClick={() => onConnect(nobody, true)}>It's mine</button>} />
        </div>
      )}
    </Step>
  );
}

// ── Find a name ──

function FindPage({ query, setQuery, onOwn, onPick, picture, ...common }: Common & { query: string; setQuery: (q: string) => void; onOwn: () => void; onPick: (name: string) => void }) {
  const [names, setNames] = useState<FoundName[] | null>(null);
  const [looking, setLooking] = useState(false);
  const [error, setError] = useState("");
  const [again, setAgain] = useState(0);
  // Looks a moment after typing stops; only the newest answer is shown.
  useEffect(() => {
    const words = query.trim();
    if (words.length < 2) { setNames(null); setLooking(false); return; }
    let on = true;
    setLooking(true);
    const timer = window.setTimeout(async () => {
      try {
        const answer: any = await adminApi.customDomains("find", words);
        if (on) { setNames(answer.names || []); setError(""); }
      } catch (err: any) {
        if (on) setError(err?.code === "too_many" ? err.message : "We couldn't look just now.");
      } finally { if (on) setLooking(false); }
    }, 500);
    return () => { on = false; window.clearTimeout(timer); };
  }, [query, again]);
  const best = names?.find((n) => n.state === "free")?.name;
  return (
    <Step {...common} error="" tone="lilac" title="Find your name" sub="What each one costs every year, not just the first." side={picture(best || "yourshop.com")}
      foot={<button type="button" className="rp-wa-link" onClick={onOwn}>I already have one</button>}>
      <input className="rp-wa-input" data-autofocus aria-label="Name to look for" value={query} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="Your shop's name" maxLength={100} onChange={(e) => setQuery(e.target.value)} />
      <div className="rp-wa-card rp-wa-found" aria-live="polite" aria-busy={looking || undefined} data-looking={looking || undefined}>
        {error ? <Row title={error} end={<button type="button" className="rp-wa-pill" onClick={() => setAgain((n) => n + 1)}>Try again</button>} />
          : names === null ? <Row title={looking ? "Looking for free names…" : "Type a name to start"} />
          : names.length === 0 ? <Row title="No names from that" note="Use letters or numbers." />
          : names.map((n) => (
            <Row key={n.name} title={n.name}
              note={n.state === "taken" ? "Someone has this one." : [n.note, n.yearly !== null && `About US$${n.yearly} a year`, n.state === "unknown" && "Check it's free at the seller"].filter(Boolean).join(". ") + "."}
              end={n.state === "taken" ? <span className="rp-wa-pill" data-quiet>Taken</span>
                : <button type="button" className="rp-wa-pill" data-main={n.name === best || undefined} onClick={() => onPick(n.name)}>Choose<span className="rp-sr-only"> {n.name}</span></button>} />
          ))}
      </div>
    </Step>
  );
}

// ── An address on its way ──

function AddressPage({ name, check, view, busy, isMain, takesOver, picture, onLook, onChoose, onByHand, onAllow, ...common }: Common & {
  name: string; check?: DomainCheck; view: DomainView; busy: boolean; isMain: boolean; takesOver: boolean; onLook: () => void; onChoose: (keep: boolean) => void; onByHand: () => void; onAllow?: () => void; onOther?: () => void;
}) {
  const seller = check?.seller || null;
  const guide = check?.guide;
  const www = check?.partner?.name ?? null;
  const share = guide && <Share guide={guide} />;
  const openSeller = guide?.openUrl && seller
    ? <a className="rp-wa-main-btn" href={guide.openUrl} target="_blank" rel="noopener noreferrer" data-open-seller>{sellerIcon(seller)}Open {seller}<ExternalLink size={17} aria-hidden /></a>
    : <Main busy={busy} onClick={onLook}>Look again now</Main>;

  if (view === "live") return <LivePage {...common} name={name} isMain={isMain} www={!!wwwPartnerOf(name) && check?.partner?.state === "live"} picture={picture} />;

  if (view === "ask") return (
    <Step {...common} title={`Is anyone using ${name} now?`} sub="Something opens there today. It could be your old website, or just a page the seller put up." side={picture(name, { soon: true, old: "Visitors see this" })}
      foot={<span className="rp-wa-note">Your email stays as it is either way.</span>}>
      <div className="rp-wa-card">
        <Row icon={<Dot tone="mint"><Store size={20} aria-hidden /></Dot>} title="Yes, keep it open for now" note={`Your shop gets ready first, so nobody finds it closed. Two short visits${seller ? ` to ${seller}` : ""}.`}
          end={<button type="button" className="rp-wa-pill" data-main disabled={busy} onClick={() => onChoose(true)}>Keep it<span className="rp-sr-only"> open for now</span></button>} />
        <Row icon={<Dot tone="sky"><Globe size={20} aria-hidden /></Dot>} title="No, switch right away" note="One visit. The address may not open for a few hours."
          end={<button type="button" className="rp-wa-pill" disabled={busy} onClick={() => onChoose(false)}>Switch<span className="rp-sr-only"> right away</span></button>} />
      </div>
    </Step>
  );

  if (view === "allow") return (
    <Step {...common} title={seller ? `${seller} looks after your address` : "One press and it's connected"} sub="Sign in there, say yes, and you come straight back." side={picture(name, { soon: true })}
      foot={<>
        <a className="rp-wa-main-btn" href={check!.allowUrl} data-allow onClick={() => leaveForSeller(name)}>{sellerIcon(seller)}{seller ? `Connect with ${seller}` : "Connect my address"}</a>
        <button type="button" className="rp-wa-link" onClick={onByHand}>Do it by hand</button>
      </>}>
      <div className="rp-wa-card">
        <Row icon={<Dot tone="mint"><Store size={20} aria-hidden /></Dot>} title="Your shop opens here" note={www ? `${name}, and www too.` : name} />
        <Row icon={<Dot tone="sky"><Mail size={20} aria-hidden /></Dot>} title="Your email stays as it is" note="We never touch it." />
        <Row icon={<Dot tone="apricot"><Globe size={20} aria-hidden /></Dot>} title="It replaces any old website there" note="Finish its last orders first." />
      </div>
    </Step>
  );

  if (view === "hand" && guide) return (
    <Step {...common} onBack={onAllow} title={handTitle(check!)}
      sub={check!.move === "prepare" ? "Your old website stays open. These lines prove the address is yours, so we can make the padlock first."
        : check!.move === "switch" ? "The padlock is ready, so visitors go straight from your old website to your shop."
        : check!.soldBy ? `You bought it at ${check!.soldBy}, but ${seller || "another company"} looks after it now, so the lines go there. We tick each one off as it arrives.` : "We tick each line off as it arrives."}
      side={<>{picture(name, { soon: true, ...(check!.move ? { old: check!.move === "prepare" ? "Stays open" : "Open until you switch" } : {}) })}<Notes move={check!.move} /></>}
      foot={<>{openSeller}{share}</>}>
      {guide.path && <p className="rp-wa-path" aria-label={`Where to go at ${seller}: ${guide.path.join(", then ")}`}>{guide.path.map((p, i) => <span key={i} aria-hidden="true">{p}{i < guide.path!.length - 1 && <ChevronRight size={16} />}</span>)}</p>}
      <Lines lines={guide.lines} zone={guide.zone} />
      <details className="rp-wa-how"><summary>{guide.path ? "Show me step by step" : seller ? `Where to find this at ${seller}` : "Where to find this"}</summary><ol>{guide.steps.map((s, i) => <li key={i}>{s}</li>)}</ol></details>
      {check!.move === "prepare" && <button type="button" className="rp-wa-link" disabled={busy} onClick={() => onChoose(false)}>Switch right away instead</button>}
      <div className="rp-wa-phone"><Notes move={check!.move} /></div>
    </Step>
  );

  if (view === "fix" && check) {
    const cloud = check.trouble?.some((t) => t.kind === "proxy");
    const old = guide?.lines.filter((l) => l.action === "remove") ?? [];
    if (cloud) return (
      <Step {...common} tone="apricot" title="Turn the orange cloud grey" sub={`At Cloudflare, each line has a small cloud beside it. While it's orange, Cloudflare stands in front of your shop and the padlock can't be added.`}
        side={picture(name, { soon: true })} foot={<>{openSeller}{share}</>}>
        {!!guide?.lines.length && <Lines lines={guide.lines.filter((l) => l.action === "add" && l.status !== "in")} zone={guide.zone} note="If a line with this name is there already, change it to this. Then press its cloud." />}
      </Step>
    );
    if (old.length) return (
      <Step {...common} tone="apricot" title={old.length === 1 ? "One old line is in the way" : "Some old lines are in the way"} sub={`Some visitors still land on your old website. Take ${old.length === 1 ? "this line" : "these lines"} out and you're done.`}
        side={picture(name, { soon: true, old: "Some visitors see this" })} foot={<>{openSeller}{share}</>}>
        <Lines lines={old} zone={guide!.zone} />
        {check.wait && <p className="rp-wa-hint">After that, it can take up to {check.wait} to reach everyone.</p>}
      </Step>
    );
    return (
      <Step {...common} tone="apricot" title="Your address needs one more yes" sub="It only takes padlocks from another company. Add these lines so ours works too." side={picture(name, { soon: true })} foot={openSeller}>
        <div className="rp-wa-card">
          {PADLOCK_LINES.map((value) => <div key={value} data-guide-line><Row icon={<Dot tone="sky"><ShieldCheck size={20} aria-hidden /></Dot>} title="Let our padlock in" note="Leave the lines that are there." /><Cells cells={[["Type", "CAA"], ["Name", "@"], ["Tag", "issue"], ["Value", value]]} /></div>)}
        </div>
      </Step>
    );
  }

  if (view === "taken") return (
    <Step {...common} tone="apricot" title="Another website still has this address" sub={`${name} is connected somewhere else. Take it off that website first, then look again here.`} side={picture(name, { soon: true, old: "Visitors see this" })}
      foot={<Main busy={busy} onClick={onLook}>Look again now</Main>}>
      <div className="rp-wa-card">
        <Row icon={<Dot tone="apricot">1</Dot>} title="Sign in where your old website is" note="Its settings list the addresses it uses." />
        <Row icon={<Dot tone="apricot">2</Dot>} title={`Remove ${name} there`} note="Only from the website. Keep the address itself." />
        <Row icon={<Dot tone="apricot">3</Dot>} title="Come back and look again" note="It can take an hour to let go." />
      </div>
    </Step>
  );

  if (check?.move === "making" || check?.move === "prepare") return (
    <Step {...common} title={check.move === "making" ? "Getting your two lines ready" : "Making your padlock now"} sub={check.move === "making" ? "This takes a few minutes. The page moves on by itself." : "Usually a few hours. You can close this. We'll email you when it's time to switch."}
      side={picture(name, { soon: true, old: "Stays open" })} foot={<><Main onClick={common.onClose}>Done</Main><button type="button" className="rp-wa-link" disabled={busy} onClick={() => onChoose(false)}>Switch right away instead</button></>}>
      <div className="rp-wa-card">
        <Row icon={<Dot tone="mint"><Check size={20} aria-hidden /></Dot>} title="Your old website is still open" note="Visitors notice nothing." />
        <Row icon={<Dot tone="sky"><Clock size={20} aria-hidden /></Dot>} title="Making the padlock" note="So your shop is secure from its first visitor." />
        <Row icon={<Dot tone="plain"><Store size={20} aria-hidden /></Dot>} title="You switch when you like" note="One more short visit, and your shop opens here." />
      </div>
    </Step>
  );

  // The first look failed: it is tried again by itself, but the owner isn't left with "a moment" that never ends.
  if (!check && common.error) return (
    <Step {...common} tone="apricot" title="We couldn't look just now" side={picture(name, { soon: true })}
      foot={<><Main busy={busy} onClick={onLook}>Try again</Main><button type="button" className="rp-wa-link" onClick={common.onClose}>Later</button></>} />
  );

  const securing = check?.state === "securing" || view === "wait";
  return (
    <Step {...common} title={securing ? "Connected. Adding the padlock now" : `Getting ${name} ready`} sub={securing ? check?.slow ? "This one is taking longer than usual. It normally finishes by itself, and there's nothing for you to do. We'll email you." : "Usually a few hours, a day at most. You can close this. We'll email you." : "This takes a moment."}
      side={picture(name, { soon: true })} foot={<><Main onClick={common.onClose}>Done</Main><span className="rp-wa-note">Your free address works meanwhile.</span></>}>
      <ol className="rp-wa-track">
        <li><Dot tone={securing ? "mint" : "sky"}>{securing ? <Check size={20} aria-hidden /> : <Clock size={20} aria-hidden />}</Dot><span><b>{securing ? "Connected" : "Connecting"}</b><small>{www ? `${name} and www point to your shop.` : `${name} points to your shop.`}</small></span></li>
        <li><Dot tone={securing ? "sky" : "plain"}><Clock size={20} aria-hidden /></Dot><span><b>Making it secure</b><small>So people see the padlock and can pay safely.</small></span></li>
        <li><Dot tone="plain"><Store size={20} aria-hidden /></Dot><span><b>Open for visitors</b><small>{takesOver ? "It becomes your main address by itself." : "It brings people to your shop too."}</small></span></li>
      </ol>
    </Step>
  );
}

/** The lines for whoever looks after the address: by email, or copied into any chat. */
function Share({ guide }: { guide: DomainGuide }) {
  const [open, setOpen] = useState(false);
  const first = useRef<HTMLAnchorElement>(null);
  useEffect(() => { if (open) first.current?.focus(); }, [open]);
  if (!open) return <button type="button" className="rp-wa-link" onClick={() => setOpen(true)}>Send this to someone</button>;
  return (
    <span className="rp-wa-send">
      <a ref={first} className="rp-wa-link" href={guideMailto(guide)}>Email it</a>
      <button type="button" className="rp-wa-link" onClick={() => copyText(guide.message.body, "Message")}>Copy it</button>
    </span>
  );
}

/** What to know while adding lines: beside them on a computer, under them on a phone. */
const Notes = ({ move }: { move?: DomainCheck["move"] }) => (
  <ul className="rp-wa-notes">
    <li>We keep looking by ourselves. Most lines show within the hour.</li>
    <li>Leave any mail lines alone, so your email keeps working.</li>
    <li>{move === "prepare" ? "Leave the old website's lines too. They go last." : move === "switch" ? "Finish the old website's last orders first." : "Any old website stops showing here once the lines are in."}</li>
  </ul>
);

/** The lines to add or take out, each ticked as it shows. The first one still to do is open. */
function Lines({ lines, zone, note }: { lines: GuideLine[]; zone: string; note?: string }) {
  const todo = lines.findIndex((l) => l.status !== "in");
  const [open, setOpen] = useState<number | null>(null);
  const at = open ?? todo;
  return (
    <div className="rp-wa-card" data-lines>
      {lines.map((line, i) => {
        const done = line.status === "in";
        const title = lineTitle(line), slip = slipNote(line, zone), boxes = line.boxes;
        const nameBox = boxes?.name ?? "Name", valueBox = boxes?.value ?? "Value";
        return (
          <div key={`${line.action}-${line.kind}-${line.name}-${line.value}`} data-guide-line data-open={at === i || undefined}>
            <button type="button" className="rp-wa-row" aria-expanded={at === i} onClick={() => setOpen(at === i ? -1 : i)}>
              <Dot tone={done ? "mint" : line.action === "remove" ? "apricot" : "plain"}>{done ? <Check size={20} /> : line.action === "remove" ? <Minus size={20} /> : i + 1}</Dot>
              <span className="rp-wa-row-words"><b>{title}</b><small>{done ? "We can see it." : line.action === "remove" ? "Delete this line." : slip ?? note ?? "Copy this into a new line."}</small></span>
              <span className="rp-wa-status" data-tone={done ? "mint" : slip || line.status === "in_the_way" ? "apricot" : "plain"}>{done ? "Found" : slip ? "Nearly" : line.status === "in_the_way" ? "Still there" : line.status ? "Not yet" : "Checking"}</span>
            </button>
            {at === i && <Cells copy={line.action === "add"} cells={[...(line.pick ? [["Type", boxes?.type ?? line.pick]] : []), [nameBox, boxes?.empty ? "" : line.name], ...(line.priority !== undefined ? [["Priority", String(line.priority)]] : []), [valueBox, line.value]] as [string, string][]} />}
          </div>
        );
      })}
    </div>
  );
}
/** One line as the seller's own form shows it: a box each, named as theirs are. An empty one is left empty. */
function Cells({ cells, copy = true }: { cells: [string, string][]; copy?: boolean }) {
  return (
    <dl className="rp-wa-cells">
      {cells.map(([k, v]) => <div key={k} data-box={k === cells.at(-1)![0] && !cells.some(([c]) => c === "Tag") ? "wide" : undefined}><dt>{k}</dt><dd data-empty={!v || undefined}>{v || "Leave empty"}</dd>{copy && v && k !== "Type" && k !== "Tag" && <button type="button" className="rp-wa-link" aria-label={`Copy ${k.toLowerCase()}`} onClick={() => copyText(v, k)}>Copy</button>}</div>)}
    </dl>
  );
}

function LivePage({ name, isMain, www, picture, ...common }: Common & { name: string; isMain: boolean; www: boolean }) {
  const url = `https://${name}`;
  const [code, setCode] = useState("");
  useEffect(() => { let on = true; void import("./stockroom/qrCodesStore").then((m) => m.qrPicture(url)).then((src) => { if (on) setCode(src); }, () => {}); return () => { on = false; }; }, [url]);
  return (
    <Step {...common} tone="mint" title={`${name} is open`} sub={isMain ? `It's now on your emails, receipts and links to your shop${www ? ", with www too" : ""}. Your free address still works.` : "It brings people to your shop too. Your main address stays as it is."} side={picture(name)}
      foot={<><a className="rp-wa-main-btn" href={url} target="_blank" rel="noopener noreferrer">See my shop<ExternalLink size={17} aria-hidden /></a><button type="button" className="rp-wa-link" onClick={common.onClose}>Back to Settings</button></>}>
      <div className="rp-wa-share">
        {code ? <img src={code} alt="Code that opens your shop" width={112} height={112} /> : <span className="rp-wa-share-blank" aria-hidden="true" />}
        <div><b>Tell people</b><p>Print the code for your counter, or copy the link.</p>
          <span><button type="button" className="rp-wa-link" onClick={() => copyText(url, "Link")}>Copy link</button>{code && <a className="rp-wa-link" href={code} download={`${name}.gif`}>Save the code</a>}</span></div>
      </div>
    </Step>
  );
}
