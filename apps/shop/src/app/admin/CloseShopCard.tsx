import { useEffect, useRef, useState, type ReactNode } from "react";
import { TileArt } from "./riso/tileArt";
import { DestructiveButton, Dialog, PrimaryButton, SecondaryButton, SelectField, StatusBadge, TextArea } from "./riso/components";
import { DownloadShopButton } from "./DownloadShopCard";
import { Problem, useBillingStatus, useChange } from "./BillingHub";
import { billingCall, LEAVING_CHOICES, type BillingStatus } from "./platformBilling";
import { hubReady, planDate, storesPage, type PlatformPlan } from "./platformPlan";
import { closeShopStage, closesOn, deletedOn, type CloseStage } from "./closeShop";
import "./closeShop.css";

// Close your shop (Julian, 18 November 2026: "where do i even close the shop? … make it easy with a button"). Its own
// page, Settings › Close shop (#settings/close; the older #settings/plan/close opens it too), and the same panel on the
// locked desk of a paused or closed shop. Two tiles: take everything with you, and close (one button, a plain yes or no).
// Then the dates of what happens next. Closing, keeping and opening again are the platform's `close`, `keep` and
// `reopen` calls; the rules for the words are in closeShop.ts.

type HubPlan = PlatformPlan & { hub: string; shopId: string };
type Stop = { when: string; what: string; detail?: string; tone?: "now" | "end" };

/** What happens next, with real dates where we know them. */
function stopsFor(closes: string | null, deletes: string | null, closed: boolean, now = "Today"): Stop[] {
  return [
    { when: closed ? (closes ? `Closed ${planDate(closes)}` : "Closed") : closes ? planDate(closes) : now, what: "Closed to shoppers", detail: "You can still sign in, download everything or open it again.", tone: "now" },
    { when: "30 and 7 days before", what: "A reminder email", detail: "So the end never comes as a surprise." },
    { when: deletes ? planDate(deletes) : "After 90 days", what: "Deleted for good", detail: "Your shop and everything in it.", tone: "end" },
  ];
}

function Timeline({ stops }: { stops: Stop[] }) {
  return (
    <section className="rp-cs-tile rp-cs-next" aria-labelledby="cs-next-title">
      <h3 id="cs-next-title" className="rp-cs-title">What happens next</h3>
      <ol className="rp-cs-line">
        {stops.map((stop) => (
          <li key={stop.what} data-tone={stop.tone}>
            <span className="rp-cs-dot" aria-hidden="true" />
            <span className="rp-cs-when">{stop.when}</span>
            <strong>{stop.what}</strong>
            {stop.detail && <span className="rp-cs-detail">{stop.detail}</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** What we say back to each reason for leaving (services/billing retention.js has the same offers). */
const REPLIES: Record<string, string> = {
  price: "A pause costs much less than the full plan, and keeps everything where it is.",
  "missing-feature": "Tell us what you needed below, and we'll let you know when it lands.",
  "closed-press": "Take a full copy of your shop first: it's the download beside this.",
  moving: "Your download has your products, customers, orders and pages, ready to take with you.",
  other: "If something broke or slowed you down, tell us below. We read every one.",
};

/** Before closing: a season's break to take instead, and a plain answer to whatever is making them think of leaving. */
function BeforeYouGo({ billing, plan, change, reason, setReason, words, setWords, onPause }: {
  billing: BillingStatus; plan: HubPlan; change: ReturnType<typeof useChange>; reason: string; setReason: (v: string) => void; words: string; setWords: (v: string) => void; onPause: (months: number) => void;
}) {
  const [months, setMonths] = useState("1");
  if (billing.seasonPause) {
    return (
      <section className="rp-cs-tile rp-cs-pause" aria-label="Your break">
        <div className="rp-cs-head"><h3 className="rp-cs-title">On a break until {planDate(billing.seasonPause.resumeAt)}</h3><StatusBadge tone="warning">Paused</StatusBadge></div>
        <p className="rp-cs-line-text">You pay {billing.seasonPause.price} a month, plus your running cost. It opens again by itself.</p>
        <div className="rp-cs-actions"><PrimaryButton busy={change.busy === "resume"} onClick={() => void change.run("resume", () => billingCall(plan, "resume"))}>Open my shop now</PrimaryButton></div>
      </section>
    );
  }
  return (
    <section className="rp-cs-tile rp-cs-pause rp-cs-before" aria-label="Before you go">
      {billing.pauseOffer && (
        <div>
          <h3 className="rp-cs-title">Just a quiet season?</h3>
          <p className="rp-cs-line-text">Pause instead of closing: {billing.pauseOffer.price} a month plus your running cost. Shoppers see a short-break page, and your address and listings stay.</p>
          <div className="rp-cs-actions rp-cs-pick">
            <SelectField label="For how long" value={months} onChange={(e) => setMonths(e.target.value)}>
              {billing.pauseOffer.months.map((m) => <option key={m} value={String(m)}>{m === 1 ? "1 month" : `${m} months`}</option>)}
            </SelectField>
            <SecondaryButton onClick={() => onPause(Number(months))}>Pause my shop</SecondaryButton>
          </div>
        </div>
      )}
      <div>
        <h3 className="rp-cs-title">Thinking of leaving?</h3>
        <SelectField label="What's behind it? (optional)" value={reason} onChange={(e) => setReason(e.target.value)}>
          {LEAVING_CHOICES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </SelectField>
        {reason && <p className="rp-cs-line-text" role="status">{REPLIES[reason]}</p>}
        {reason && <TextArea label="Anything you'd like to tell us? It goes with your answer if you close." rows={2} maxLength={500} value={words} onChange={(e) => setWords(e.target.value)} />}
      </div>
    </section>
  );
}

/** The closing tile and the timeline, for a shop whose plan the admin manages. */
function ManagedClose({ plan, onStage }: { plan: HubPlan; onStage: (stage: CloseStage) => void }) {
  const { answer, error, load } = useBillingStatus(plan);
  const change = useChange(load);
  const [asking, setAsking] = useState(false);
  const [pausing, setPausing] = useState(0);
  const [reason, setReason] = useState("");
  const [words, setWords] = useState("");
  const billing: BillingStatus | null = answer?.billing ?? null;
  const stage = closeShopStage(billing, { loaded: !!answer, failed: !answer && !!error });
  useEffect(() => { onStage(stage); }, [stage]);
  const account = storesPage(plan);

  const closes = billing && stage === "open" ? closesOn(billing) : billing?.cancelEndsAt ?? billing?.currentPeriodEnd ?? null;
  const closedAt = plan.closing?.closedAt ?? null;
  const deletes = stage === "closed" ? plan.closing?.deleteAfter ?? plan.closing?.downloadUntil ?? null : deletedOn(closes);

  const close = async () => {
    const done = await change.run("close", () => billingCall(plan, "close", { ...(reason ? { reason } : {}), ...(words.trim() ? { words: words.trim() } : {}) }));
    if (done !== undefined) setAsking(false);
  };
  const pause = async () => {
    const done = await change.run("pause", () => billingCall(plan, "pause", { months: pausing }));
    if (done !== undefined) setPausing(0);
  };
  const reopen = () => change.run("reopen", async () => {
    const answer = await billingCall<{ url?: string; opened?: boolean }>(plan, "reopen");
    if (answer.url) window.location.assign(answer.url);
  });

  let tile: ReactNode;
  if (stage === "loading") {
    tile = <><h3 className="rp-cs-title">Close your shop</h3><p className="rp-cs-line-text">Reading your plan…</p></>;
  } else if (stage === "unknown") {
    tile = (
      <>
        <h3 className="rp-cs-title">Close your shop</h3>
        <p className="rp-cs-line-text">Your plan couldn't be read just now.</p>
        <div className="rp-cs-actions"><SecondaryButton onClick={() => void load()}>Try again</SecondaryButton></div>
      </>
    );
  } else if (stage === "none") {
    tile = <NoPlan account={account} />;
  } else if (stage === "open") {
    tile = (
      <>
        <h3 className="rp-cs-title">Close your shop</h3>
        <p className="rp-cs-line-text">{closes ? `It stays open until ${planDate(closes)}, the end of the time you've paid for.` : "It closes to shoppers as soon as you say yes."}</p>
        <div className="rp-cs-actions"><DestructiveButton onClick={() => { change.clear(); setAsking(true); }}>Close shop</DestructiveButton></div>
      </>
    );
  } else if (stage === "cancelled") {
    tile = (
      <>
        <div className="rp-cs-head"><h3 className="rp-cs-title">{closes ? `Closes on ${planDate(closes)}` : "Closing soon"}</h3><StatusBadge tone="warning">Closing</StatusBadge></div>
        <p className="rp-cs-line-text">Shoppers can buy until then. Changed your mind?</p>
        <div className="rp-cs-actions"><PrimaryButton busy={change.busy === "keep"} onClick={() => void change.run("keep", () => billingCall(plan, "keep"))}>Keep my shop open</PrimaryButton></div>
      </>
    );
  } else {
    tile = (
      <>
        <div className="rp-cs-head"><h3 className="rp-cs-title">Your shop is closed</h3><StatusBadge tone="danger">Closed</StatusBadge></div>
        <p className="rp-cs-line-text">{deletes ? `Everything is kept until ${planDate(deletes)}. Open it again before then and it's just as you left it.` : "Open it again and it's just as you left it."}</p>
        <div className="rp-cs-actions"><PrimaryButton busy={change.busy === "reopen"} onClick={() => void reopen()}>Open my shop again</PrimaryButton></div>
      </>
    );
  }

  const deleteWords = planDate(deletedOn(closes));
  return (
    <>
      <div className="rp-cs-grid">
        <DownloadTile />
        <section className="rp-cs-tile rp-cs-close" data-stage={stage} aria-live="polite">
          <span className="rp-cs-step" aria-hidden="true">2</span>
          {tile}
          {!asking && !pausing && <Problem error={change.error} />}
          <TileArt name="store" corner />
        </section>
      </div>
      {billing && (stage === "open" || billing.seasonPause) && <BeforeYouGo billing={billing} plan={plan} change={change} reason={reason} setReason={setReason} words={words} setWords={setWords} onPause={(m) => { change.clear(); setPausing(m); }} />}
      <Timeline stops={stopsFor(stage === "closed" ? closedAt : closes, stage === "open" || stage === "cancelled" || stage === "closed" ? deletes : null, stage === "closed", stage === "open" ? "Today" : "When it closes")} />

      <Dialog open={asking} onClose={() => setAsking(false)} title="Close your shop?"
        description={closes
          ? `Shoppers can buy until ${planDate(closes)}. Then it closes, and everything is deleted on ${deleteWords} unless you open it again.`
          : `It closes to shoppers now. Everything is deleted on ${deleteWords} unless you open it again.`}
        footer={<>
          <SecondaryButton onClick={() => setAsking(false)}>No, keep it open</SecondaryButton>
          <DestructiveButton busy={change.busy === "close"} onClick={() => void close()}>Yes, close my shop</DestructiveButton>
        </>}>
        <Problem error={change.error} />
      </Dialog>

      <Dialog open={pausing > 0} onClose={() => setPausing(0)} title={`Pause your shop for ${pausing === 1 ? "1 month" : `${pausing} months`}?`}
        description={`Shoppers see a short-break page and can't order. You pay ${billing?.pauseOffer?.price ?? billing?.seasonPause?.price ?? ""} a month plus your running cost, and you can open it again any day.`}
        footer={<>
          <SecondaryButton onClick={() => setPausing(0)}>No, keep it open</SecondaryButton>
          <PrimaryButton busy={change.busy === "pause"} onClick={() => void pause()}>Yes, pause my shop</PrimaryButton>
        </>}>
        <Problem error={change.error} />
      </Dialog>
    </>
  );
}

function NoPlan({ account, link }: { account: string | null; link?: string | null }) {
  return (
    <>
      <h3 className="rp-cs-title">Close your shop</h3>
      {link
        ? <p className="rp-cs-line-text">Your plan is on your account page, so close it there.</p>
        : <p className="rp-cs-line-text">Your shop has no plan yet, so we close it for you.</p>}
      <div className="rp-cs-actions">
        {link
          ? <a className="rp-btn rp-btn-danger" href={link}>Close on your account page</a>
          : account ? <a className="rp-btn rp-btn-secondary" href={`${account}#get-help`}>Ask us to close it</a> : null}
      </div>
    </>
  );
}

function DownloadTile() {
  return (
    <section className="rp-cs-tile rp-cs-take" data-tone="mint">
      <span className="rp-cs-step" aria-hidden="true">1</span>
      <h3 className="rp-cs-title">Take everything with you</h3>
      <p className="rp-cs-line-text">Products, customers, orders, pages and photos, in one zip.</p>
      <DownloadShopButton />
      <TileArt name="parcel" corner />
    </section>
  );
}

/** The whole way out. `plan` is null on a shop with no plan document. */
export function CloseShopCard({ plan, focus }: { plan: PlatformPlan | null; focus?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<CloseStage>(hubReady(plan) ? "loading" : plan?.state === "closed" ? "closed" : "none");
  useEffect(() => {
    if (focus) ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [focus]);

  return (
    <div ref={ref} id="close-shop" className="rp-cs" data-close-shop={stage}>
      {hubReady(plan)
        ? <ManagedClose plan={plan} onStage={setStage} />
        : (
          <>
            <div className="rp-cs-grid">
              <DownloadTile />
              <section className="rp-cs-tile rp-cs-close" data-stage={stage}>
                <span className="rp-cs-step" aria-hidden="true">2</span>
                <NoPlan account={storesPage(plan)} link={plan?.link} />
                <TileArt name="store" corner />
              </section>
            </div>
            <Timeline stops={stopsFor(null, null, false, "When it closes")} />
          </>
        )}
    </div>
  );
}
