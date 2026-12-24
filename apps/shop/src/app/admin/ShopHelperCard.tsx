import { useCallback, useEffect, useState } from "react";
import { noteShopHelper, shopHelperApi, type ShopHelperStatus } from "./shopHelper";
import { PrimaryButton, SecondaryButton, SectionCard, TextField, Toggle } from "./riso/components";
import "./runningCosts.css";

// Settings › Billing › Shop helper: the owner's switch and monthly limit for the AI help inside their shop. The limit,
// the counting and the price are the platform's (services/helper); this card only shows them and sends the owner's
// choice through the shop's server (functions/shopHelper.js). Shops the helper isn't offered to see nothing.

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const monthName = (month: string) => new Date(`${month}-15T12:00:00Z`).toLocaleDateString(undefined, { month: "long", year: "numeric" });
/** The typed monthly limit in cents, or null when it isn't a whole-cent amount from $1 to $100. */
export function helperLimitCents(typed: string): number | null {
  const text = typed.trim().replace(/^\$/, "");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const cents = Math.round(Number(text) * 100);
  return cents >= 100 && cents <= 10_000 ? cents : null;
}

export function ShopHelperCard({ onChange, noSwitch = false }: { /** Beside the Helper tab's own switch, so there aren't two. */ noSwitch?: boolean; /** Told when the owner switches it or changes the limit. */ onChange?: (status: ShopHelperStatus) => void }) {
  const [status, setStatus] = useState<ShopHelperStatus | null>(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState<"switch" | "limit" | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const show = useCallback((next: ShopHelperStatus) => {
    setStatus(next);
    noteShopHelper(next);
    if (next.available) setTyped((next.limitCents / 100).toFixed(2));
  }, []);
  useEffect(() => {
    let live = true;
    // Nothing shows until the shop's server says the helper is offered here, so a failed read shows nothing either.
    shopHelperApi.call().then((next) => { if (live) show(next); }, () => {});
    return () => { live = false; };
  }, [show]);

  // Colophon switched AI off for every shop: say so, since the owner's own switch can do nothing until it's back.
  if (status?.offForAll) return (
    <SectionCard title="Shop helper" description="AI help inside your shop, at cost." collapsible={false}>
      <p role="status" className="rp-rc-note">Off for every shop on Colophon right now. Nothing is sent to an AI and nothing is billed.</p>
    </SectionCard>
  );
  if (!status?.available) return null;

  const change = async (what: "switch" | "limit", body: { on?: boolean; limitCents?: number }) => {
    setBusy(what); setError(""); setSaved(false);
    try {
      const next = await shopHelperApi.call({ op: "set", ...body });
      // Saving answers without the earlier months on an older platform, so keep the ones already read.
      const kept = { ...next, history: next.history ?? status?.history };
      show(kept); onChange?.(kept);
      if (what === "limit") setSaved(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That didn't save. Try again in a minute.");
    } finally { setBusy(null); }
  };

  const cents = helperLimitCents(typed);
  const allowed = status.trial ? Math.min(status.limitCents, status.trialLimitCents ?? 100) : status.limitCents;
  const share = allowed > 0 ? Math.min(1, status.usedCents / allowed) : 0;
  const full = status.usedCents >= allowed;
  const waiting = status.stopped === "unpaid" ? "Waiting until your last bill is paid."
    : status.stopped === "paused" ? "Waiting while your shop is paused." : "";

  return (
    <SectionCard title="Shop helper" description="AI help inside your shop, at cost. Off until you turn it on." collapsible={false}>
      <div className="rp-rc" data-shop-helper={status.on ? "on" : "off"}>
        {!noSwitch && <div className="rp-rc-switch">
          <Toggle label={status.on ? "On" : "Off"} checked={status.on} disabled={busy !== null}
            onChange={(on) => void change("switch", { on })} />
          <span className="rp-hint">{status.on
            ? "It drafts words and prepares changes for you to check. Nothing changes or is sent until you say yes, and it never charges, refunds or deletes."
            : "While it's off, nothing is sent to an AI and nothing is billed."}</span>
        </div>}
        {status.on && (
          <>
            {waiting && <p role="status" className="rp-rc-note" data-tone="warn">{waiting}</p>}
            <div className="rp-rc-alert" data-tone={full ? "warn" : undefined}>
              <div className="rp-rc-watch">
                <span><strong>{money(status.usedCents)}</strong> of {money(allowed)} used this month</span>
                <span className="rp-rc-meter" aria-hidden="true"><span style={{ width: `${Math.round(share * 100)}%` }} /></span>
                <span className="rp-rc-watch-words" role="status">
                  {full ? (status.trial ? "Your trial's share is used up. It starts again next month." : "This month's limit is used up. Raise it, or wait until next month.")
                    : status.trial ? `Free during your trial, up to ${money(status.trialLimitCents ?? 100)} a month.`
                    : "Added to your next bill. We email you at 80%."}
                </span>
              </div>
              <form className="rp-rc-alert-field" onSubmit={(e) => { e.preventDefault(); if (cents !== null && cents !== status.limitCents) void change("limit", { limitCents: cents }); }}>
                <TextField label="Most it may cost in a month" inputMode="decimal" value={typed} style={{ maxWidth: 140 }}
                  onChange={(e) => { setTyped(e.target.value); setSaved(false); }}
                  error={cents === null ? "Type an amount from 1 to 100." : undefined}
                  hint={saved ? "Saved." : undefined} />
                {cents !== null && cents !== status.limitCents
                  ? <PrimaryButton size="sm" type="submit" busy={busy === "limit"}>Save</PrimaryButton>
                  : <SecondaryButton size="sm" disabled>Save</SecondaryButton>}
              </form>
            </div>
          </>
        )}
        {!!status.history?.length && (
          <div className="rp-rc-earlier">
            <strong>Earlier months</strong>
            <ul>
              {status.history.map((h) => (
                <li key={h.month}><span>{monthName(h.month)}</span><span>{money(h.billedCents)}{h.freeCents > 0 ? ` + ${money(h.freeCents)} free in your trial` : ""}</span></li>
              ))}
            </ul>
          </div>
        )}
        {error && <p role="alert" className="rp-rc-note" data-tone="warn">{error}</p>}
      </div>
    </SectionCard>
  );
}
