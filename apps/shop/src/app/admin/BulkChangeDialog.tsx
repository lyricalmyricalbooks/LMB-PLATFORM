// More bulk actions (products round two, step 7): one preview dialog for the bulk bar's Publish, Set as draft,
// Archive, Change price, Shipping rate and (step 11) Add tag / Remove tag. It shows "N products will change" with each before → after, and what is
// left out and why, before anything is saved. Rules in bulkChanges.ts.
import { useEffect, useMemo, useState } from "react";
import { Checkbox, Dialog, PrimaryButton, SecondaryButton, SelectField, TextField } from "./riso/components";
import { adminApi } from "./api";
import { useTakenDown } from "./takenDownApi";
import { MONEY_SIGN } from "./moneySign";
import { shopTags } from "./productTags";
import { KIND_CHOICES, isProductKind } from "./bulkKind";
import { planKinds, planPrices, planShipping, planStatus, planTag, willChange, type BulkChange, type BulkPlan } from "./bulkChanges";

export type BulkKind = "kind" | "publish" | "draft" | "archive" | "price" | "shipping" | "tagAdd" | "tagRemove";

const TITLES: Record<BulkKind, { title: string; description: string; button: string }> = {
  kind: { title: "Change kind", description: "Choose what these products are. Changing a book to another kind clears its format.", button: "Change kind" },
  publish: { title: "Publish", description: "Shoppers can see and buy these as soon as you confirm.", button: "Publish" },
  draft: { title: "Set as draft", description: "These come off your website until you publish them again.", button: "Set as draft" },
  archive: { title: "Archive", description: "Archived products leave your website and the main list, and keep their sales history.", button: "Archive" },
  price: { title: "Change price", description: "Raise or lower prices together. Sale prices always stay below the new price.", button: "Change prices" },
  shipping: { title: "Shipping rate", description: "Choose which shipping rate these products use at checkout.", button: "Change shipping" },
  tagAdd: { title: "Add a tag", description: "Tags are private words for you. Shoppers never see them.", button: "Add tag" },
  tagRemove: { title: "Remove a tag", description: "The tag comes off these products. Collections and discounts using it follow.", button: "Remove tag" },
};

type PriceWay = "up%" | "down%" | "up$" | "down$" | "set";

export function BulkChangeDialog({ kind, books, allBooks = books, onClose, onSave }: {
  kind: BulkKind; books: any[]; onClose: () => void;
  /** Every product, for the tags already in use (Add a tag suggests them). */
  allBooks?: any[];
  onSave: (plan: BulkPlan) => Promise<void>;
}) {
  const [target, setTarget] = useState("");
  const [way, setWay] = useState<PriceWay>("up%");
  const [amount, setAmount] = useState("10");
  const [sizes, setSizes] = useState(true);
  const [profiles, setProfiles] = useState<{ id: string; name?: string }[] | null>(kind === "shipping" ? null : []);
  const [profileId, setProfileId] = useState("");
  const [saving, setSaving] = useState(false);
  const tagging = kind === "tagAdd" || kind === "tagRemove";
  // Remove a tag starts on the ticked products' most common tag; Add a tag suggests every tag the shop uses.
  const suggestions = useMemo(() => (tagging ? shopTags(kind === "tagRemove" ? books : allBooks).map((t) => t.tag) : []), [tagging, kind, books, allBooks]);
  const [tag, setTag] = useState(() => (kind === "tagRemove" ? [...shopTags(books)].sort((a, b) => b.count - a.count)[0]?.tag || "" : ""));
  useEffect(() => {
    if (kind !== "shipping") return;
    adminApi.getShippingProfiles().then((list: any[]) => { setProfiles(list); setProfileId(list[0]?.id || ""); }).catch(() => setProfiles([]));
  }, [kind]);

  const takenDown = useTakenDown();
  const n = Number(amount);
  const priceProblem = kind === "price" && (amount.trim() === "" || !Number.isFinite(n) || n < 0 || (way.endsWith("%") && n > (way === "down%" ? 99 : 1000)))
    ? (way.endsWith("%") ? "Enter a percentage." : "Enter an amount of 0 or more.") : "";
  const plan: BulkPlan = useMemo(() => {
    if (kind === "kind") return isProductKind(target) ? planKinds(books, target) : { changes: [], skipped: [] };
    if (kind === "publish") return planStatus(books, "published", takenDown);
    if (kind === "draft") return planStatus(books, "draft");
    if (kind === "archive") return planStatus(books, "archived");
    if (kind === "shipping") return planShipping(books, profiles || [], profileId);
    if (kind === "tagAdd" || kind === "tagRemove") return planTag(books, tag, kind === "tagAdd");
    if (priceProblem) return { changes: [], skipped: [] };
    const mode = way === "set" ? "set" : way.endsWith("%") ? "percent" : "amount";
    const value = way.startsWith("down") ? -n : n;
    return planPrices(books, mode, value, sizes);
  }, [kind, target, books, profiles, profileId, way, n, sizes, priceProblem, tag]);

  const save = async () => { setSaving(true); try { await onSave(plan); } finally { setSaving(false); } };
  const t = TITLES[kind];
  const count = plan.changes.length;
  const shown = plan.changes.slice(0, 8);
  const row = (c: BulkChange) => (
    <li key={c.id} className="bc-row"><span className="bc-title">{c.title}</span><span className="bc-move">{c.from} <span aria-hidden>→</span><span className="rp-sr-only">to</span> <strong>{c.to}</strong></span></li>
  );

  return (
    <Dialog open onClose={onClose} title={t.title} description={t.description} appearance="light"
      footer={<>
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton onClick={() => void save()} disabled={saving || !count || !!priceProblem}>
          {saving ? "Saving…" : count ? `${t.button} (${count})` : t.button}
        </PrimaryButton>
      </>}>
      {kind === "kind" && (
        <SelectField label="Product kind" value={target} onChange={(event) => setTarget(event.target.value)}>
          <option value="">Choose a kind</option>
          {KIND_CHOICES.map(choice => <option key={choice.kind} value={choice.kind}>{choice.label}</option>)}
        </SelectField>
      )}
      {kind === "price" && (
        <div className="bc-controls">
          <SelectField label="Change" value={way} onChange={(e) => setWay(e.target.value as PriceWay)}>
            <option value="up%">Raise by a percentage</option>
            <option value="down%">Lower by a percentage</option>
            <option value="up$">Raise by an amount</option>
            <option value="down$">Lower by an amount</option>
            <option value="set">Set one price for all</option>
          </SelectField>
          <TextField label={way.endsWith("%") ? "Percent" : `Amount (${MONEY_SIGN})`} inputMode="decimal" max={way.endsWith("%") ? 100 : undefined} value={amount}
            onChange={(e) => setAmount(e.target.value)} error={priceProblem || undefined} />
          <Checkbox label="Include each size and colour's price" checked={sizes} onChange={(e) => setSizes(e.target.checked)} />
        </div>
      )}
      {kind === "shipping" && (
        profiles === null ? <p className="rp-hint" role="status">Loading your shipping rates…</p>
          : profiles.length === 0 ? <p className="rp-hint" role="status">You have no shipping rates yet. Add one in Settings › Shipping first.</p>
            : <div className="bc-controls">
              <SelectField label="Shipping rate" value={profileId} onChange={(e) => setProfileId(e.target.value)}>
                {profiles.map((p) => <option key={p.id} value={p.id}>{p.name || "Shipping rate"}</option>)}
              </SelectField>
            </div>
      )}
      {tagging && (
        <div className="bc-controls">
          <TextField label="Tag" value={tag} list="bc-tags" maxLength={40} autoFocus placeholder={kind === "tagAdd" ? "summer" : ""}
            hint={kind === "tagAdd" ? "Pick one you use, or type a new one." : suggestions.length ? undefined : "None of these products has a tag."}
            onChange={(e) => setTag(e.target.value)} />
          <datalist id="bc-tags">{suggestions.map((t) => <option key={t} value={t} />)}</datalist>
        </div>
      )}
      <p className="bc-count" role="status" aria-live="polite">{count ? willChange(count) : "Nothing to change"}</p>
      {count > 0 && <ul className="bc-list" aria-label="What will change">{shown.map(row)}</ul>}
      {count > shown.length && <p className="rp-hint">and {count - shown.length} more.</p>}
      {plan.skipped.length > 0 && (
        <details className="bc-skipped">
          <summary>{plan.skipped.length} left out</summary>
          <ul>{plan.skipped.map((s) => <li key={s.id}><strong>{s.title}</strong>: {s.reason}</li>)}</ul>
        </details>
      )}
    </Dialog>
  );
}
