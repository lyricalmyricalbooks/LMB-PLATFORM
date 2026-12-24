// "Plan a launch" and "Change the date": which product, and when it goes on sale.
import { useEffect, useMemo, useState } from "react";
import { stillComingSoon } from "../../../shared/launchDay";
import { isoToTorontoLocal, timeZoneWords, torontoLocalToIso } from "../../features/site/shopTime";
import { adminApi } from "../api";
import { catalogPublishIssues } from "../catalogPublishReview";
import { isExampleProduct } from "../exampleProducts";
import { plainError } from "../plainError";
import { Dialog, PrimaryButton, SecondaryButton, SelectField, TextField } from "../riso/components";
import { useTypeApproval } from "../typeApprovalApi";
import { useShopWords } from "../shopWords";
import { launchesApi } from "./launchesApi";
import { clockWords, dateProblem, dayWords, suggestedLocal, untilWords } from "./launchDates";

const NEW = "new";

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
  const missing = book ? [...catalogPublishIssues(book).filter((i) => i.blocking).map((i) => i.message),
    ...(approval && approval.state !== "approved" ? ["This kind of product needs our check before it shows on your website. Ask for one on its page."] : [])] : [];
  const onSale = book?.status === "published";
  const problem = problemOf(when);
  const drafts = (books || []).filter((b) => b.status !== "published"), live = (books || []).filter((b) => b.status === "published");
  const save = async () => {
    setSaving(true); setError("");
    try {
      await launchesApi.plan(book.id, book.title, when ? torontoLocalToIso(when) || "" : "");
      onPlanned(book.id);
    } catch (err) { setError(plainError(err, "That launch wasn't saved")); } finally { setSaving(false); }
  };
  const option = (b: any) => <option key={b.id} value={b.id}>{b.title || "No name yet"}</option>;
  return (
    <Dialog open={open} onClose={onClose} title="Plan a launch" size="sm" footer={<>
      <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
      {id === NEW
        ? <PrimaryButton onClick={() => { onClose(); window.location.hash = "catalog"; }}>{w("Go to Books")}</PrimaryButton>
        : <PrimaryButton onClick={() => { void save(); }} disabled={!book || !!missing.length || !!problem || saving}>{saving ? "Saving…" : "Plan it"}</PrimaryButton>}
    </>}>
      <div className="lm-form">
        <SelectField label="What are you launching?" value={id} disabled={!books} onChange={(e) => setId(e.target.value)}
          hint={id === NEW ? w("Add the book first, with its photo and price. Then plan its launch here.") : onSale && !missing.length ? "This is on sale now. It comes off sale until the launch." : undefined}>
          <option value="">{books ? w("Pick a book") : "Loading…"}</option>
          {drafts.length > 0 && <optgroup label="Not on your website yet">{drafts.map(option)}</optgroup>}
          {live.length > 0 && <optgroup label="On sale now">{live.map(option)}</optgroup>}
          {books && <option value={NEW}>Something else, not added yet</option>}
        </SelectField>
        {missing.length > 0 && <p className="lm-missing" role="status">{missing.join(" ")} <a href={`#catalog/book/${encodeURIComponent(id)}`}>Open it</a></p>}
        {id !== NEW && <WhenFields value={when} onChange={setWhen} problem={problem} noDate="People can join the list now. You add the date later." />}
        {error && <p className="lm-missing" role="alert">{error}</p>}
      </div>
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
