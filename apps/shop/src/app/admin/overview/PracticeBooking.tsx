import { useMemo, useState } from "react";
import { shopCurrency } from "../../../lib/shopProfile";
import { shopTimeZone } from "../../../shared/shopTimeZone";
import {
  activeLocations, addDays, bookingWindow, booksByPerson, courseStarts, dayOf, depositOf,
  forPerson, freeTimes, serviceAtLocation, settingsForLocation, staffFor, withLength,
} from "../../../shared/bookingTimes";
import { bookable, type BookingsFacts } from "../servicesSetup";
import { SecondaryButton, StatusBadge } from "../riso/components";

type Picks = { service?: string; location?: string; staff?: string; length?: string; day?: string; start?: number };
type Words = (en: string, fr: string) => string;

// Calculate against the saved schedule only. Never request client records, hold a slot or call checkout.
export function rehearsal(facts: BookingsFacts, picks: Picks, zone: string, nowMs: number) {
  const services = bookable(facts);
  const base = services.find(s => s.id === picks.service) ?? services[0];
  if (!base) return null;
  const locations = activeLocations(facts.settings).filter(l => serviceAtLocation(base, l.id));
  const location = locations.find(l => l.id === picks.location) ?? locations[0];
  const settings = settingsForLocation(facts.settings, location?.id);
  const staff = staffFor(settings, base.id);
  const person = staff.find(p => p.id === picks.staff) ?? staff[0];
  const lengths = (base.lengths?.length ?? 0) >= 2 ? base.lengths! : [];
  const length = lengths.find(l => l.id === picks.length) ?? lengths[0];
  const sized = withLength(base, length?.id);
  const service = forPerson("service" in sized ? sized.service : base, settings, person?.id);
  const { earliest, lastDay } = bookingWindow(settings, zone, nowMs);
  const course = courseStarts(service, zone);
  const missingStaff = booksByPerson(settings) && !person;
  const missingLocation = activeLocations(facts.settings).length > 0 && !location;
  const first = dayOf(nowMs, zone);
  const slots = (day: string) => {
    if (missingStaff || missingLocation || day < first || day > lastDay) return [];
    if (course.length) return course[0] >= earliest && dayOf(course[0], zone) === day ? [course[0]] : [];
    return freeTimes({ service, settings, busy: [], day, zone, nowMs, staffId: person?.id });
  };
  let day = picks.day || (course.length ? dayOf(course[0], zone) : dayOf(earliest, zone));
  let times = slots(day);
  if (!picks.day && !course.length && !missingStaff && !missingLocation) {
    // Bound the initial search. Owners can also go straight to any date in the booking window.
    for (let i = 1; !times.length && day < lastDay && i < 14; i++) {
      day = addDays(day, 1);
      times = slots(day);
    }
  }
  const start = times.find(t => t === picks.start) ?? times[0];
  const due = service.payment === "full" ? service.priceMinor : depositOf(service);
  return { services, service, locations, location, staff, person, lengths, length, course, missingStaff,
    missingLocation, first, lastDay, day, times, start, due };
}

export function PracticeBooking({ onEdit, t, locale }: { onEdit: () => void; t: Words; locale: string }) {
  const [data, setData] = useState<{ facts: BookingsFacts; now: number }>();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [picks, setPicks] = useState<Picks>({});
  const [stage, setStage] = useState<"select" | "confirmed" | "cancelled">("select");
  const zone = shopTimeZone();
  const plan = useMemo(() => data && rehearsal(data.facts, picks, zone, data.now), [data, picks, zone]);
  async function load() {
    setLoading(true);
    setFailed(false);
    try {
      const { readBookingSetup } = await import("../bookingsApi");
      const facts = await readBookingSetup();
      setData({ facts, now: Date.now() });
      setPicks({});
      setStage("select");
    } catch { setFailed(true); }
    finally { setLoading(false); }
  }
  const field = { display: "grid", gap: 4, minWidth: 0 };
  const money = (minor: number) => new Intl.NumberFormat(locale, { style: "currency", currency: shopCurrency(), currencyDisplay: "code" }).format(minor / 100);
  const time = (ms: number) => new Date(ms).toLocaleTimeString(locale, { timeZone: zone, hour: "numeric", minute: "2-digit" });
  const date = (ms: number) => new Date(ms).toLocaleDateString(locale, { timeZone: zone, dateStyle: "medium" });
  const select = (label: string, values: { id: string; name: string }[], value: string, change: (id: string) => void) =>
    <label style={field}>{label}<select className="rp-input" value={value} onChange={e => change(e.target.value)}>
      {values.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
    </select></label>;
  const editing = stage === "select";
  return <section style={{ display: "grid", gap: 12 }} aria-label={t("Practice booking", "Réservation d’essai")}>
    <strong>{t("Practice booking", "Réservation d’essai")}</strong>
    <p className="rp-hint" style={{ margin: 0 }}>{t(
      "Try your saved hours and prices on an empty calendar. No time is reserved, no email is sent and no payment is taken.",
      "Essayez vos horaires et tarifs sur un calendrier vide. Aucun créneau réservé, aucun courriel envoyé et aucun paiement prélevé."
    )}</p>
    {editing && <div className="rp-card-actions">
      <SecondaryButton size="sm" disabled={loading} onClick={() => void load()}>
        {loading ? t("Loading…", "Chargement…") : data || failed ? t("Reload schedule", "Recharger l’horaire") : t("Try a booking", "Essayer une réservation")}
      </SecondaryButton>
      <button type="button" className="rp-link-btn" onClick={onEdit}>{t("Edit services and hours", "Modifier les services et les heures")}</button>
    </div>}
    {failed && <p role="alert">{t("Couldn’t load your schedule. Please retry.", "Impossible de charger votre horaire. Réessayez.")}</p>}
    {!loading && !failed && data && !plan && <p role="status">{t("Add an active service to begin.", "Ajoutez un service actif pour commencer.")}</p>}
    {!loading && !failed && plan && <>
      {editing && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%, 13rem),1fr))", gap: 12 }}>
        {select(t("Service", "Service"), plan.services, plan.service.id, service => setPicks({ service }))}
        {plan.location && select(t("Location", "Lieu"), plan.locations, plan.location.id, location => setPicks({ service: plan.service.id, location }))}
        {plan.person && select(t("Team member", "Membre de l’équipe"), plan.staff, plan.person.id, staff => setPicks({ ...picks, staff, day: undefined, start: undefined }))}
        {plan.length && select(t("Duration", "Durée"), plan.lengths.map(l => ({ ...l, name: (l.name || "") + " " + l.minutes + " min" })), plan.length.id,
          length => setPicks({ ...picks, length, day: undefined, start: undefined }))}
        {!plan.course.length && <label style={field}>{t("Date", "Date")}<input type="date" className="rp-input" min={plan.first} max={plan.lastDay} value={plan.day}
          onChange={e => setPicks({ ...picks, day: e.target.value, start: undefined })} /></label>}
        {!!plan.times.length && !plan.course.length && select(t("Start time", "Heure de début"), plan.times.map(ms => ({ id: String(ms), name: time(ms) })), String(plan.start),
          start => setPicks({ ...picks, start: Number(start) }))}
      </div>}
      <div aria-live="polite" style={{ display: "grid", gap: 6 }}>
        {!editing && <StatusBadge tone="info">{stage === "cancelled" ? t("Practice booking cancelled", "Réservation d’essai annulée") : t("Practice booking confirmed", "Réservation d’essai confirmée")}</StatusBadge>}
        {plan.start === undefined ? <span>{plan.missingStaff ? t("Assign someone to this service.", "Affectez une personne à ce service.")
          : plan.missingLocation ? t("Choose an active location for this service.", "Associez un lieu actif à ce service.")
          : plan.course.length ? t("Review the course dates and booking window.", "Vérifiez les dates du cours et la période de réservation.")
          : t("No times on this date. Choose another date or review your hours.", "Aucun créneau ce jour-là. Changez de date ou vérifiez vos heures.")}</span>
          : <>
            <strong>{[plan.service.name, plan.person?.name, plan.location?.name || plan.service.location].filter(Boolean).join(" · ")}</strong>
            <span>{date(plan.start)} · {time(plan.start)} – {time(plan.start + plan.service.minutes * 60000)} · {zone}</span>
            {plan.course.length > 1 && <span>{plan.course.slice(1).map(ms => date(ms) + " " + time(ms)).join(" · ")}</span>}
            <span>{t("Service price", "Prix du service")} · {money(plan.service.priceMinor)}</span>
            <span>{t("At booking", "À la réservation")} · {money(plan.due)} · {t("Balance", "Solde")} · {money(plan.service.priceMinor - plan.due)}</span>
          </>}
      </div>
      <div className="rp-card-actions">
        {editing && plan.start !== undefined && <SecondaryButton onClick={() => setStage("confirmed")}>{t("Simulate booking", "Simuler la réservation")}</SecondaryButton>}
        {stage === "confirmed" && <SecondaryButton onClick={() => setStage("cancelled")}>{t("Cancel practice booking", "Annuler la réservation d’essai")}</SecondaryButton>}
        {!editing && <SecondaryButton onClick={() => setStage("select")}>{stage === "confirmed" ? t("Change time", "Changer l’heure") : t("Try again", "Réessayer")}</SecondaryButton>}
      </div>
    </>}
  </section>;
}
