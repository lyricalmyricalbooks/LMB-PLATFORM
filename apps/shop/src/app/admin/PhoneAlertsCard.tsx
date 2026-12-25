import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { alertSupport, phoneAlerts, thisDeviceId, turnAlertsOff, turnAlertsOn, type AlertState } from "./phoneAlerts";
import { plainError } from "./plainError";
import { useShopSells } from "./shopWords";
import { sellsServices } from "../../shared/shopSells";
import { BellRing, CheckCircle2, ShoppingBag } from "lucide-react";
import { MONEY_SIGN } from "./moneySign";

const ASIDE: Record<string, string> = {
  install: "On iPhone or iPad, first add this page to your Home Screen (Share, then Add to Home Screen). Open the admin from that icon and turn alerts on here.",
  blocked: "Notifications are blocked for this site. Allow them in your browser's settings, then come back.",
  unsupported: "This browser can't show alerts. Open the admin in Chrome, Edge, Firefox or Safari.",
};

// The things a phone can be buzzed for (functions/phoneAlerts.js KINDS), in the order the card lists them.
const KINDS: [string, string][] = [
  ["orders", "New orders"],
  ["returns", "Returns and cancellations"],
  ["messages", "Messages from your website"],
  ["bookings", "Bookings"],
  ["stock", "Running low or sold out"],
  ["payments", "Payments that didn't go through"],
];

/** Settings › Emails › To you: a buzz on your own phone for the things that wait on you. Saves by itself. */
export function PhoneAlertsCard() {
  const [state, setState] = useState<AlertState | null>(null);
  const [here, setHere] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [support] = useState(alertSupport);
  const services = sellsServices(useShopSells());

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

  const mine = state?.devices.find((d) => d.id === here);
  const on = !!here && !!mine;
  const chosen = mine?.kinds ?? KINDS.map(([id]) => id);
  const choose = (kind: string, wanted: boolean) =>
    void run(() => phoneAlerts("choose", { id: here, kinds: wanted ? [...chosen, kind] : chosen.filter((k) => k !== kind) }), "Saved.");
  const others = state?.devices.filter((d) => d.id !== here) ?? [];
  return (
    <section className="es-card es-phone" aria-label="Order alerts on your phone">
      <p className="es-kicker">On your phone</p>
      <h3 className="es-phone-title">{on ? "You'll hear from your shop" : "Know the moment an order lands"}</h3>
      {/* The sample and the pitch are for before it is on; after, the card is the choices. */}
      {!on && (
        <>
          <div className="es-note-demo" aria-hidden>
            <span className="es-note-icon"><ShoppingBag size={18} /></span>
            <span><b>New order · {MONEY_SIGN}48.00</b><span>Pat Shopper · 1 item</span></span>
            <span className="es-note-when">now</span>
          </div>
          <p className="es-phone-words">A buzz on this phone or computer, even with the admin closed. Free, and each person turns on their own.</p>
        </>
      )}
      {failed ? (
        <p className="es-phone-words" role="status">Couldn't check alerts. <button type="button" className="od-link" onClick={load}>Try again</button></p>
      ) : !state ? (
        <p className="es-phone-words" role="status">Checking…</p>
      ) : !on && support !== "ready" ? (
        <p className="es-phone-aside" role="status">{ASIDE[support]}</p>
      ) : !on ? (
        <button type="button" className="es-phone-main" disabled={busy} onClick={() => void run(() => turnAlertsOn(state.publicKey), "Alerts are on for this device.")}>
          <BellRing size={17} aria-hidden /> {busy ? "Turning on…" : "Turn on alerts on this device"}
        </button>
      ) : (
        <>
          <p className="es-phone-on" role="status"><CheckCircle2 size={17} aria-hidden /> On for this device</p>
          <fieldset className="es-kinds-on">
            <legend>Buzz me for</legend>
            {KINDS.filter(([id]) => id !== "bookings" || services).map(([id, label]) => (
              <label key={id}>
                <input type="checkbox" checked={chosen.includes(id)} disabled={busy} onChange={(e) => choose(id, e.target.checked)} />
                {label}
              </label>
            ))}
          </fieldset>
          <div className="es-row">
            <button type="button" className="es-phone-main" disabled={busy} onClick={() => void run(() => phoneAlerts("test", { id: here }), "Test alert sent.")}>Send a test alert</button>
            <button type="button" className="es-phone-quiet" disabled={busy} onClick={() => void run(() => turnAlertsOff(here), "Alerts are off for this device.")}>Turn off</button>
          </div>
        </>
      )}
      {others.length > 0 && (
        <ul className="es-devices" aria-label="Other devices with alerts">
          {others.map((d) => (
            <li key={d.id}>
              <span><b>{d.label}</b><span>{d.email}</span></span>
              <button type="button" className="es-phone-quiet" disabled={busy} onClick={() => void run(() => turnAlertsOff(d.id), `Removed ${d.label}.`)}>Remove</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
