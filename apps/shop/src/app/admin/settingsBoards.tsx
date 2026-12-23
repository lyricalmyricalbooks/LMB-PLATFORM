/**
 * The tiles along the top of the Settings pages (restyle, 23 December 2026): each says where that setting stands before
 * the fields. Built from the shared board (riso/board.tsx): apricot needs you, mint is money or working, lilac is people.
 */
import { useEffect, useState, type ReactNode } from "react";
import { Accessibility, Check, ChevronDown, FileText, HardDriveDownload, Hourglass, Landmark, ShieldCheck, Store, Truck, Undo2, type LucideIcon } from "lucide-react";
import { BrandLogo, type BrandId } from "../components/brand/BrandLogo";
import { adminApi } from "./api";
import { accountConnected, needsLine, type PlatformPaymentsAnswer } from "./platformPayments";
import type { PaymentIssue } from "./paymentHealth";
import { providerName } from "../../lib/shopProfile";
import { PrimaryButton, SecondaryButton, Toggle } from "./riso/components";
import { Board, BoardTile, Initials, InitialsStack, Meter, RankBars, TileList, TileRow } from "./riso/board";
import { TileArt } from "./riso/tileArt";
import type { TaxRate } from "./taxRatesEdit";
import { jumpWhenShown } from "./settingsLayout";
import "./settingsBoards.css";

/** A small round icon for a tile's row or corner. */
export const StIcon = ({ children, tone }: { children: ReactNode; tone?: "mint" | "apricot" | "sky" | "lilac" }) =>
  <span className="st-icon" data-tone={tone} aria-hidden="true">{children}</span>;

// ── Your shop ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** What a shopper would look for, and where to fill it in. The two required fields stay the save bar's job. */
export function shopGaps(settings: any): Array<{ id: string; name: string; anchor: string; filled: boolean }> {
  const has = (v: unknown) => !!String(v ?? "").trim();
  const loc = settings?.location || {};
  return [
    { id: "about", name: "About your shop", anchor: "gs-identity", filled: has(settings?.info?.description) },
    { id: "address", name: "Address", anchor: "gs-location", filled: has(loc.street) && has(loc.city) },
    { id: "social", name: "Social media", anchor: "gs-social", filled: Object.values(settings?.social || {}).some(has) },
    { id: "returns", name: "Returns policy", anchor: "gs-policies", filled: has(settings?.policies?.returns) },
  ];
}

export function YourShopBoard({ settings }: { settings: any }) {
  const name = String(settings?.info?.name || "").trim();
  const gaps = shopGaps(settings);
  const left = gaps.filter((g) => !g.filled);
  const place = [settings?.location?.city, settings?.location?.state].filter(Boolean).join(", ");
  return (
    <Board label="Your shop at a glance" wide>
      <BoardTile title="How shoppers see you" tone="mint">
        <div className="st-shop">
          <span className="st-shop-mark" aria-hidden="true">{name ? name.charAt(0).toUpperCase() : <Store size={26} />}</span>
          <div>
            <p className="rp-btile-big" data-size="name">{name || "Your shop's name"}</p>
            <p className="rp-btile-line">{[settings?.info?.email, place].filter(Boolean).join(" · ") || "Add your name and email below."}</p>
          </div>
        </div>
        {settings?.info?.description && <p className="st-shop-about">{settings.info.description}</p>}
      </BoardTile>
      {left.length ? (
        <BoardTile title="Worth filling in" chart="apricot">
          <TileList label="Worth filling in">
            {left.slice(0, 4).map((g) => <TileRow key={g.id} media={<StIcon><Hourglass size={15} /></StIcon>} name={g.name} onOpen={() => jumpWhenShown(g.anchor)} />)}
          </TileList>
        </BoardTile>
      ) : (
        <BoardTile title="All filled in" chart="mint">
          <TileList label="Filled in">{gaps.map((g) => <TileRow key={g.id} media={<StIcon tone="mint"><Check size={15} /></StIcon>} name={g.name} />)}</TileList>
        </BoardTile>
      )}
    </Board>
  );
}

// ── Policies and whether the shop is open ─────────────────────────────────────────────────────────────────────────────

const POLICY_LOOK: Record<string, [LucideIcon, "mint" | "apricot" | "sky" | "lilac"]> = {
  shipping: [Truck, "sky"], returns: [Undo2, "apricot"], privacy: [ShieldCheck, "lilac"], terms: [FileText, "mint"], accessibility: [Accessibility, "sky"],
};

export function PoliciesTile({ live, of }: { live: number; of: number }) {
  return (
    <div className="st-policy-tile">
      <div><strong>{live} of {of}</strong><span>{live === of ? "All on your website, in the footer." : "on your website. Shoppers read returns and shipping before they buy."}</span></div>
      <Meter value={live} of={of} label={`${live} of ${of} policies written`} />
    </div>
  );
}

/** One policy: its picture, whether shoppers can read it and its first lines; the box to write in opens under it. */
export function PolicyCard({ id, title, text, open, onToggle, children }: { id: string; title: string; text: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  const [Icon, tone] = POLICY_LOOK[id] ?? [FileText, "sky" as const];
  const written = !!text.trim();
  return (
    <section className="st-policy" data-open={open || undefined} data-policy={id}>
      <button type="button" className="st-policy-head" aria-expanded={open} aria-controls={`policy-${id}`} onClick={onToggle}>
        <StIcon tone={tone}><Icon size={18} /></StIcon>
        <span className="st-policy-words"><strong>{title}</strong>{!open && <small>{written ? text.trim().slice(0, 140) : "Not written yet, so shoppers don't see it."}</small>}</span>
        <span className="st-policy-state" data-on={written || undefined}>{written ? "On your website" : "Hidden"}</span>
        <ChevronDown size={18} aria-hidden className="st-policy-chevron" />
      </button>
      <div id={`policy-${id}`} className="st-policy-body" hidden={!open}>{children}</div>
    </section>
  );
}

/** The shop as a visitor finds it, drawn small: open, open but not selling, or behind the wall. */
export function ShopWindow({ state, name }: { state: string; name: string }) {
  return (
    <span className="st-window" data-state={state} aria-hidden="true">
      <span className="st-window-bar"><b>{name || "Your shop"}</b>{state === "open" && <i>Bag 1</i>}</span>
      {state === "construction" ? <span className="st-window-wall"><em>Opening soon</em></span>
        : <><span className="st-window-goods"><i /><i /><i /></span><span className="st-window-buy">{state === "open" ? "Buy now" : "Back soon"}</span></>}
    </span>
  );
}

// ── Payments ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Where card payments stand on a Colophon shop: the connected account's own answer, or null while it can't be read. */
function useCardAccount(on: boolean) {
  const [answer, setAnswer] = useState<PlatformPaymentsAnswer | null>(null);
  useEffect(() => {
    if (!on) return;
    let live = true;
    Promise.resolve().then(() => adminApi.platformPayments("status")).then((a) => { if (live) setAnswer(a); }, () => {});
    return () => { live = false; };
  }, [on]);
  return answer;
}

export function PaymentsBoard({ issues: found, testMode, platformCards, stripeOn, paypalOn, manual, onTestMode, onWays }: {
  issues: PaymentIssue[]; testMode: boolean; platformCards: "stripe" | "square" | null; stripeOn: boolean; paypalOn: boolean;
  manual: Array<{ id: string; name: string }>; onTestMode: (on: boolean) => void; onWays: () => void;
}) {
  const account = useCardAccount(!!platformCards);
  const connected = account ? accountConnected(account) : false;
  const takesCards = connected && account?.chargesEnabled === true;
  const cardNeeds = account ? needsLine(account) : null;
  const other = paypalOn || manual.length > 0;
  // Once the connected account has answered, it says whether cards work, not the shop's own (unused) card settings.
  const issues = platformCards && account ? found.filter((i) => i.id !== "no-gateway" && !i.id.startsWith("stripe-")) : found;
  const blocking = issues.filter((i) => i.severity === "blocking");
  // A Colophon shop whose account can't take cards, and that offers nothing else, can't be paid.
  const noCards = !!platformCards && !!account && !takesCards;
  const stopped = blocking.length > 0 || (noCards && !other);
  // Nothing is claimed about cards until the account has answered.
  const waiting = !!platformCards && !account && !other;
  const cards = platformCards ? (takesCards ? platformCards : null) : stripeOn ? "stripe" as const : null;
  const logos: BrandId[] = [...(cards ? [cards as BrandId, "visa" as BrandId, "mastercard" as BrandId] : []), ...(paypalOn ? ["paypal" as BrandId] : [])];
  const ways = [cards && `cards through ${providerName(cards)}`, paypalOn && "PayPal", ...manual.map((m) => m.name)].filter(Boolean) as string[];
  const head = waiting ? "Checking your card payments"
    : stopped ? (noCards && !blocking.length ? (connected ? "You can't take cards yet" : `Connect ${providerName(platformCards!)} to get paid`) : "Shoppers can't pay yet")
    : testMode ? "Ready for test payments" : "Ready to take real payments";
  const notes = [...issues.filter((i) => i.id !== "test-mode"), ...(noCards && (connected || other)
    ? [{ id: "cards", label: connected ? `${providerName(platformCards!)} needs you` : `${providerName(platformCards!)} isn't connected`, detail: cardNeeds || (connected ? "Card payments aren't switched on for this account yet." : "Shoppers can't pay by card."), severity: stopped ? "blocking" : "warning" } as PaymentIssue] : [])];
  return (
    <Board label="Payments at a glance" wide>
      <BoardTile title="Getting paid" media={<TileArt name="bank" />} tone={stopped ? "apricot" : waiting ? undefined : "mint"}>
        <p className="rp-btile-big" data-size="words" role="status">{head}</p>
        {!stopped && ways.length > 0 && <p className="rp-btile-line">Shoppers can pay with {ways.length > 1 ? `${ways.slice(0, -1).join(", ")} and ${ways[ways.length - 1]}` : ways[0]}.</p>}
        {notes.length > 0 && (
          <ul className="st-notes" aria-label="Payment readiness issues">
            {notes.map((n) => <li key={n.id}><strong>{n.label}</strong><span>{n.detail}</span></li>)}
          </ul>
        )}
        <div className="rp-btile-foot">
          {logos.length > 0 && <span className="st-logos">{logos.map((id) => <BrandLogo key={id} id={id} />)}{manual.length > 0 && <StIcon><Landmark size={17} /></StIcon>}</span>}
          {stopped ? <PrimaryButton onClick={onWays}>Set up ways to pay</PrimaryButton> : <SecondaryButton onClick={onWays}>Ways to pay</SecondaryButton>}
        </div>
      </BoardTile>
      <BoardTile title="Test mode" chart="sky" art="card" tone={testMode ? "apricot" : undefined} phone>
        <p className="rp-btile-big" data-size="name">{testMode ? "On" : "Off"}</p>
        <p className="rp-btile-note">{testMode ? "No real charges. Orders are marked test." : "Real cards are charged. Switch it on to rehearse."}</p>
        <div className="rp-btile-foot"><Toggle label="Test mode" checked={testMode} onChange={onTestMode} /></div>
      </BoardTile>
    </Board>
  );
}

// ── Sales tax ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The rates a shopper meets most, highest first: whole-order rates only (a kind's own rate is in the table). */
export function topRates(rates: TaxRate[], count = 5) {
  return rates.filter((r) => !(r as any).kinds?.length && Number(r.rate) > 0)
    .map((r) => ({ key: `${r.country}-${r.region || ""}`, name: r.region || r.country, value: Number(r.rate), text: `${Number(r.rate)}%` }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name)).slice(0, count);
}

export function TaxBars({ rates }: { rates: TaxRate[] }) {
  const rows = topRates(rates);
  return rows.length ? <RankBars label="Highest rates" rows={rows.map((r) => ({ ...r, tone: "mint" as const }))} /> : null;
}

// ── Team ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

export function TeamBoard({ people, waiting, busy, onResend }: {
  people: string[]; waiting: Array<{ email: string; name: string; role: string }>; busy: boolean; onResend: (email: string) => void;
}) {
  const n = people.length;
  return (
    <Board label="Team at a glance" wide>
      <BoardTile title="Who can open your shop" media={<TileArt name="key" />} tone="lilac">
        <p className="rp-btile-big">{n} <small>{n === 1 ? "person" : "people"}</small></p>
        <p className="rp-btile-line">{n === 1 ? "Just you so far." : "Each signs in with their own Google account."}</p>
        <div className="rp-btile-foot"><InitialsStack names={people} size={48} />{n > 3 && <span className="st-more">+{n - 3}</span>}</div>
      </BoardTile>
      {waiting.length > 0 && (
        <BoardTile title={waiting.length === 1 ? "Hasn't signed in yet" : `${waiting.length} haven't signed in yet`} tone="apricot">
          <TileList label="Invited">
            {waiting.slice(0, 3).map((m) => <TileRow key={m.email} media={<Initials name={m.name} plain size={36} />} name={m.name} note={m.role} />)}
          </TileList>
          {waiting.length === 1 && <div className="rp-btile-foot"><SecondaryButton size="sm" disabled={busy} onClick={() => onResend(waiting[0].email)}>Send invite again</SecondaryButton></div>}
        </BoardTile>
      )}
    </Board>
  );
}

// ── Your data ────────────────────────────────────────────────────────────────────────────────────────────────────────

export function BackupsTile({ onOpen }: { onOpen: () => void }) {
  return (
    <BoardTile title="Backups & downloads" art="sheet" tone="sky" phone>
      <StIcon><HardDriveDownload size={20} /></StIcon>
      <p className="rp-btile-line">A copy of your whole shop, kept in the stockroom.</p>
      <div className="rp-btile-foot"><SecondaryButton onClick={onOpen}>Open Backups</SecondaryButton></div>
    </BoardTile>
  );
}
