import { useRef, useState } from "react";
import { shopCurrency } from "../../../lib/shopProfile";
import { cleanService, type BookingService } from "../../../shared/bookingTimes";
import { PrimaryButton, SecondaryButton } from "../riso/components";

function amount(value: string) {
  const match = /^(\d{1,5})(?:[.,](\d{1,2}))?$/.exec(value.trim());
  return match ? Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0")) : NaN;
}

export function QuickFirstService({ onSaved, onCalendar }: {
  onSaved?: (service: BookingService) => void;
  onCalendar: () => void;
}) {
  const [fr, setFr] = useState(() => typeof document !== "undefined" && /^fr/i.test(document.documentElement.lang || navigator.language));
  const t = (en: string, french: string) => fr ? french : en;
  const [name, setName] = useState("");
  const [minutes, setMinutes] = useState("60");
  const [price, setPrice] = useState("");
  const [deposit, setDeposit] = useState("");
  const [payment, setPayment] = useState<BookingService["payment"]>("atShop");
  const [location, setLocation] = useState("");
  const [saved, setSaved] = useState<BookingService>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const attempt = useRef("");
  const currency = shopCurrency();
  const add = async () => {
    if (pending.current) return;
    setError("");
    if (!name.trim()) return setError(t("Enter a service name.", "Indiquez le nom du service."));
    if (!/^\d+$/.test(minutes) || +minutes < 5 || +minutes > 480)
      return setError(t("Enter 5 to 480 minutes.", "Indiquez une durée de 5 à 480 minutes."));
    const priceMinor = payment === "free" ? 0 : amount(price);
    if (payment !== "free" && !(priceMinor >= 50 && priceMinor <= 1000000))
      return setError(t("Enter a price from 0.50 to 10,000.", "Indiquez un prix entre 0,50 et 10 000."));
    const depositMinor = payment === "deposit" ? amount(deposit) : 0;
    if (payment === "deposit" && !(depositMinor >= 50 && depositMinor < priceMinor))
      return setError(t("The deposit must be at least 0.50 and less than the total price.", "L’acompte doit être d’au moins 0,50 et inférieur au prix total."));
    pending.current = true;
    setBusy(true);
    try {
      const { bookingsAdmin, readBookingSetup } = await import("../bookingsApi");
      const facts = await readBookingSetup();
      const previous = facts.services.find(s => s.id === attempt.current);
      if (previous) {
        setSaved(previous);
        onSaved?.(previous);
        return;
      }
      if (facts.services.some(s => s.name.trim().toLowerCase() === name.trim().toLowerCase())) {
        setError(t("That name already exists. Review it in Calendar.", "Ce nom existe déjà. Vérifiez le calendrier."));
        return;
      }
      attempt.current ||= crypto.randomUUID();
      const service = cleanService({ name: name.trim(), minutes: Number(minutes), location, payment, priceMinor, depositMinor,
        active: true, order: Math.min(999, facts.services.reduce((max, s) => Math.max(max, s.order || 0), 0) + 1) }, attempt.current);
      if ("problem" in service) {
        setError(t(service.problem, "Vérifiez la durée, le prix et l’acompte."));
        return;
      }
      const result = await bookingsAdmin<{ ok: boolean; service: BookingService }>("saveService", { service });
      if (!result.ok || result.service?.id !== attempt.current) throw new Error("unconfirmed");
      setSaved(result.service);
      onSaved?.(result.service);
    } catch {
      setError(t("Couldn’t confirm the save. Retry to check your calendar first.", "Enregistrement non confirmé. Réessayez pour vérifier le calendrier."));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  const field = { display: "grid", gap: 4, minWidth: 0 };
  return <details open={saved ? true : undefined} style={{ marginBlock: 12, padding: 16, background: "var(--rp-primary-tint)", borderRadius: "var(--rp-radius, 12px)" }}>
    <summary style={{ cursor: "pointer", fontWeight: 700 }}>{t("Add a service here", "Ajouter un service ici")}</summary>
    {saved ? <p role="status">{t("Saved in Calendar", "Enregistré dans le calendrier")} · {saved.name} · {saved.minutes} min</p> :
      <fieldset disabled={busy} style={{ border: 0, margin: "12px 0", padding: 0, minWidth: 0, display: "grid", gap: 12 }}>
        <button type="button" className="rp-link-btn" style={{ justifySelf: "end" }} onClick={() => setFr(!fr)}>{fr ? "English" : "Français"}</button>
        <label style={field}>{t("Service name", "Nom du service")}<input className="rp-input" maxLength={80} value={name} onChange={e => setName(e.target.value)} /></label>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%, 12rem),1fr))", gap: 12 }}>
          <label style={field}>{t("Minutes", "Durée en minutes")}<input className="rp-input" type="number" min={5} max={480} value={minutes} onChange={e => setMinutes(e.target.value)} /></label>
          <label style={field}>{t("Payment", "Paiement")}
            <select className="rp-input" value={payment} onChange={e => setPayment(e.target.value as BookingService["payment"])}>
              <option value="atShop">{t("In person", "Sur place")}</option>
              <option value="free">{t("Free", "Gratuit")}</option>
              <option value="deposit">{t("Deposit", "Acompte")}</option>
              <option value="full">{t("In full at booking", "En entier à la réservation")}</option>
            </select>
          </label>
          {payment !== "free" && <label style={field}>{t("Total price", "Prix total")} ({currency})<input className="rp-input" inputMode="decimal" value={price} onChange={e => setPrice(e.target.value)} /></label>}
          {payment === "deposit" && <label style={field}>{t("Deposit", "Acompte")} ({currency})<input className="rp-input" inputMode="decimal" value={deposit} onChange={e => setDeposit(e.target.value)} /></label>}
        </div>
        <label style={field}>{t("Location (optional)", "Lieu (facultatif)")}<input className="rp-input" maxLength={160} value={location} onChange={e => setLocation(e.target.value)} /></label>
        <span className="rp-hint">{t("Saves an active service. If online booking is already live, clients may see it immediately. Set hours and staff in Calendar.", "Le service sera actif et visible si la réservation en ligne est ouverte. Configurez les heures et le personnel dans le calendrier.")}</span>
        {error && <p role="alert">{error}</p>}
        <div><PrimaryButton disabled={busy} onClick={() => void add()}>{busy ? t("Saving…", "Enregistrement…") : t("Save service", "Enregistrer le service")}</PrimaryButton></div>
      </fieldset>}
    <SecondaryButton size="sm" disabled={busy} onClick={onCalendar}>{t("Manage schedule", "Gérer l’horaire")}</SecondaryButton>
  </details>;
}
