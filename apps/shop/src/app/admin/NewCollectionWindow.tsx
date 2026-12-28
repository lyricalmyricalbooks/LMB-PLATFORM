// Products › Collections › New collection (24 December 2026): its name with ideas to tap, then its products, picked by
// photo or filled in by a rule. The page it makes is drawn at the side as it goes.
import { useMemo, useState } from "react";
import { matchesRules, sortByRules, type CollectionRules } from "../features/site/collectionRules";
import type { ShopCollection } from "./collections";
import { productCount } from "./collections";
import { MONEY_SIGN } from "./moneySign";
import { productPhoto } from "./productPhoto";
import { PickedRow, priceNote, ProductPicks } from "./ProductPicks";
import { Photo } from "./riso/board";
import { Dialog, PrimaryButton, SecondaryButton, TextField } from "./riso/components";
import { MakeCols } from "./riso/makeWindow";
import { Chips, FootSum, Pan } from "./riso/popup";
import { useShopWords } from "./shopWords";

type Fill = "hand" | "new" | "sale" | "under";
/** Names shops use a lot, with how each usually fills. */
const IDEAS: { name: string; fill: Fill; amount?: string }[] = [
  { name: "Staff picks", fill: "hand" }, { name: "New in", fill: "new", amount: "30" }, { name: `Gifts under ${MONEY_SIGN}40`, fill: "under", amount: "40" },
  { name: "On sale now", fill: "sale" }, { name: "Best sellers", fill: "hand" },
];
/** Saved the way the collection's own page keeps it, so it can be changed there. Null: picked by hand, or not finished. */
export function fillRules(fill: Fill, amount: string): CollectionRules | null {
  const n = amount.trim();
  if (fill === "hand") return null;
  if (fill === "sale") return { match: "all", conditions: [{ field: "onSale" }], sort: "newest" };
  if (!(Number(n) > 0) || (fill === "new" && !/^\d+$/.test(n))) return null;
  return { match: "all", conditions: [fill === "new" ? { field: "newWithin", value: n } : { field: "priceUnder", value: n }], sort: "newest" };
}

export function NewCollectionWindow({ books, categories, busy, onClose, onAdd }: {
  books: any[]; categories: unknown[]; busy: boolean; onClose: () => void; onAdd: (name: string, start: Pick<ShopCollection, "productIds" | "rules">) => void;
}) {
  const w = useShopWords();
  const [name, setName] = useState("");
  const [fill, setFill] = useState<Fill>("hand");
  const [amount, setAmount] = useState("");
  const [ids, setIds] = useState<string[]>([]);
  const rules = fillRules(fill, amount);
  const needs = (fill === "new" || fill === "under") && !rules;
  const flip = (id: string) => setIds((all) => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id]));
  const inside = useMemo(() => (fill === "hand" ? ids.map((id) => books.find((b) => b.id === id)).filter(Boolean)
    : rules ? sortByRules(books.filter((b) => b.status === "published" && matchesRules(b, rules, categories)), rules.sort) : []), [fill, amount, ids, books, categories]);
  const choose = (f: Fill) => { setFill(f); setAmount(f === "new" ? "30" : f === "under" ? "40" : ""); };
  const idea = (label: string) => { const i = IDEAS.find((x) => x.name === label); if (i) { setName(i.name); setFill(i.fill); setAmount(i.amount || ""); } };
  const add = () => { if (name.trim() && !needs && !busy) onAdd(name, { productIds: fill === "hand" ? ids : [], rules }); };

  const side = (
    <Pan title="On your website">
      <div className="nc-page">
        <strong data-blank={!name.trim() || undefined}>{name.trim() || "Its name"}</strong>
        <span>{productCount(inside.length, w("book"))}</span>
        <div className="nc-shelf">{(inside.length ? inside.slice(0, 6) : [null, null, null, null]).map((b, i) => (b ? <Photo key={b.id} src={productPhoto(b)} name={String(b.title || "")} /> : <i key={i} />))}</div>
      </div>
      {inside.length > 6 && <p className="rp-hint">and {inside.length - 6} more</p>}
    </Pan>
  );
  return (
    <Dialog open onClose={onClose} title="New collection" size="wide" appearance="light" unsaved={ids.length > 0}
      footerStart={<FootSum title={name.trim() || "Give it a name"}>{fill === "hand" ? (ids.length ? `${ids.length} picked` : "You can add products later too") : rules ? "Keeps itself up to date" : undefined}</FootSum>}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={busy || !name.trim() || needs} onClick={add}>{busy ? "Adding…" : "Add collection"}</PrimaryButton></>}>
      <MakeCols side={side}>
        <Pan title="Name">
          <TextField label="Name" hideLabel value={name} autoFocus placeholder="New this season" maxLength={80} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add(); }} />
          <Chips label="Ideas" options={IDEAS.map((i) => ({ value: i.name, label: i.name }))} value={IDEAS.some((i) => i.name === name) ? name : null} onChange={idea} />
        </Pan>
        <Pan title="What goes in it">
          <Chips label="What goes in it" hideLabel value={fill} onChange={choose}
            options={[{ value: "hand", label: "I pick them" }, { value: "new", label: "Newly added" }, { value: "sale", label: "On sale" }, { value: "under", label: "Under a price" }]} />
          {fill === "new" && <TextField label="Added in the last (days)" type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} error={needs ? "Enter a number of days." : undefined} />}
          {fill === "under" && <TextField label={`Costs less than (${MONEY_SIGN})`} type="number" inputMode="decimal" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} error={needs ? "Enter an amount." : undefined} />}
          {fill !== "hand" && <p className="rp-hint">It fills itself. For a category, a tag or several rules together, open the collection after you add it.</p>}
          {fill === "hand" && <ProductPicks books={books} tick where="in it" inIt={(id) => (ids.includes(id) ? 1 : 0)} onPick={(b) => flip(b.id)} note={priceNote} />}
          {fill === "hand" && ids.length > 1 && <PickedRow books={inside} onTake={flip} empty="" />}
        </Pan>
      </MakeCols>
    </Dialog>
  );
}
