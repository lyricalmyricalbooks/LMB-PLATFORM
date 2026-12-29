// One pickup spot or one delivery area, in a window with its own Save (LocalDesk.tsx). What is missing is said at its box
// after the first try to save, or straight away for one that is already saved broken.
import { useState } from "react";
import type { DeliveryZone, PickupLocation } from "../../../shared/localFulfillment";
import { Dialog, GhostButton, PrimaryButton, SecondaryButton } from "../riso/components";
import { PickupFields, WORDS, ZoneFields, type AreaMode } from "../localFields";
import { boxId, localProblems } from "../localProblems";
import type { ShopHome } from "../pickupHome";
import { goTo, onEnter } from "./shipParts";

export type LocalKind = "pickupLocations" | "deliveryZones";

export function LocalWindow({ kind, record, isNew, broken, home, onSave, onRemove, onClose }: {
  kind: LocalKind; record: PickupLocation | DeliveryZone; isNew: boolean; /** Opened to be fixed. */ broken: boolean; home: ShopHome;
  /** Gives back why it couldn't be saved. */ onSave: (record: any) => Promise<string>; onRemove: () => void; onClose: () => void;
}) {
  const [r, setR] = useState<any>(record), [mode, setMode] = useState<AreaMode>(), [tried, setTried] = useState(broken), [busy, setBusy] = useState(false), [failed, setFailed] = useState("");
  const L = WORDS[home.country], pickup = kind === "pickupLocations";
  const wrong = localProblems({ enabled: true, pickupLocations: [], deliveryZones: [], [kind]: [r] }, { region: L.region, code: L.code }, () => mode === "custom" && !r.postalPrefixes.length);
  const says = (field: string) => (tried ? wrong.find((p) => p.field === field)?.text : undefined), change = (part: any) => { setFailed(""); setR((x: any) => ({ ...x, ...part })); };
  const save = async () => {
    if (busy) return;
    if (wrong.length) { setTried(true); return goTo(boxId(r.id, wrong[0].field)); }
    setBusy(true); const why = await onSave({ ...r, name: r.name.trim() }); setBusy(false); setFailed(why);
  };
  const said = failed || (tried ? wrong.find((p) => p.field === "page")?.line : "");
  return (
    <Dialog open onClose={onClose} title={isNew ? (pickup ? "Add a pickup spot" : "Add a delivery area") : record.name || (pickup ? "Pickup spot" : "Delivery area")} unsaved={JSON.stringify(r) !== JSON.stringify(record)}
      footerStart={isNew ? undefined : <GhostButton className="shn-remove" disabled={busy} onClick={onRemove}>Remove</GhostButton>}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save"}</PrimaryButton></>}>
      <div className="rp-stack" onKeyDown={onEnter(() => void save())}>
        {pickup ? <PickupFields record={r} home={home} says={says} mode={mode} onMode={setMode} onChange={change} /> : <ZoneFields record={r} home={home} says={says} onChange={change} />}
        {said && <p className="shn-bad" role="alert">{said}</p>}
      </div>
    </Dialog>
  );
}
