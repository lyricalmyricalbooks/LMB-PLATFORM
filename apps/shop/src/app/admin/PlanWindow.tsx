// Admin › Members: the window for one membership plan (24 December 2026). The form, with the plan as its card reads on
// the Membership page beside it, and what it brings in. Saved through the server (membersApi.ts), which checks it again.
import { useEffect, useMemo, useState } from "react";
import { Copy, X } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "./api";
import { membersAdmin } from "./membersApi";
import { boxText, everyText, ordinal, planFromForm, planPriceFromText, type BoxRow, type PlanForm } from "./membersView";
import { ProductPicks } from "./ProductPicks";
import { productPhoto } from "./productPhoto";
import { Photo } from "./riso/board";
import { Dialog, GhostButton, IconButton, LoadingState, PrimaryButton, SecondaryButton, SelectField, TextArea, TextField, Toggle } from "./riso/components";
import { MakeCols, MakeFoot, PickOr, SeenCard, StillToAdd } from "./riso/makeWindow";
import { Chips, Heads, Pan, Stepper } from "./riso/popup";
import { useShopWords } from "./shopWords";
import { MAX_BOX_ITEMS, MAX_BOX_QUANTITY, MAX_CUTOFF_DAY, MAX_MEMBER_PERCENT, MAX_PERKS, MAX_PLAN_DESCRIPTION, MAX_PLAN_NAME, MAX_TRIAL_DAYS } from "../../shared/membershipRules";

const problemOf = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);
const none = (choices: string[], word: (n: string) => string) => [{ value: "", label: "None" }, ...choices.map((n) => ({ value: n, label: word(n) }))];

export function PlanWindow({ id, start, money, onClose, onSaved, onCopy }: {
  /** The plan being changed; "" for a new one. */ id: string; start: PlanForm; money: (minor: number) => string;
  onClose: () => void; onSaved: () => void; /** A new plan from this one, for a new price. */ onCopy: () => void;
}) {
  const w = useShopWords();
  const [form, setForm] = useState(start);
  const [problem, setProblem] = useState<{ field: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<PlanForm>) => { setForm((f) => ({ ...f, ...patch })); setProblem(null); };
  const fixed = !!id;
  const err = (field: string) => (problem?.field === field ? problem.text : undefined);
  // Products for the box, read once the box is switched on.
  const [books, setBooks] = useState<any[] | null>(null);
  useEffect(() => {
    if (!form.boxOn || books) return;
    adminApi.getAllBooks({ includePrivate: false })
      .then((list: any[]) => setBooks(list.filter((b) => b && b.status !== "archived")))
      .catch(() => setBooks([]));
  }, [form.boxOn, books]);
  const byId = useMemo(() => new Map((books || []).map((b) => [String(b.id), b])), [books]);
  const inBox = form.boxRows.map((r, i) => ({ ...r, i })).filter((r) => r.bookId);
  const setRow = (i: number, patch: Partial<BoxRow>) => set({ boxRows: form.boxRows.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  // Tapped again, a product without editions goes up by one; one with editions gets a line of its own to choose on.
  const pick = (book: any) => {
    const at = book.variants?.length ? -1 : form.boxRows.findIndex((r) => r.bookId === String(book.id));
    if (at >= 0) { setRow(at, { quantity: String(Math.min(MAX_BOX_QUANTITY, (Number(form.boxRows[at].quantity) || 0) + 1)) }); return; }
    if (inBox.length >= MAX_BOX_ITEMS) { setProblem({ field: "box", text: `A box holds up to ${MAX_BOX_ITEMS} products.` }); return; }
    set({ boxRows: [...form.boxRows.filter((r) => r.bookId), { bookId: String(book.id), variantId: "", quantity: "1" }] });
  };

  const price = planPriceFromText(form.price, money);
  const minor = "minor" in price ? price.minor : 0;
  const priceSeen = minor ? `${money(minor)} ${everyText(form.interval)}` : "No price yet";
  const perks = form.perks.split("\n").map((l) => l.trim()).filter(Boolean);
  const boxCount = inBox.reduce((n, r) => n + (Number(r.quantity) || 0), 0);
  const gets = [
    ...perks,
    Number(form.trial) > 0 ? `${form.trial === "1" ? "1 day" : `${form.trial} days`} free before the first payment` : "",
    Number(form.percent) > 0 ? `${form.percent}% off your products` : "",
    Number(form.bookingPercent) > 0 ? `${form.bookingPercent}% off appointments` : "",
    Number(form.includedVisits) > 0 ? `${form.includedVisits} ${form.includedVisits === "1" ? "visit" : "visits"} a month` : "",
    form.boxOn && boxCount ? boxText({ items: inBox.map((r) => ({ bookId: r.bookId, quantity: Number(r.quantity) || 0 })), cutoffDay: Number(form.cutoff) }) : "",
  ].filter(Boolean);

  const save = async () => {
    const clean = planFromForm(form, money);
    if ("problem" in clean) { setProblem({ field: clean.field, text: clean.problem }); return; }
    if (clean.plan.perks.length > MAX_PERKS) { setProblem({ field: "perks", text: `Up to ${MAX_PERKS} lines.` }); return; }
    setBusy(true);
    try {
      await membersAdmin("savePlan", { ...(id ? { id } : {}), plan: clean.plan });
      toast.success(id || form.hidden ? "Saved." : "Saved. People can join it on your Membership page.");
      onSaved();
    } catch (e) {
      const code = (e as { code?: string })?.code || "";
      setProblem({ field: ["name", "price", "trial", "interval", "percent", "box"].includes(code) ? code : "form", text: problemOf(e, "That didn't save. Check your connection and try again.") });
    } finally { setBusy(false); }
  };

  return (
    <Dialog open onClose={onClose} title={id ? "Edit plan" : "New plan"} size="wide"
      footerStart={<MakeFoot problem={problem?.text} title={priceSeen}>{minor ? `10 members bring in ${money(minor * 10)} ${everyText(form.interval)}` : undefined}</MakeFoot>}
      footer={<><GhostButton onClick={onClose} disabled={busy}>Cancel</GhostButton><PrimaryButton onClick={() => { void save(); }} busy={busy}>Save</PrimaryButton></>}>
      <MakeCols side={<>
        <SeenCard tag={form.hidden ? "Hidden" : undefined} title={form.name} blank="Your plan's name" about={form.description} list={gets} price={priceSeen} button={Number(form.trial) > 0 ? "Start free trial" : "Join"} />
        <StillToAdd items={[
          { done: !!form.name.trim(), text: "Its name", field: "Name" },
          { done: minor > 0, text: "What it costs", field: "Price" },
          { done: gets.length > 0, text: "What members get", field: "Your own words, one line each" },
        ]} />
        <Pan title="Who can join">
          <Toggle label="Hide this plan" checked={form.hidden} onChange={(hidden) => set({ hidden })} />
          <p className="rp-hint">{form.hidden ? "It takes no new members. Current members stay." : "Anyone can join from your Membership page."}</p>
          {!form.boxOn && <>
            <Toggle label="Let people give this plan as a gift" checked={form.gifts} onChange={(gifts) => set({ gifts })} />
            <p className="rp-hint">Someone pays once for 3, 6 or 12 months at this plan's price, and the person they choose is a member until it ends.</p>
          </>}
        </Pan>
      </>}>
        <Pan title="The plan">
          <TextField label="Name" placeholder="Friends of the shop" maxLength={MAX_PLAN_NAME} value={form.name} error={err("name")} onChange={(e) => set({ name: e.target.value })} />
          <TextArea label="Description (optional)" rows={3} maxLength={MAX_PLAN_DESCRIPTION} value={form.description} onChange={(e) => set({ description: e.target.value })} />
        </Pan>
        <Pan title="What it costs">
          {fixed ? (
            <Heads tone="mint" title={`${priceSeen}, and it stays that way`} action={<SecondaryButton size="sm" icon={<Copy size={15} aria-hidden />} onClick={onCopy}>Copy with a new price</SecondaryButton>}>Members joined at this price. For a new one, copy the plan and hide this one.</Heads>
          ) : <>
            <TextField label="Price" inputMode="decimal" placeholder="15" value={form.price} error={err("price")} onChange={(e) => set({ price: e.target.value })} />
            <Chips label="Paid" value={form.interval} onChange={(interval) => set({ interval })} options={[{ value: "month", label: "Every month" }, { value: "year", label: "Every year" }]} />
          </>}
          <PickOr label="Free days before the first payment" value={form.trial} onChange={(trial) => set({ trial })} other="Days" error={err("trial")} hint={Number(form.trial) > 30 ? `Up to ${MAX_TRIAL_DAYS} days.` : undefined}
            options={none(["7", "14", "30"], (n) => `${n} days`)} />
        </Pan>
        <Pan title="What members get">
          <TextArea label="Your own words, one line each" rows={4} hint={`Up to ${MAX_PERKS} lines, shown as a list.`} placeholder={"First look at new things\nA thank-you card every winter"} value={form.perks} error={err("perks")} onChange={(e) => set({ perks: e.target.value })} />
          <PickOr label={w("Off your products")} value={form.percent} onChange={(percent) => set({ percent })} other={`Percent, up to ${MAX_MEMBER_PERCENT}`} error={err("percent")} hint="Taken off at checkout once they're signed in. Gift cards stay at full price."
            options={none(["5", "10", "15", "20"], (n) => `${n}%`)} />
          <PickOr label="Off appointments" value={form.bookingPercent} onChange={(bookingPercent) => set({ bookingPercent })} other={`Percent, up to ${MAX_MEMBER_PERCENT}`}
            options={none(["10", "20", "50"], (n) => `${n}%`)} />
          <PickOr label="Visits included each month" value={form.includedVisits} onChange={(includedVisits) => set({ includedVisits })} other="Visits, up to 31"
            options={none(["1", "2", "4"], (n) => n)} />
        </Pan>
        <Pan title="A box every month">
          <Toggle label="Send members a box every month" checked={form.boxOn} onChange={(boxOn) => set({ boxOn })} />
          <p className="rp-hint">On the day you pick, each paid member gets an order for what's in the box, at no extra cost, and it ships like any other order. Members give their address when they join.</p>
          {form.boxOn && (books === null ? <LoadingState label="Loading the catalog…" /> : <>
            {inBox.length > 0 && (
              <ul className="rp-pop-things" aria-label="In the box">
                {inBox.map((r) => {
                  const book = byId.get(r.bookId);
                  const name = String(book?.title || "A product you no longer sell");
                  const variants = (book?.variants || []).filter((v: any) => v?.id);
                  return (
                    <li key={r.i}>
                      <Photo src={productPhoto(book)} name={name} size={48} />
                      <span className="rp-pop-named"><strong>{name}</strong></span>
                      <Stepper of={name} value={r.quantity} max={MAX_BOX_QUANTITY} onChange={(quantity) => setRow(r.i, { quantity })} />
                      <IconButton label={`Take ${name} out`} onClick={() => set({ boxRows: form.boxRows.filter((_, j) => j !== r.i) })}><X size={16} aria-hidden /></IconButton>
                      {variants.length > 0 && <div className="rp-pop-nums"><select className="rp-select" aria-label={`Edition of ${name}`} value={r.variantId} onChange={(e) => setRow(r.i, { variantId: e.target.value })}>
                        <option value="">Choose an edition</option>
                        {variants.map((v: any) => <option key={v.id} value={v.id}>{v.name || "Edition"}</option>)}
                      </select></div>}
                    </li>
                  );
                })}
              </ul>
            )}
            <ProductPicks books={books} where="in the box" onPick={pick} inIt={(bookId) => inBox.filter((r) => r.bookId === String(bookId)).reduce((n, r) => n + (Number(r.quantity) || 0), 0)} />
            <SelectField label="Made on" value={form.cutoff} hint="Members who are paid up that day get one." onChange={(e) => set({ cutoff: e.target.value })}>
              {Array.from({ length: MAX_CUTOFF_DAY }, (_, i) => String(i + 1)).map((d) => <option key={d} value={d}>{`The ${ordinal(Number(d))} of the month`}</option>)}
            </SelectField>
          </>)}
        </Pan>
      </MakeCols>
    </Dialog>
  );
}
