// Marketing › Newsletter › write one: the words and products on the left with the email beside them, then when it should go.
import { priceNote, ProductPicks } from "./ProductPicks";
import { Pan } from "./riso/popup";
import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { X } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "./api";
import { NewsletterAiDraft } from "./NewsletterAiDraft";
import { draftProblem, peopleText, readersText, type NewsletterGroup, type NewsletterIssue, type NewsletterItem, type NewsletterTo } from "./newsletterIssues";
import { clock, dayOf, fromLocal, longDay, onDay, shortWhen, toLocal, weekDays, whenChoices, whenWords, zoneName, type WhenId } from "./newsletterTimes";
import { NewsletterAudience, type Reach } from "./NewsletterAudience";
import { postPhotos } from "./socialChannels";
import { PageActions, PageHead, PrimaryButton, SecondaryButton, TextArea, TextField, useConfirm } from "./riso/components";

type Draft = { subject: string; body: string; buttonText: string; buttonUrl: string; items: NewsletterItem[]; to: NewsletterTo; group?: NewsletterGroup | null };
const EMPTY: Draft = { subject: "", body: "", buttonText: "", buttonUrl: "", items: [], to: "list" };
const KEPT = "lm:newsletter-draft";
const MAX_ITEMS = 3;

const keptDraft = (): Draft => { try { return { ...EMPTY, ...JSON.parse(sessionStorage.getItem(KEPT) || "{}") }; } catch { return EMPTY; } };
const keep = (draft: Draft | null) => { try { draft ? sessionStorage.setItem(KEPT, JSON.stringify(draft)) : sessionStorage.removeItem(KEPT); } catch { /* storage blocked */ } };
const draftOf = (i: NewsletterIssue): Draft => ({ subject: i.subject, body: i.body || "", buttonText: i.buttonText || "", buttonUrl: i.buttonUrl || "", items: i.items || [], to: i.to || "list", group: i.group || null });

/** The email as it will look, in the shop's own name. */
export function NewsletterPreview({ draft, shopName }: { draft: Pick<Draft, "subject" | "body" | "buttonText" | "buttonUrl" | "items">; shopName: string }) {
  const body = draft.body.replace(/\{\{\s*shop_name\s*\}\}/g, shopName);
  return (
    <figure className="nl-mail" aria-label="How the email will look">
      <p className="nl-mail-shop">{shopName}</p>
      <p className="nl-mail-title" data-empty={draft.subject.trim() ? undefined : ""}>{draft.subject.trim() || "Your subject line"}</p>
      <NewsletterCovers items={draft.items} />
      <p className="nl-mail-body" data-empty={body.trim() ? undefined : ""}>{body.trim() || "Your message shows here as you write it."}</p>
      {draft.buttonUrl.trim() && <span className="nl-mail-button">{draft.buttonText.trim() || "Read more"}</span>}
    </figure>
  );
}

export function NewsletterCovers({ items = [] }: { items?: NewsletterItem[] }) {
  const shown = items.filter((i) => i.photo);
  if (!shown.length) return null;
  return <div className="nl-covers">{shown.map((i) => <img key={i.id} src={i.photo} alt={i.title} />)}</div>;
}

export function NewsletterWrite({ issue, start = "words", followUp, productIds, shopName, onClose, onDone }: {
  /** One that is still waiting to go, to change; nothing for a new one. */
  issue?: NewsletterIssue; start?: "words" | "when"; followUp?: Partial<Draft>; /** Products to show, by id: put in once they are read. */ productIds?: string[]; shopName: string; onClose: () => void; onDone: () => void;
}) {
  const [ask, confirmNode] = useConfirm();
  const [draft, setDraft] = useState<Draft>(() => (issue ? draftOf(issue) : followUp ? { ...EMPTY, ...followUp } : keptDraft()));
  const [step, setStep] = useState(start);
  const [counted, setCounted] = useState<Reach | null>(null);
  const reach = counted?.audience ?? null;
  const groupId = draft.to !== "list" && draft.to !== "buyers" && draft.to !== "everyone" ? draft.group?.id || "" : "";
  const [books, setBooks] = useState<any[]>([]);
  const [busy, setBusy] = useState<"" | "test" | "send">("");
  const [pick, setPick] = useState<WhenId>(issue?.sendAt ? "other" : "tomorrow");
  const [local, setLocal] = useState(issue?.sendAt ? toLocal(issue.sendAt) : "");
  const [now, setNow] = useState(Date.now());

  useEffect(() => { if (!issue) keep(draft); }, [draft, issue]);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(timer); }, []);
  useEffect(() => {
    let live = true;
    adminApi.getAllBooks({ includePrivate: false }).then((all: any[]) => {
      if (!live) return;
      const shown = (all || []).filter((b) => (b.status || "published") === "published" && !b.isTest && postPhotos(b).length).sort((a, b) => String(a.title).localeCompare(String(b.title)));
      setBooks(shown);
      const picked = shown.filter((b) => productIds?.includes(b.id)).slice(0, MAX_ITEMS).map((b) => ({ id: b.id, title: b.title, photo: postPhotos(b)[0] }));
      if (picked.length) setDraft((d) => (d.items.length ? d : { ...d, items: picked }));
    }).catch(() => { /* the newsletter goes without products */ });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- the products picked for it are put in once
  useEffect(() => {
    let live = true;
    setCounted(null);
    adminApi.newsletterAdmin("audience", { to: draft.to, ...(groupId ? { group: groupId } : {}), ...(issue ? { id: issue.id } : {}) })
      .then((r) => { if (live) setCounted({ audience: r.audience ?? 0, leftOut: r.leftOut || 0, names: r.names || [] }); })
      .catch((e: any) => { if (live) setCounted({ audience: 0, leftOut: 0, names: [], problem: e?.message || "The people couldn't be counted. Try again in a moment." }); });
    return () => { live = false; };
  }, [draft.to, groupId, issue]);

  const set = (key: "subject" | "body" | "buttonText" | "buttonUrl") => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft((d) => ({ ...d, [key]: e.target.value }));
  const problem = draftProblem(draft);
  const touched = !!(draft.subject || draft.body || draft.buttonText || draft.buttonUrl);
  const payload = () => {
    const { items, group: _group, ...words } = draft;
    return { ...words, ...(groupId ? { group: groupId } : {}), itemIds: items.map((i) => i.id) };
  };

  const choices = useMemo(() => whenChoices(now), [now]);
  const chosen = pick === "other" ? fromLocal(local) || "" : choices.find((c) => c.id === pick)?.at || "";
  const past = pick === "other" && !!chosen && Date.parse(chosen) <= now;
  const day = chosen ? dayOf(chosen) : "";
  const days = useMemo(() => weekDays(now), [now]);
  const ready = pick === "now" || (!!chosen && !past);

  const sendTest = async () => {
    setBusy("test");
    try {
      const r = await adminApi.newsletterAdmin("test", payload());
      toast.success(`Test sent to ${r.to}. Check your inbox.`);
    } catch (e: any) { toast.error(e?.message || "The test couldn't be sent."); } finally { setBusy(""); }
  };

  const send = async () => {
    if (pick === "now" && !(await ask({
      title: `Send to ${readersText(draft, reach ?? 0)} now?`,
      message: "Once it starts, it can't be taken back from inboxes it has reached. You can stop the rest while it's sending.",
      confirmLabel: "Send newsletter",
    }))) return;
    setBusy("send");
    try {
      const r = await adminApi.newsletterAdmin("send", { ...payload(), ...(issue ? { id: issue.id } : {}), ...(pick === "now" ? {} : { sendAt: chosen }) });
      await adminApi.recordAuditLog("customers", `${pick === "now" ? "Sent" : "Scheduled"} newsletter: ${draft.subject}`).catch(() => {});
      toast.success(pick === "now" ? `Sending to ${peopleText(r.audience ?? 0)}. It starts within 15 minutes.` : `Set. It goes ${whenWords(chosen)}.`);
      if (!issue) keep(null);
      onDone();
    } catch (e: any) { toast.error(e?.message || "The newsletter couldn't be sent."); } finally { setBusy(""); }
  };

  const left = books.filter((b) => !draft.items.some((i) => i.id === b.id));
  const title = draft.subject.trim() || "New newsletter";
  const test = <SecondaryButton onClick={sendTest} busy={busy === "test"} disabled={!!problem || !!busy}>Send me a test</SecondaryButton>;

  if (step === "when") {
    return (
      <>
        <PageHead title={title} back={{ label: "The words", onClick: () => setStep("words") }} />
        <PageActions>{test}</PageActions>
        <div className="nl-two">
          <div className="nl-stage"><NewsletterPreview draft={draft} shopName={shopName} /></div>
          <section className="nl-card nl-when" aria-labelledby="nl-when">
            <h2 id="nl-when">When should it go?</h2>
            <div className="nl-week" role="group" aria-label="The next seven days">
              {days.map((d, i) => (
                <button key={d.key} type="button" aria-pressed={d.key === day} onClick={() => { if (i === 0) { setPick("now"); return; } setPick("other"); setLocal(onDay(d.key, local)); }}>
                  <span>{d.name}</span><strong>{d.number}</strong>
                </button>
              ))}
            </div>
            <div className="nl-choices" role="radiogroup" aria-labelledby="nl-when">
              {choices.map((c) => (
                <label key={c.id}><input type="radio" name="nl-when" checked={pick === c.id} onChange={() => setPick(c.id)} /><span>{c.label}</span><em>{shortWhen(c.at, c.id !== "now")}</em></label>
              ))}
              <label><input type="radio" name="nl-when" checked={pick === "other"} onChange={() => { setPick("other"); if (!local) setLocal(toLocal(choices[1].at)); }} /><span>Another day and time</span><em>{pick === "other" && chosen ? shortWhen(chosen) : "Choose"}</em></label>
              {pick === "other" && (
                <TextField label="Day and time" type="datetime-local" value={local} min={toLocal(new Date(now).toISOString())} onChange={(e) => setLocal(e.target.value)}
                  error={past ? "That time has passed. Choose one still ahead." : undefined} />
              )}
            </div>
            <div className="nl-sum" role="status">
              <strong>{pick === "now" ? "As soon as you send it" : chosen && !past ? `${longDay(chosen)} at ${clock(chosen)}` : "Choose a day and time"}</strong>
              <span>{pick === "now" ? `To ${readersText(draft, reach ?? 0)}. It starts within 15 minutes.` : `${zoneName()}, to ${readersText(draft, reach ?? 0)}. You can change it or stop it until then.`}</span>
            </div>
            <PrimaryButton onClick={() => void send()} busy={busy === "send"} disabled={!!problem || !ready || !reach || !!busy}>
              {pick === "now" ? `Send it now to ${peopleText(reach ?? 0)}` : chosen && !past ? `Set it for ${whenWords(chosen, now).replace(/^on /, "").replace(" at ", ", ")}` : "Set the time"}
            </PrimaryButton>
            {reach === 0 && <p className="rp-hint">{counted?.problem ? counted.problem : draft.to === "group" ? "Nobody in this group is on your mailing list yet." : draft.to === "list" ? "Nobody has confirmed yet, so there is no one to send to. You can still send yourself a test." : "There is no one to send to yet."}</p>}
          </section>
        </div>
        {confirmNode}
      </>
    );
  }

  return (
    <>
      <PageHead title={issue ? title : "New newsletter"} back={{ label: "Newsletter", onClick: onClose }} />
      <PageActions>
        {test}
        <PrimaryButton onClick={() => setStep("when")} disabled={!!problem}>Choose when it goes</PrimaryButton>
      </PageActions>
      <div className="nl-two" data-write="">
        <section className="nl-card" aria-label="What it says">
          <NewsletterAiDraft words={draft} locked={!!busy} onWords={(words) => setDraft((d) => ({ ...d, ...words }))} />
          <TextField label="Subject" value={draft.subject} onChange={set("subject")} maxLength={150} placeholder="New this month, and where to find us" />
          <TextArea label="Message" value={draft.body} onChange={set("body")} rows={9} maxLength={20000} hint="Leave a blank line between paragraphs. Web addresses open when tapped." />
          <div className="nl-items">
            {draft.items.map((i) => (
              <div key={i.id} className="nl-item">
                {i.photo && <img src={i.photo} alt="" />}
                <span>{i.title}</span>
                <button type="button" aria-label={`Leave out ${i.title}`} onClick={() => setDraft((d) => ({ ...d, items: d.items.filter((x) => x.id !== i.id) }))}><X size={16} aria-hidden /></button>
              </div>
            ))}
            {draft.items.length < MAX_ITEMS && left.length > 0 && (
<div className="rp-pop"><Pan title={draft.items.length ? "Add another product" : "Show products (optional)"}>
                <ProductPicks books={left} tick where="in it" inIt={() => 0} note={priceNote} onPick={(b) => setDraft((d) => ({ ...d, items: [...d.items, { id: b.id, title: b.title, photo: postPhotos(b)[0] }] }))} />
                <p className="rp-hint">Up to three. Each photo opens its page.</p>
              </Pan></div>
            )}
          </div>
          <div className="nl-pair">
            <TextField label="Button words (optional)" value={draft.buttonText} onChange={set("buttonText")} maxLength={40} placeholder="See what's new" />
            <TextField label="Button opens" value={draft.buttonUrl} onChange={set("buttonUrl")} placeholder="https://" inputMode="url" />
          </div>
          <NewsletterAudience to={draft.to} group={draft.group} reach={counted} onPick={(to, group) => setDraft((d) => ({ ...d, to, group: group || null }))} />
          {problem && touched && <p className="rp-hint" role="status">{problem}</p>}
        </section>
        <div className="nl-stage"><NewsletterPreview draft={draft} shopName={shopName} /></div>
      </div>
    </>
  );
}
