// Customers › tick several › Tag them: one tag on, or off, everyone ticked, and the group a newsletter can go to.
import { useState } from "react";
import { Checkbox, Dialog, GhostButton, PrimaryButton, TextField } from "../riso/components";
import { Chips, FootSum } from "../riso/popup";

export function TagDialog({ people, known, worn, onClose, onSave }: {
  people: number; /** Every tag the shop uses. */ known: string[]; /** Tags someone ticked already has. */ worn: string[];
  onClose: () => void; onSave: (tag: string, on: boolean, group: boolean) => Promise<boolean>;
}) {
  const [way, setWay] = useState<"on" | "off">("on");
  const [tag, setTag] = useState("");
  const [group, setGroup] = useState(true);
  const [saving, setSaving] = useState(false);
  const name = tag.replace(/,/g, " ").trim();
  const who = people === 1 ? "1 customer" : `${people} customers`;
  const ideas = (way === "on" ? known : worn).slice(0, 12);
  const save = async () => { if (!name || saving) return; setSaving(true); if (!(await onSave(name, way === "on", group))) setSaving(false); };
  return (
    <Dialog open onClose={onClose} title={way === "on" ? `Tag ${who}` : `Take a tag off ${who}`} description="Only you and your team see tags."
      footerStart={<FootSum title={name ? (way === "on" ? `${who} tagged “${name}”` : `“${name}” comes off ${who}`) : "Pick a tag or type one"} />}
      footer={<><GhostButton onClick={onClose}>Cancel</GhostButton><PrimaryButton disabled={!name || saving} onClick={() => void save()}>{saving ? "Saving…" : way === "on" ? "Tag them" : "Take it off"}</PrimaryButton></>}>
      <form className="rp-pop" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        {worn.length > 0 && <Chips label="Add or take off" hideLabel options={[{ value: "on", label: "Add a tag" }, { value: "off", label: "Take a tag off" }]} value={way} onChange={(v) => { setWay(v); setTag(""); }} />}
        {ideas.length > 0 && <Chips label={way === "on" ? "Tags you use" : "Tags they have"} options={ideas.map((t) => ({ value: t, label: t }))} value={ideas.includes(tag) ? tag : null} onChange={(t) => setTag(t === tag ? "" : t)} />}
        {way === "on" && <TextField label={ideas.length ? "Something else" : "Tag"} placeholder="Local regulars" maxLength={40} value={ideas.includes(tag) ? "" : tag} onChange={(e) => setTag(e.target.value)} data-autofocus />}
        {way === "on" && <Checkbox checked={group} onChange={(e) => setGroup(e.target.checked)} label="Keep them as a group too, so a newsletter can go to just them. It only reaches people who signed up for your news." />}
      </form>
    </Dialog>
  );
}
