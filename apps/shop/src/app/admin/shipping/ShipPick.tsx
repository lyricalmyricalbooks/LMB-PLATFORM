// Which products use a shipping profile: tick them, and see which move here from another one.
import { useState } from "react";
import { Dialog, GhostButton, PrimaryButton, SearchField, SecondaryButton, SelectField } from "../riso/components";
import { FootSum } from "../riso/popup";
import { useShopWords } from "../shopWords";
import { GoodsPhoto } from "./shipParts";
import { many, nameOf, usualOf, weightWords, type Draft, type Goods } from "./shipWork";

const PAGE = 60;

export function ShipPick({ draft, goods, profiles, sort: first, onUse, onClose }: { draft: Draft; goods: Goods[]; profiles: any[]; sort?: "heavy" | "light"; onUse: (picks: string[]) => void; onClose: () => void }) {
  const w = useShopWords();
  const [picks, setPicks] = useState(draft.picks), [find, setFind] = useState(""), [show, setShow] = useState("all"), [sort, setSort] = useState<string>(first || "name"), [count, setCount] = useState(PAGE);
  const usual = usualOf(profiles)?.id, q = find.trim().toLowerCase(), on = new Set(picks);
  // A product with no weight goes last either way: nothing says it is light.
  const by = (g: Goods) => (g.grams ? g.grams * (sort === "heavy" ? -1 : 1) : Infinity);
  const rows = goods.filter((g) => (!q || g.name.toLowerCase().includes(q)) && (show === "all" || (show === "usual") === (g.on === usual))).sort((a, b) => (sort === "name" ? 0 : by(a) - by(b) || 0) || a.name.localeCompare(b.name));
  return (
    <Dialog open onClose={onClose} size="lg" title={w("Choose books")} unsaved={[...picks].sort().join() !== [...draft.picks].sort().join()}
      footerStart={<FootSum title={w(`${many(picks.length, "book")} picked`)} />}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton onClick={() => onUse(picks)}>Use these</PrimaryButton></>}>
      <div className="shn-tools"><SearchField label={w("Find a book")} placeholder={w("Find a book")} value={find} onChange={(e) => { setFind(e.target.value); setCount(PAGE); }} />
        <SelectField label="Show" hideLabel value={show} onChange={(e) => setShow(e.target.value)}><option value="all">{w("All books")}</option><option value="usual">On your usual prices</option><option value="other">On another profile</option></SelectField>
        <SelectField label="Order" hideLabel value={sort} onChange={(e) => setSort(e.target.value)}><option value="name">A to Z</option><option value="heavy">Heaviest first</option><option value="light">Lightest first</option></SelectField></div>
      <ul className="shn-ticks">{rows.slice(0, count).map((g) => { const picked = on.has(g.id), away = g.on !== draft.p.id; return (
        <li key={g.id}><label><input type="checkbox" checked={picked} onChange={() => setPicks(picked ? picks.filter((x) => x !== g.id) : [...picks, g.id])} /><GoodsPhoto goods={g} size={44} />
          <span><b>{g.name}</b><small>{[weightWords(g.grams) || "No weight given", away ? `${picked ? "moves from" : "on"} ${nameOf(profiles.find((p) => p.id === g.on))}` : ""].filter(Boolean).join(", ")}</small></span></label></li>); })}
        {!rows.length && <li className="shn-blank">{goods.length ? w("No book matches.") : w("You have no books to post yet.")}</li>}</ul>
      {rows.length > count && <GhostButton onClick={() => setCount(count + PAGE)}>Show more</GhostButton>}
    </Dialog>
  );
}
