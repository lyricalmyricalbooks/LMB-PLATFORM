// Marketing › Newsletter: what is waiting to go, what has gone and what it sold, and one issue's results. The server does
// the sending (functions/newsletterSend.js) and the counting (functions/newsletterResults.js).
import { useCallback, useEffect, useRef, useState } from "react";
import { useHandOver } from "./helper/handOver";
import { ChevronRight } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "./api";
import { MONEY_SIGN } from "./moneySign";
import { inHundred, isActiveIssue, NEWSLETTER_STATUS, peopleText, reachedText, type NewsletterIssue } from "./newsletterIssues";
import { longDay, whenWords } from "./newsletterTimes";
import { NewsletterCovers, NewsletterWrite } from "./NewsletterWrite";
import { postPhotos } from "./socialChannels";
import { EmptyState, GhostButton, LoadingState, PageActions, PageHead, PrimaryButton, SecondaryButton, StatusBadge, useConfirm } from "./riso/components";
import "./newsletterAiDraft.css";
import "./newsletter.css";

const money = (n: number) => `${MONEY_SIGN}${n.toLocaleString("en-CA", Number.isInteger(n) ? undefined : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dateOf = (i: NewsletterIssue) => i.startedAt || i.finishedAt || i.createdAt || "";
const gone = (i: NewsletterIssue) => i.status === "sent" || (i.status === "cancelled" && !!i.sent);

type View = { at: "list" } | { at: "write"; issue?: NewsletterIssue; start?: "words" | "when"; followUp?: Partial<Pick<NewsletterIssue, "items" | "to" | "subject" | "body">>; productIds?: string[]; opened?: number } | { at: "issue"; id: string };

export function Newsletter({ shopName }: { shopName: string }) {
  const [ask, confirmNode] = useConfirm();
  const [issues, setIssues] = useState<NewsletterIssue[] | null>(null);
  const [audience, setAudience] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<View>({ at: "list" });
  // Written in the helper's chat, to check and send here.
  useHandOver<{ subject: string; body: string; productIds: string[] }>("newsletter", ({ productIds, ...words }) => setView({ at: "write", followUp: words, productIds, opened: Date.now() }));

  const load = useCallback(() => adminApi.listNewsletterIssues().then((rows) => { setIssues(rows || []); setFailed(false); }).catch(() => setFailed(true)), []);
  useEffect(() => {
    void load();
    adminApi.newsletterAdmin("audience").then((r) => setAudience(r.audience ?? 0)).catch(() => { /* the line stays out */ });
    // The newest few are brought up to date when the page opens; the server keeps them for ten minutes.
    adminApi.newsletterAdmin("results").then((r) => {
      if (r.results) setIssues((rows) => rows && rows.map((i) => (r.results![i.id] ? { ...i, results: r.results![i.id] } : i)));
    }).catch(() => { /* the last figures stay */ });
  }, [load]);
  const sending = (issues || []).some(isActiveIssue);
  useEffect(() => {
    if (!sending) return;
    const timer = window.setInterval(() => void load(), 30_000);
    return () => window.clearInterval(timer);
  }, [sending, load]);

  const change = async (issue: NewsletterIssue, op: "cancel" | "resume") => {
    const waiting = issue.status === "scheduled";
    if (op === "cancel" && !(await ask({
      title: waiting ? "Stop it from going?" : "Stop sending this newsletter?",
      message: waiting ? "Nobody will get it." : "People who already got it keep it. Nobody else will get it.", confirmLabel: waiting ? "Stop it" : "Stop sending",
    }))) return;
    try {
      await adminApi.newsletterAdmin(op, { id: issue.id });
      toast.success(op === "resume" ? "Sending picks up where it stopped." : waiting ? "Stopped. Nobody will get it." : "Stopped. Nobody else will get it.");
      void load();
    } catch (e: any) { toast.error(e?.message || "That didn't work. Try again."); }
  };

  // A long list or form leaves the page scrolled down; the next screen starts at its top.
  const screen = view.at === "issue" ? view.id : view.at;
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } document.querySelector(".rp-page-header")?.scrollIntoView({ block: "end" }); }, [screen]);

  const back = () => setView({ at: "list" });
  if (view.at === "write") return <NewsletterWrite key={view.opened} productIds={view.productIds} issue={view.issue} start={view.start} followUp={view.followUp} shopName={shopName} onClose={back} onDone={() => { back(); void load(); }} />;
  const open = view.at === "issue" ? issues?.find((i) => i.id === view.id) : undefined;
  if (open) return <IssueResults issue={open} others={(issues || []).filter((i) => gone(i) && i.id !== open.id).slice(0, 3)} onBack={back} onOpen={(id) => setView({ at: "issue", id })} onFollowUp={() => setView({ at: "write", followUp: { items: open.items || [], to: open.to || "list" } })} />;

  const list = issues || [];
  const upNext = list.filter((i) => i.status === "scheduled").sort((a, b) => String(a.sendAt).localeCompare(String(b.sendAt)));
  const running = list.filter((i) => isActiveIssue(i) || i.status === "paused");
  const sent = list.filter(gone);
  return (
    <>
      <PageActions><PrimaryButton onClick={() => setView({ at: "write" })}>Write a new one</PrimaryButton></PageActions>
      {failed && !issues ? <div className="nl-card"><EmptyState title="Your newsletters couldn't be loaded" action={<SecondaryButton onClick={() => void load()}>Try again</SecondaryButton>} /></div>
        : !issues ? <LoadingState label="Loading your newsletters…" /> : (
          <div className="nl-page">
            {upNext.map((i) => (
              <section key={i.id} className="nl-next" aria-label={i.subject} data-plain={i.items?.some((x) => x.photo) ? undefined : ""}>
                {i.items?.some((x) => x.photo) && <div className="nl-next-art"><NewsletterCovers items={i.items} /></div>}
                <div className="nl-next-text">
                  <h2>Goes {whenWords(i.sendAt || "")}</h2>
                  <p>{i.subject}, to {peopleText(i.audience || 0)}</p>
                  <div className="nl-next-buttons">
                    <PrimaryButton onClick={() => setView({ at: "write", issue: i, start: "when" })}>Change the time</PrimaryButton>
                    <SecondaryButton onClick={() => setView({ at: "write", issue: i })}>Edit</SecondaryButton>
                    <button type="button" className="nl-stop" onClick={() => void change(i, "cancel")}>Stop it from going</button>
                  </div>
                </div>
              </section>
            ))}
            {running.map((i) => (
              <section key={i.id} className="nl-card nl-run" aria-label={i.subject}>
                <div className="nl-run-head">
                  <div><h2>{i.subject}</h2><p>{reachedText(i)} so far</p></div>
                  <StatusBadge tone={NEWSLETTER_STATUS[i.status].tone}>{NEWSLETTER_STATUS[i.status].label}</StatusBadge>
                </div>
                <div className="nl-track" aria-hidden><span style={{ width: `${Math.min(100, ((i.sent || 0) / Math.max(1, i.audience || 1)) * 100)}%` }} /></div>
                {i.lastError && <p className="rp-hint" role="status">{i.lastError}</p>}
                <div className="nl-next-buttons">
                  {i.status === "paused" && <PrimaryButton onClick={() => void change(i, "resume")}>Resume</PrimaryButton>}
                  <GhostButton onClick={() => void change(i, "cancel")}>Stop</GhostButton>
                </div>
              </section>
            ))}
            {sent.length > 0 ? (
              <section className="nl-card" aria-labelledby="nl-sent">
                <div className="nl-run-head"><h2 id="nl-sent">Already sent</h2>{audience !== null && <span>{peopleText(audience)} on your list</span>}</div>
                <ul className="nl-sent">
                  {sent.map((i) => (
                    <li key={i.id}>
                      <button type="button" onClick={() => setView({ at: "issue", id: i.id })}>
                        <span className="nl-sent-name"><strong>{i.subject}</strong><em>{longDay(dateOf(i))}, to {peopleText(i.sent || 0)}</em></span>
                        {i.results && <><span className="nl-sent-rate">{inHundred(i.results.opened, i.sent || 0)} opened</span><span className="nl-sent-rate">{inHundred(i.results.clicked, i.sent || 0)} clicked</span></>}
                        <span className="nl-sent-sold">{i.results ? `${money(i.results.sold)} sold` : i.tracked ? "" : "Not counted"}</span>
                        <ChevronRight size={18} aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : !upNext.length && !running.length && (
              <div className="nl-card"><EmptyState sketch="cards" title="Write your first newsletter"
                description={audience ? `${peopleText(audience)} asked for your news. Tell them what's new, now or at a time you pick.` : "People join your list from the sign-up box on your website. Write to them here, now or at a time you pick."}
                action={<PrimaryButton onClick={() => setView({ at: "write" })}>Write a newsletter</PrimaryButton>} /></div>
            )}
          </div>
        )}
      {confirmNode}
    </>
  );
}

function IssueResults({ issue, others, onBack, onOpen, onFollowUp }: { issue: NewsletterIssue; others: NewsletterIssue[]; onBack: () => void; onOpen: (id: string) => void; onFollowUp: () => void }) {
  const [fresh, setFresh] = useState(issue.results || null);
  const [state, setState] = useState<"loading" | "ready" | "failed">(issue.results ? "ready" : "loading");
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const load = useCallback(() => {
    if (!issue.tracked) return;
    adminApi.newsletterAdmin("results", { id: issue.id }).then((r) => { const mine = r.results?.[issue.id]; if (mine) setFresh(mine); setState("ready"); }).catch(() => setState((s) => (s === "ready" ? s : "failed")));
  }, [issue.id, issue.tracked]);
  useEffect(() => { setFresh(issue.results || null); load(); }, [issue.id, load]);
  useEffect(() => {
    let live = true;
    adminApi.getAllBooks({ includePrivate: false }).then((all: any[]) => { if (live) setPhotos(Object.fromEntries((all || []).map((b) => [b.id, postPhotos(b)[0] || b.photos?.[0]?.url || ""]))); }).catch(() => { /* names alone */ });
    return () => { live = false; };
  }, []);

  const sent = issue.sent || 0;
  const bars = fresh ? [
    { label: "Sent", n: sent, note: "" }, { label: "Opened", n: fresh.opened, note: inHundred(fresh.opened, sent) },
    { label: "Clicked", n: fresh.clicked, note: inHundred(fresh.clicked, sent) }, { label: "Bought", n: fresh.bought, note: inHundred(fresh.bought, sent) },
  ] : [];
  return (
    <>
      <PageHead title={issue.subject} back={{ label: "Newsletter", onClick: onBack }} />
      <PageActions><PrimaryButton onClick={onFollowUp}>Write a follow-up</PrimaryButton></PageActions>
      <div className="nl-page">
        {!issue.tracked ? (
          <div className="nl-card"><EmptyState title={`Sent to ${peopleText(sent)}`} description={`${longDay(dateOf(issue))}. This one went out before results were counted, so there is nothing more to show.`} /></div>
        ) : !fresh ? (
          <div className="nl-card">{state === "failed" ? <EmptyState title="The results couldn't be worked out" action={<SecondaryButton onClick={() => { setState("loading"); load(); }}>Try again</SecondaryButton>} /> : <LoadingState label="Counting what it sold…" />}</div>
        ) : (
          <div className="nl-results">
            <section className="nl-card nl-figures" aria-label="How it did">
              <div>
                <p className="nl-quiet">This issue sold</p>
                <p className="nl-big">{money(fresh.sold)}</p>
                <p className="nl-quiet">{fresh.bought ? `${peopleText(fresh.bought)} bought within 7 days of clicking.` : "Nobody has bought within 7 days of clicking yet."} Sent {longDay(dateOf(issue))}.</p>
              </div>
              <dl className="nl-bars">
                {bars.map((b) => (
                  <div key={b.label} data-bar={b.label}>
                    <dt>{b.label}</dt>{b.note && <dd className="nl-bar-note">{b.note}</dd>}
                    <dd className="nl-bar" aria-hidden><span style={{ width: `${sent ? Math.min(100, (b.n / sent) * 100) : 0}%` }} /></dd>
                    <dd className="nl-bar-n">{b.n.toLocaleString("en-CA")}</dd>
                  </div>
                ))}
              </dl>
              <p className="rp-hint">Some email apps hide who opened, so read that line as a guide.</p>
            </section>
            <div className="nl-side">
              <section className="nl-card" aria-labelledby="nl-what">
                <h2 id="nl-what">What it sold</h2>
                {fresh.items.length ? (
                  <ul className="nl-lines" data-photos="">
                    {fresh.items.map((i) => (
                      <li key={i.id || i.title}>
                        {photos[i.id] ? <img src={photos[i.id]} alt="" /> : <span className="nl-noimg" aria-hidden />}
                        <span><strong>{i.title}</strong><em>{i.quantity} sold</em></span><b>{money(i.amount)}</b>
                      </li>
                    ))}
                  </ul>
                ) : <p className="nl-quiet">Orders show here when someone clicks and then buys.</p>}
              </section>
              <section className="nl-card" data-mint="" aria-labelledby="nl-clicked">
                <h2 id="nl-clicked">What people clicked</h2>
                {fresh.links.length ? <ul className="nl-lines">{fresh.links.map((l) => <li key={l.label}><span>{l.label}</span><b>{l.count}</b></li>)}</ul>
                  : <p>{issue.buttonUrl || issue.items?.length ? "No clicks yet." : "This issue had no products or button to click."}</p>}
              </section>
            </div>
          </div>
        )}
        {others.length > 0 && (
          <section className="nl-card" aria-labelledby="nl-others">
            <h2 id="nl-others">Your other issues</h2>
            <ul className="nl-sent">
              {others.map((i) => (
                <li key={i.id}><button type="button" onClick={() => onOpen(i.id)}>
                  <span className="nl-sent-name"><strong>{i.subject}</strong></span>
                  {i.results && <><span className="nl-sent-rate">{inHundred(i.results.opened, i.sent || 0)} opened</span><span className="nl-sent-rate">{inHundred(i.results.clicked, i.sent || 0)} clicked</span></>}
                  <span className="nl-sent-sold">{i.results ? money(i.results.sold) : i.tracked ? "" : "Not counted"}</span><ChevronRight size={18} aria-hidden />
                </button></li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
