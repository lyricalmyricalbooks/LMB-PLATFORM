import { useRef, useState } from "react";
import { checkInBooking } from "./bookingsApi";

type Props = {
  id: string; name: string; start: string; checkedAt: string | null; fr: boolean;
  currentDay: () => boolean;
  onResult: (message: string) => void;
};

/** Server owns attendance. Only the live booking list changes badges, totals and exports. */
export function ArrivalAction({ id, name, start, checkedAt, fr, currentDay, onResult }: Props) {
  const arrived = !!checkedAt;
  const [confirm, setConfirm] = useState(false);
  const [state, setState] = useState<"idle" | "saving" | "waiting" | "error">("idle");
  const sending = useRef(false);
  const label = arrived ? (fr ? "Annuler la présence" : "Undo check-in") : (fr ? "Signaler la présence" : "Check in");
  async function save() {
    if (sending.current || !currentDay()) {
      if (!sending.current) setState("error");
      return;
    }
    sending.current = true;
    setState("saving");
    try {
      const result = await checkInBooking({ id, value: !arrived, expectedStart: start, expectedArrival: checkedAt });
      if (!result.ok || result.booking.id !== id || Boolean(result.booking.checkedInAt) !== !arrived) {
        setState("error");
        return;
      }
      setState("waiting");
      onResult(name + " · " + (arrived ? (fr ? "Présence annulée" : "Check-in removed") : (fr ? "Présence enregistrée" : "Checked in")));
    } catch {
      setState("error");
    } finally {
      sending.current = false;
    }
  }
  if (state === "error") return <p role="alert">{fr ? "Modification non confirmée. Ouvrez la réservation pour vérifier la présence." : "Change unconfirmed. Open the booking to verify attendance."}</p>;
  if (state !== "idle") return <p role="status">{state === "saving" ? (fr ? "Enregistrement…" : "Saving…") :
    (fr ? "Enregistré. En attente de la mise à jour de la liste." : "Saved. Waiting for the list to update.")}</p>;
  return <div className="bkg-arrival">
    {confirm ? <>
      <span>{label} · {name}?</span>
      <button type="button" onClick={() => void save()}>{fr ? "Confirmer" : "Confirm"}</button>
      <button type="button" onClick={() => setConfirm(false)}>{fr ? "Annuler" : "Cancel"}</button>
    </> : <button type="button" aria-label={label + " · " + name} onClick={() => setConfirm(true)}>{label}</button>}
  </div>;
}
