// The shop card in a customer's account: a band on the first page that offers it, and a page of its own (`/account/card`)
// to show at the counter. The code is asked for only when the card is opened, which is what makes the card
// (functions/customerCards.js); the till reads it (admin/stockroom/TillPage.tsx). The thank-you page offers it too.
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Link } from "react-router";
import { cleanShopCard } from "../../../../shared/shopCard";
import { shopNameFromSettings } from "../../../../shared/shopIdentity";
import { shopTimeZone } from "../../../../shared/shopTimeZone";
import { customerAsk } from "../../../lib/customerAsk";
import { accountsEnabled } from "../customerAccounts";
import { faviconFor } from "../favicon";
import { ScanCode, ShopPass, type PassLine } from "../shopcard/ShopPass";
import { getCopy } from "../storeCopy";
import { regionProps } from "../storefrontRegions";
import type { AccountHome } from "./accountHome";
import { inAccountPreview } from "./accountPreview";
import { ACCOUNT_PATHS, type Copy } from "./accountRules";
import "./shopCard.css";

const cardAddress = () => `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}${ACCOUNT_PATHS.card}`;

/** "Sat, 2:00 p.m." this week, "Jan 9, 2:00 p.m." after it, on the shop's own clock. */
export function visitWords(iso: string, now = Date.now(), lang?: string): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return "";
  const soon = at.getTime() - now < 6 * 86400000;
  return new Intl.DateTimeFormat(lang, { timeZone: shopTimeZone(), hour: "numeric", minute: "2-digit", ...(soon ? { weekday: "short" } : { month: "short", day: "numeric" }) }).format(at);
}

type Facts = Pick<AccountHome, "points" | "giftCards" | "card">;
/** What this customer's card says, from what the account already knows. */
export function cardLines(look: ReturnType<typeof cleanShopCard>, home: Facts, copy: Copy, formatPrice: (n: number) => string): { top: PassLine | null; lines: PassLine[] } {
  const { shows } = look, gift = home.giftCards.reduce((sum, card) => sum + card.balanceMinor, 0), lang = typeof document === "undefined" ? undefined : document.documentElement.lang || undefined;
  const plain = (minor: number) => formatPrice(minor / 100).replace(/[.,]00(?=\D*$)/, "");
  return {
    top: shows.points && home.points ? { label: copy("accountShopCardPoints"), value: String(home.points.balance) } : null,
    lines: [
      home.card?.name && { label: copy("accountShopCardName"), value: home.card.name },
      shows.points && home.points && { label: copy("accountShopCardReward"), value: copy("accountShopCardOff", { amount: plain(home.points.rewardMinor) }) },
      shows.visit && home.card?.visit && { label: copy("accountShopCardVisit"), value: visitWords(home.card.visit, Date.now(), lang) },
      shows.gift && gift > 0 && { label: copy("accountShopCardGift"), value: plain(gift) },
      shows.plan && home.card?.plan && { label: copy("accountShopCardPlan"), value: home.card.plan },
    ].filter((line): line is PassLine => !!line).slice(0, 3),
  };
}

type Props = { design: any; settings: any; home: Facts; formatPrice: (n: number) => string };

function Pass({ design, settings, home, formatPrice, code }: Props & { code?: string }) {
  const copy: Copy = (key, vars) => getCopy(design, key, vars), look = cleanShopCard(settings?.shopCard);
  return <ShopPass look={look} shop={shopNameFromSettings(settings)} icon={faviconFor(design)} {...cardLines(look, home, copy, formatPrice)} code={code} codeLabel={copy("accountShopCardCode")} />;
}

const NOTHING: Facts = { points: null, giftCards: [], card: null };

/** The offer to keep the card on a phone: a button on a phone, a code for its camera on a computer. */
export function CardBand({ region, ...props }: Omit<Props, "home"> & { home?: Facts; region: "accountShopCard" | "checkoutShopCard" }) {
  const copy: Copy = (key, vars) => getCopy(props.design, key, vars), look = cleanShopCard(props.settings?.shopCard);
  const address = cardAddress();
  return (
    <section {...(region === "accountShopCard" ? regionProps("accountShopCard") : regionProps("checkoutShopCard"))} aria-labelledby="fm-card-h" className="fm-card-band" style={{ "--card": look.colour } as React.CSSProperties}>
      <div className="fm-card-in">
      <div className="fm-card-peek" aria-hidden="true"><Pass {...props} home={props.home || NOTHING} /></div>
      <div className="fm-card-say">
        <h2 id="fm-card-h">{copy("accountShopCardKeep")}</h2>
        <p>{copy("accountShopCardText")}</p>
        <div className="fm-card-camera"><ScanCode text={address} label={copy("accountShopCardCamera")} /><p>{copy("accountShopCardCamera")}</p></div>
        <Link to={ACCOUNT_PATHS.card} className="fm-track-btn">{copy("accountShopCardOpen")}</Link>
      </div>
      </div>
    </section>
  );
}

/** After paying, while the shop offers its card there. */
export function CardAfterPaying({ design, settings, formatPrice }: Omit<Props, "home">) {
  const look = cleanShopCard(settings?.shopCard);
  return look.on && look.afterPay && accountsEnabled(design) ? <CardBand design={design} settings={settings} formatPrice={formatPrice} region="checkoutShopCard" /> : null;
}

/** The card itself, to show at the counter. */
export function CardPage(props: Props) {
  const copy: Copy = (key, vars) => getCopy(props.design, key, vars);
  const [code, setCode] = useState<string | null>(null), [failed, setFailed] = useState(false), [ask, setAsk] = useState(0);
  useEffect(() => {
    if (inAccountPreview()) { setCode("CARD-23456789ABCDEFGHJKLM"); return undefined; }
    let live = true;
    setFailed(false);
    void customerAsk({ action: "accountCard" }).then((answer) => { if (!live) return; if (answer?.code) setCode(answer.code); else setFailed(true); });
    return () => { live = false; };
  }, [ask]);
  // The screen stays lit while someone waits in line with it open, where the phone allows it.
  useEffect(() => {
    if (!code) return undefined;
    let lock: any = null, live = true;
    void (navigator as any).wakeLock?.request?.("screen").then((held: any) => { if (live) lock = held; else void held.release(); }, () => {});
    return () => { live = false; void lock?.release?.(); };
  }, [code]);
  return (
    <section {...regionProps("accountShopCard")} className="fm-acct-sec fm-card-page">
      <Pass {...props} code={code || undefined} />
      {failed ? <div role="alert" className="fm-card-under"><p>{copy("accountShopCardFailed")}</p><button type="button" className="fm-track-btn" onClick={() => setAsk((n) => n + 1)}>{copy("accountHistoryRetry")}</button></div>
        : <p role="status" className="fm-card-under">{code ? copy("accountShopCardShow") : <><Loader2 className="animate-spin" size={18} aria-hidden="true" /> {copy("accountPartLoading")}</>}</p>}
    </section>
  );
}
