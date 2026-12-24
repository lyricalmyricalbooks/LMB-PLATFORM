import type { ReactNode } from "react";
import { FileText, Globe, MessageCircle, Sunrise } from "lucide-react";
import { PrimaryButton, SecondaryButton } from "../riso/components";
import type { ShopHelperStatus } from "../shopHelper";
import { HelperLogo } from "./HelperLogo";

const RESTS = [
  { icon: MessageCircle, tone: "sky", title: "The chat", line: "No answers, and no writing buttons on your pages." },
  { icon: Globe, tone: "mint", title: "Changes to your website by chat", line: "Studio works as usual without it." },
  { icon: FileText, tone: "apricot", title: "Reading receipts", line: "Ones you email in wait for you to type them in." },
  { icon: Sunrise, tone: "lilac", title: "Work while you're away", line: "Morning notes and small jobs stop." },
];

/** The Helper tab while it is off: by the owner, or by Colophon for every shop at once. */
export function HelperOff({ status, busy, onTurnOn, onActivity, children }: { status: ShopHelperStatus; busy: boolean; onTurnOn: () => void; onActivity: () => void; children?: ReactNode }) {
  const everyone = !!status.offForAll;
  const used = new Intl.NumberFormat(undefined, { style: "currency", currency: status.currency }).format(status.usedCents / 100);
  return (
    <div className="hp-rest">
      <section className="hp-rest-lead">
        <HelperLogo size={92} mood="asleep" />
        <div>
          <h2>{everyone ? "The Helper is off for every shop" : "The Helper is off"}</h2>
          <p>{everyone
            ? "Colophon has switched it off for now. Nothing is sent to an AI and nothing is billed. It comes back without you doing anything."
            : "Nothing is sent to an AI and nothing is billed. Everything else in your shop works as usual."}</p>
          {children}
          <div className="hp-rest-acts">
            {!everyone && <PrimaryButton busy={busy} onClick={onTurnOn}>Turn it on</PrimaryButton>}
            <SecondaryButton onClick={onActivity}>See what it did</SecondaryButton>
          </div>
        </div>
      </section>
      <section className="hp-rest-what">
        <h3>What stops while it's off</h3>
        <ul>{RESTS.map((r) => <li key={r.title}><span data-tone={r.tone}><r.icon size={18} aria-hidden /></span><div><strong>{r.title}</strong><p>{r.line}</p></div></li>)}</ul>
        {!everyone && status.usedCents > 0 && <p className="hp-rest-used">{used} used this month.</p>}
      </section>
    </div>
  );
}
