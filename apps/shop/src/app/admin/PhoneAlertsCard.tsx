import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { alertSupport, phoneAlerts, thisDeviceId, turnAlertsOff, turnAlertsOn, type AlertState } from "./phoneAlerts";
import { plainError } from "./plainError";
import { GhostButton, PrimaryButton, SecondaryButton, StatusBadge } from "./riso/components";

const ASIDE: Record<string, string> = {
  install: "On iPhone or iPad, first add this page to your Home Screen (Share, then Add to Home Screen). Open the admin from that icon and turn alerts on here.",
  blocked: "Notifications are blocked for this site. Allow them in your browser's settings, then come back.",
  unsupported: "This browser can't show alerts. Open the admin in Chrome, Edge, Firefox or Safari.",
};

/** Settings › Emails › Shop alerts: a buzz on your own phone for each new order. Saves by itself. */
export function PhoneAlertsCard() {
  const [state, setState] = useState<AlertState | null>(null);
  const [here, setHere] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [support] = useState(alertSupport);

  const load = () => {
    setFailed(false);
    void Promise.all([phoneAlerts("status"), thisDeviceId().catch(() => "")])
      .then(([next, id]) => { setState(next); setHere(id); })
      .catch(() => setFailed(true));
  };
  useEffect(load, []);

  const run = async (work: () => Promise<AlertState>, done: string) => {
    setBusy(true);
    try {
      setState(await work());
      setHere(await thisDeviceId().catch(() => ""));
      toast.success(done);
    } catch (err) {
      toast.error(plainError(err, "Couldn't change alerts"));
    } finally {
      setBusy(false);
    }
  };

  const on = !!here && !!state?.devices.some((d) => d.id === here);
  return (
    <section className="rp-stack" style={{ gap: 12, padding: 16, border: "1px solid var(--rp-border)", borderRadius: 16 }} aria-label="Order alerts on your phone">
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <strong>Alerts on your phone</strong>
        {on && <StatusBadge tone="success">On for this device</StatusBadge>}
      </div>
      <p className="es-hint" style={{ margin: 0 }}>Your phone or computer buzzes when an order comes in, even with the admin closed. Free, and each person turns on their own.</p>
      {failed ? (
        <p className="es-hint" role="status" style={{ margin: 0 }}>Couldn't check alerts. <button type="button" className="od-link" onClick={load}>Try again</button></p>
      ) : !state ? (
        <p className="es-hint" role="status" style={{ margin: 0 }}>Checking…</p>
      ) : !on && support !== "ready" ? (
        <p className="es-hint" role="status" style={{ margin: 0 }}>{ASIDE[support]}</p>
      ) : !on ? (
        <div><PrimaryButton size="sm" disabled={busy} onClick={() => void run(() => turnAlertsOn(state.publicKey), "Alerts are on for this device.")}>{busy ? "Turning on…" : "Turn on alerts on this device"}</PrimaryButton></div>
      ) : (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <SecondaryButton size="sm" disabled={busy} onClick={() => void run(() => phoneAlerts("test", { id: here }), "Test alert sent.")}>Send a test alert</SecondaryButton>
          <GhostButton size="sm" disabled={busy} onClick={() => void run(() => turnAlertsOff(here), "Alerts are off for this device.")}>Turn off</GhostButton>
        </div>
      )}
      {!!state?.devices.filter((d) => d.id !== here).length && (
        <ul className="rp-stack" style={{ gap: 8, listStyle: "none", margin: 0, padding: 0 }} aria-label="Other devices with alerts">
          {state.devices.filter((d) => d.id !== here).map((d) => (
            <li key={d.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <span>{d.label} <span className="es-hint">{d.email}</span></span>
              <GhostButton size="sm" disabled={busy} onClick={() => void run(() => turnAlertsOff(d.id), `Removed ${d.label}.`)}>Remove</GhostButton>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
