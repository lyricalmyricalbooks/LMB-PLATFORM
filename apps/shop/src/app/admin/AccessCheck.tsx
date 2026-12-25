// Settings › Security › Who can get in: who can change everything, and who may no longer need to come in (accessPeople.ts).
// Only an owner can read the Team; for anyone else the card stays away.
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { shopOwnerEmail } from "../lib/ownerDevice";
import { accessRows, type AccessRow } from "./accessPeople";
import { Initials } from "./riso/board";
import { SecondaryButton, SectionCard, StatusBadge } from "./riso/components";
import { teamApi } from "./teamApi";
import "./riso/story.css";

export function AccessCheck() {
  const [data, setData] = useState<{ rows: AccessRow[]; people: number } | null>(null);
  useEffect(() => {
    let live = true;
    Promise.resolve().then(() => teamApi.list()).then((list) => { if (live) setData({ rows: accessRows(list), people: list.length }); }, () => { /* not theirs to read */ });
    return () => { live = false; };
  }, []);
  if (!data) return null;
  const owner = shopOwnerEmail();
  const check = data.rows.filter((r) => r.why !== "full").length;
  return (
    <SectionCard title="Who can get in" description={check ? "Take off anyone who no longer helps you." : data.people ? "Nobody to check right now." : "Just you so far."} collapsible={false}
      actions={<SecondaryButton size="sm" onClick={() => { window.location.hash = "settings/team"; }}>Open Team</SecondaryButton>}>
      <ul className="rp-storylines" aria-label="Who can get in">
        {data.rows.map((r) => (
          <li key={r.email}><a className="rp-storygo" href="#settings/team"><Initials name={r.name} size={40} /><span className="rp-storyline-main"><strong>{r.name}</strong><small>{r.full ? `Can change everything. ${r.note}` : r.note}</small></span>
            {r.why !== "full" && <StatusBadge tone="warning" glyph={false}>Check</StatusBadge>}<ChevronRight size={18} aria-hidden /></a></li>
        ))}
        {owner && <li><Initials name={owner} size={40} /><span className="rp-storyline-main"><strong>{owner}</strong><small>Account holder. Can change everything</small></span></li>}
      </ul>
    </SectionCard>
  );
}
