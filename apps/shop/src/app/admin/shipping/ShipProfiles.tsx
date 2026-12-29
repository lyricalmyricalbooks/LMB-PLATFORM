// Settings › Shipping › Profiles, by product group (design approved 27 December 2026): which products use which prices,
// anything not finished, and what a second profile is for. ShipReasons is also the first question of a new one.
import { useMemo, useState } from "react";
import { Copy, Gift, Mail, MapPin, MoreHorizontal, Package, PencilLine, Plus, Trash2, Wine, type LucideIcon } from "lucide-react";
import { ActionMenu, GhostButton, PageHead, PrimaryButton, SearchField, SecondaryButton } from "../riso/components";
import { RowPic, type BoardTone } from "../riso/board";
import { useShopWords } from "../shopWords";
import { Pile } from "./shipParts";
import { REASONS, chipWords, inOrder, isRest, many, nameOf, usualOf, zoneName, type Draft, type Goods } from "./shipWork";

/** More profiles than this and the page gets a search in place of the reasons. */
const FEW = 5;
const LOOKS: Record<string, [LucideIcon, BoardTone | undefined]> = { heavy: [Package, "apricot"], fragile: [Wine, "sky"], small: [Mail, "mint"], some: [MapPin, "lilac"], free: [Gift, "mint"], other: [MoreHorizontal, undefined] };

export function ReasonCards({ onPick, small }: { onPick: (id: string) => void; small?: boolean }) {
  return <div className="shn-reasons" data-small={small || undefined}>{REASONS.map((r) => (
    <button key={r.id} type="button" onClick={() => onPick(r.id)}><RowPic icon={LOOKS[r.id][0]} tone={LOOKS[r.id][1]} /><b>{r.name}</b><small>{r.note}</small></button>
  ))}</div>;
}

/** Work left for later, on Overview and Profiles alike: it is never out of sight. */
export function Unfinished({ drafts, onCarryOn, onToss }: { drafts: Record<string, Draft>; onCarryOn: (id: string) => void; onToss: (id: string) => void }) {
  const w = useShopWords(), open = Object.entries(drafts);
  return open.length > 0 && <ul className="shn-drafts" aria-label="Not finished">{open.map(([id, d]) => (
    <li key={id}><span className="shn-pin" aria-hidden="true"><PencilLine size={20} strokeWidth={1.8} /></span>
      <span><b>{d.p.name.trim() || "New profile"}</b><small>{d.isNew ? `Not finished. ${d.picks.length ? `${w(many(d.picks.length, "book"))} picked.` : w("No books picked.")}` : "Has changes you haven't saved."} Customers can't see this.</small></span>
      <span className="shn-do"><SecondaryButton onClick={() => onToss(id)} aria-label={`${d.isNew ? "Throw away" : "Undo changes"}: ${d.p.name || "New profile"}`}>{d.isNew ? "Throw away" : "Undo changes"}</SecondaryButton><PrimaryButton onClick={() => onCarryOn(id)} aria-label={`Carry on: ${d.p.name || "New profile"}`}>Carry on</PrimaryButton></span></li>
  ))}</ul>;
}

export function ShipProfiles({ profiles, goods, home, drafts, hit, onOpen, onNew, onReason, onCopy, onDelete, onCarryOn, onToss }: {
  profiles: any[]; goods: Goods[]; home: string; drafts: Record<string, Draft>; /** The one just saved. */ hit: string;
  onOpen: (id: string) => void; onNew: () => void; onReason: (id: string) => void; onCopy: (id: string) => void; onDelete: (id: string) => void; onCarryOn: (id: string) => void; onToss: (id: string) => void;
}) {
  const w = useShopWords();
  const [find, setFind] = useState("");
  const usual = usualOf(profiles), half = Object.values(drafts).map((d) => d.made).filter(Boolean).join();
  // One whose save stopped half way is shown once, as not finished.
  const list = useMemo(() => inOrder(profiles).filter((p) => !half.split(",").includes(p.id)), [profiles, half]), lots = list.length > FEW, q = lots ? find.trim().toLowerCase() : "";
  const chips = useMemo(() => new Map(list.map((p) => [p.id, (p.zones || []).map((z: any) => ({ id: z.id, name: zoneName(z), ...chipWords(p, z, goods, profiles, home) }))])), [list, goods, profiles, home]);
  const things = (n: number) => w(many(n, "book"));
  const shown = list.map((p) => { const mine = goods.filter((g) => g.on === p.id), named = nameOf(p).toLowerCase().includes(q); return { p, mine, named, found: q && !named ? mine.find((g) => g.name.toLowerCase().includes(q)) : undefined }; }).filter((x) => !q || x.named || x.found);
  const busy = Object.keys(drafts).length > 0;
  const New = list.length === 1 && !busy ? SecondaryButton : PrimaryButton;

  return (
    <div className="shn">
      <div className="shn-listtop"><p>{w("A profile is one set of delivery prices. Each book uses one.")}</p><New id="shn-new" icon={<Plus size={18} aria-hidden />} onClick={onNew}>New profile</New></div>
      <Unfinished drafts={drafts} onCarryOn={onCarryOn} onToss={onToss} />
      {list.length > 0 && <section className="shn-card" data-list aria-label="Your profiles">
        {lots && <div className="shn-cardtop"><SearchField label={w("Find a profile or book")} placeholder={w("Find a profile or book")} value={find} onChange={(e) => setFind(e.target.value)} /><small role="status">{q ? many(shown.length, "match", "matches") : many(list.length, "profile")}</small></div>}
        <ul className="shn-rows">{shown.map(({ p, mine, found }) => (
          <li key={p.id} data-hit={hit === p.id || undefined}>
            <button type="button" className="shn-open" id={`shn-open-${p.id}`} aria-label={`Open ${nameOf(p)}`} onClick={() => onOpen(p.id)}>
              <Pile goods={found ? [found, ...mine.filter((g) => g !== found)] : mine} size={52} />
              <span className="shn-rowname"><b>{nameOf(p)}</b>{p === usual && list.length > 1 && <i>For everything else</i>}
                <small>{found ? `${found.name} is on this one` : mine.length ? things(mine.length) : p === usual ? "Anything not on another profile" : w("No books yet")}</small></span>
              <span className="shn-chips">{chips.get(p.id)!.map((c: any) => <span key={c.id} data-bad={c.bad || undefined}>{c.name} <b>{c.text}</b></span>)}
                {(p.zones || []).some(isRest) ? null : <span data-out>{(p.zones || []).length ? "Not sent anywhere else" : "Not sent anywhere yet"}</span>}</span>
            </button>
            <ActionMenu label={`More for ${nameOf(p)}`} actions={[
              { label: "Open", icon: <PencilLine size={16} aria-hidden />, onSelect: () => onOpen(p.id) },
              { label: "Make a copy", icon: <Copy size={16} aria-hidden />, onSelect: () => onCopy(p.id) },
              ...(p === usual ? [] : [{ label: "Delete", icon: <Trash2 size={16} aria-hidden />, tone: "danger" as const, onSelect: () => onDelete(p.id) }]),
            ]} />
          </li>
        ))}{!shown.length && <li className="shn-blank">Nothing here matches “{find.trim()}”. <GhostButton size="sm" onClick={() => setFind("")}>Clear</GhostButton></li>}</ul>
      </section>}
      {!lots && !busy && profiles.length > 0 && <section className="shn-why" aria-labelledby="shn-why">
        <h2 id="shn-why">{profiles.length === 1 ? "One is enough for most shops" : "When would you add another?"}</h2>
        <p>{w(profiles.length === 1 ? "Add another when some books are different to send." : "When some books are different to send.")}</p>
        <ReasonCards small onPick={onReason} />
      </section>}
    </div>
  );
}

/** A new profile's first question. */
export function ShipStart({ profiles, goods, onReason, onCopy, onBack }: { profiles: any[]; goods: Goods[]; onReason: (id: string) => void; onCopy: (id: string) => void; onBack: () => void }) {
  const w = useShopWords();
  return (
    <div className="shn" id="shn-page" tabIndex={-1} role="group" aria-label="New profile">
      <PageHead title={w("What's different about these books?")} description="Your answer fills in a name and prices to start from. You can change all of it next." back={{ label: "Profiles", onClick: onBack }} />
      <ReasonCards onPick={onReason} />
      <section className="shn-card" aria-labelledby="shn-copy"><div className="shn-cardtop"><h2 id="shn-copy">Or copy one you have</h2></div>
        <div className="shn-copies">{inOrder(profiles).map((p) => (
          <button key={p.id} type="button" onClick={() => onCopy(p.id)}><Pile goods={goods.filter((g) => g.on === p.id)} size={32} /><span><b>{nameOf(p)}</b><small>{(p.zones || []).map(zoneName).slice(0, 3).join(", ") || "No places yet"}</small></span><Copy size={18} aria-hidden /></button>
        ))}</div></section>
    </div>
  );
}
