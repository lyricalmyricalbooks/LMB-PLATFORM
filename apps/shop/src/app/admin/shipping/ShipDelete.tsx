// Deleting a shipping profile: its products need another one, so the owner picks it and sees what one would then cost.
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { DestructiveButton, Dialog, SecondaryButton, SelectField } from "../riso/components";
import { useShopWords } from "../shopWords";
import { inOrder, many, nameOf, price, quoteBag, somewhereIn, usualOf, zoneName, type Goods } from "./shipWork";

export function ShipDelete({ profile, profiles, goods, home, busy, onDelete, onClose }: { profile: any; profiles: any[]; goods: Goods[]; home: string; busy: boolean; onDelete: (to: string) => void; onClose: () => void }) {
  const w = useShopWords();
  const others = inOrder(profiles).filter((p) => p.id !== profile.id), [to, setTo] = useState<string>(usualOf(others)?.id || "");
  const mine = goods.filter((g) => g.on === profile.id), first = mine[0], zones: any[] = profile.zones || [];
  const cost = (on: string, dest: string) => { const q = quoteBag([{ goods: first, qty: 1, on }], dest, profiles)[0]; return q ? price(q.price) : "Can't buy it"; };
  return (
    <Dialog open onClose={onClose} title={`Delete ${nameOf(profile)}?`} savesItself
      footer={<><SecondaryButton onClick={onClose} disabled={busy}>Keep it</SecondaryButton><DestructiveButton busy={busy} onClick={() => onDelete(to)}>{first ? "Move and delete" : "Delete"}</DestructiveButton></>}>
      {!first ? <p>{w("No books use it, so nothing changes for customers.")}</p> : <div className="shn-win">
        <p>{mine.length === 1 ? `${first.name} needs other prices. Where should it go?` : w(`Its ${many(mine.length, "book")} need other prices. Where should they go?`)}</p>
        <SelectField label="Move them to" hideLabel value={to} onChange={(e) => setTo(e.target.value)}>{others.map((p) => <option key={p.id} value={p.id}>{nameOf(p)}</option>)}</SelectField>
        {zones.length > 0 && <div className="shn-change"><p>{first.name} would then cost</p><ul>{zones.map((z) => { const dest = somewhereIn(z, zones, home); return dest && <li key={z.id}><span>{zoneName(z)}</span><s>{cost(profile.id, dest)}</s><ArrowRight size={16} aria-label="becomes" /><b>{cost(to, dest)}</b></li>; })}</ul></div>}
      </div>}
    </Dialog>
  );
}
