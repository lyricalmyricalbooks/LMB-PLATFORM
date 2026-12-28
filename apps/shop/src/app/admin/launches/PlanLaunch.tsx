// "Plan a launch" and "Change the date": which product, and when it goes on sale.
import { useEffect, useMemo, useState } from "react";
import { stillComingSoon } from "../../../shared/launchDay";
import { isoToTorontoLocal, timeZoneWords, torontoLocalToIso } from "../../features/site/shopTime";
import { adminApi } from "../api";
import { catalogPublishIssues } from "../catalogPublishReview";
import { isExampleProduct } from "../exampleProducts";
import { plainError } from "../plainError";
import { priceNote, ProductPicks } from "../ProductPicks";
import { productPhoto } from "../productPhoto";
import { Photo } from "../riso/board";
import { Dialog, GhostButton, PrimaryButton, SecondaryButton, TextField } from "../riso/components";
import { Chips, FootSum, Pan, TwoCols } from "../riso/popup";
import { useTypeApproval } from "../typeApprovalApi";
import { useShopWords } from "../shopWords";
import { launchesApi } from "./launchesApi";
import { clockWords, dateProblem, dayWords, suggestedLocal, untilWords } from "./launchDates";

/** The days shops launch on most, at the hour already picked. */
function quickDays(local: string): { value: string; label: string }[] {
  const time = /T(\d{2}:\d{2})/.exec(local)?.[1] || "10:00";
  const today = isoToTorontoLocal(new Date().toISOString()).slice(0, 10);
  const plus = (n: number) => { const d = new Date(`${today}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const friday = (5 - new Date(`${today}T12:00:00Z`).getUTCDay() + 7) % 7 || 7;
  return [["This Friday", friday], ["In two weeks", 14], ["In a month", 30]].map(([label, n]) => ({ value: `${plus(Number(n))}T${time}`, label: String(label) }));
}

/** A day and a time, or "I don't know yet". `value` is the shop's own clock ("2027-01-15T10:00"), "" for no date. */
function WhenFields({ value, onChange, noDate, problem }: { value: string; onChange: (value: string) => void; /** What happens without a date. */ noDate: string; problem: string }) {
  const [kept, setKept] = useState(value || suggestedLocal());
  const known = value !== "";
  const pick = (next: string) => { setKept(next); onChange(next || "?"); };
  const iso = known && !problem ? torontoLocalToIso(value) : null;
  return (
    <div className="lm-when" role="radiogroup" aria-labelledby="lm-when-title">
      <p id="lm-when-title">When does it go on sale?</p>
      <label data-on={known || undefined}><input type="radio" name="lm-when" checked={known} onChange={() => onChange(kept)} /><span><strong>I have a date</strong></span></label>
      {known && (
        <div className="lm-when-date">
          <Chips label="Quick days" hideLabel options={quickDays(value)} value={quickDays(value).some((d) => d.value === value) ? value : null} onChange={pick} />
          <TextField label="Day and time" type="datetime-local" value={value === "?" ? "" : value} onChange={(e) => pick(e.target.value)} error={problem || undefined}
            hint={iso ? `${dayWords(iso)} at ${clockWords(iso)}, ${untilWords(iso)}. ${timeZoneWords()}.` : undefined} />
        </div>
      )}
      <label data-on={!known || undefined}><input type="radio" name="lm-when" checked={!known} onChange={() => onChange("")} /><span><strong>I don't know yet</strong><em>{noDate}</em></span></label>
    </div>
  );
}

const problemOf = (when: string) => (when === "" ? "" : dateProblem(when === "?" ? "" : when));

export function PlanLaunch({ open, onClose, onPlanned }: { open: boolean; onClose: () => void; onPlanned: (id: string) => void }) {
  const w = useShopWords();
  const [books, setBooks] = useState<any[] | null>(null);
  const [id, setId] = useState("");
  const [when, setWhen] = useState(suggestedLocal);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    setId(""); setWhen(suggestedLocal()); setError(""); setBooks(null);
    adminApi.getAllBooks().then((all) => {
      if (alive) setBooks((all || []).filter((b: any) => b.status !== "archived" && b.productType !== "giftCard" && b.isTest !== true && !isExampleProduct(b) && !stillComingSoon(b))
        .sort((a: any, b: any) => String(a.title || "").localeCompare(String(b.title || ""))));
    }, (err) => { if (alive) { setBooks([]); setError(plainError(err, "Your products couldn't be loaded")); } });
    return () => { alive = false; };
  }, [open]);
  const book = useMemo(() => books?.find((b) => b.id === id) || null, [books, id]);
  const approval = useTypeApproval(book);
  // A product that couldn't be published can't be shown as Coming soon either.
  const missing = book ? [...catalogPublishIssues(book).filter((i) => i.blocking).map((i) => w(i.message)),
    ...(approval && approval.state !== "approved" ? ["This kind of product needs our check before it shows on your website. Ask for one on its page."] : [])] : [];
  const onSale = book?.status === "published";
  const problem = problemOf(when);
  const save = async () => {
    setSaving(true); setError("");
    try {
      await launchesApi.plan(book.id, book.title, when ? torontoLocalToIso(when) || "" : "");
      onPlanned(book.id);
    } catch (err) { setError(plainError(err, "That launch wasn't saved")); } finally { setSaving(false); }
  };
  return (
    <Dialog open={open} onClose={onClose} title="Plan a launch" size="wide" unsaved={!!book}
      footerStart={<FootSum title={book ? book.title || "No name yet" : w("Pick a book")}>{book && !problem ? (when ? `On sale ${dayWords(torontoLocalToIso(when) || "")}` : "Coming soon, no date yet") : undefined}</FootSum>}
      footer={<>
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton onClick={() => { void save(); }} disabled={!book || !!missing.length || !!problem || saving}>{saving ? "Saving…" : "Plan it"}</PrimaryButton>
      </>}>
      <TwoCols left={
        <Pan title="What are you launching?">
          {books ? <ProductPicks books={books} tick where="picked" inIt={(x) => (x === id ? 1 : 0)} onPick={(b) => setId(b.id === id ? "" : b.id)}
            note={(b) => <>{priceNote(b)}<em>{b.status === "published" ? "On sale now" : "Not on your website"}</em></>} /> : <p className="rp-hint">Loading…</p>}
          <GhostButton size="sm" className="rp-pop-more" onClick={() => { onClose(); window.location.hash = "catalog"; }}>Something else, not added yet</GhostButton>
        </Pan>
      } right={<>
        <Pan><WhenFields value={when} onChange={setWhen} problem={problem} noDate="People can join the list now. You add the date later." /></Pan>
        {missing.length > 0 && <p className="lm-missing" role="status">{missing.join(" ")} <a href={`#catalog/book/${encodeURIComponent(id)}`}>Open it</a></p>}
        {book && !missing.length && <Pan title="Until then, on your website">
          <div className="lm-seen"><Photo src={productPhoto(book)} name={String(book.title || "")} size={72} />
            <div><strong>{book.title}</strong><span>{when && !problem ? `Coming ${dayWords(torontoLocalToIso(when) || "")}` : "Coming soon"}</span><em>Tell me when it's out</em></div></div>
          <p className="rp-hint">{onSale ? "This is on sale now. It comes off sale until the launch. " : ""}People leave their email, and get one message the moment it goes on sale.</p>
        </Pan>}
        {error && <p className="lm-missing" role="alert">{error}</p>}
      </>} />
    </Dialog>
  );
}

export function ChangeDate({ launch, onClose, onChanged }: { launch: { id: string; title: string; launchAt: string; waiting: number } | null; onClose: () => void; onChanged: () => void }) {
  const [when, setWhen] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { setWhen(launch ? (launch.launchAt ? isoToTorontoLocal(launch.launchAt) : suggestedLocal()) : ""); setError(""); }, [launch]);
  if (!launch) return null;
  const problem = problemOf(when);
  const iso = when && !problem ? torontoLocalToIso(when) || "" : "";
  const save = async () => {
    setSaving(true); setError("");
    try { await launchesApi.setDate(launch.id, launch.title, iso); onChanged(); } catch (err) { setError(plainError(err, "The date wasn't changed")); } finally { setSaving(false); }
  };
  return (
    <Dialog open onClose={onClose} title="Change the date" size="sm" footer={<>
      <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
      <PrimaryButton onClick={() => { void save(); }} disabled={!!problem || saving || iso === launch.launchAt}>{saving ? "Saving…" : "Save the date"}</PrimaryButton>
    </>}>
      <div className="lm-form">
        <WhenFields key={launch.id} value={when} onChange={setWhen} problem={problem} noDate="Your website says Coming soon, with no date." />
        {launch.waiting > 0 && <p className="lm-small">Your website shows the new date straight away. The {launch.waiting === 1 ? "person" : `${launch.waiting} people`} waiting {launch.waiting === 1 ? "isn't" : "aren't"} written to until it's on sale.</p>}
        {error && <p className="lm-missing" role="alert">{error}</p>}
      </div>
    </Dialog>
  );
}
