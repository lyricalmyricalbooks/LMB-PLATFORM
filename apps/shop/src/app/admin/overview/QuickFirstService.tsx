import { useEffect, useId, useRef, useState } from "react";
import { shopCurrency } from "../../../lib/shopProfile";
import { HOME_SIGN } from "../moneySign";
import { cleanService, type BookingService, type BookingSettings } from "../../../shared/bookingTimes";
import { uploadBookPhoto } from "../bookPhotoUpload";
import { SelectField, TextField } from "../riso/components";
import { HoursEditor } from "./HoursEditor";
import { hoursSentence, type DayWindows } from "./openerHours";
import { useOpenerFrench } from "./openerShop";
import { ShopWindow, StageFrame, useLookImage } from "./StageFrame";
import { StageError, StagePhoto, StageSwitch } from "./StageParts";
import { keepPhoto, keptPhoto, readDraft, useKeptDraft } from "./startDrafts";
import { useStartWay } from "./startWay";
import { WizardActions, type WizardAction } from "./WizardActions";
import { settleCommas } from "../typedAmount";

function amount(value: string) {
  const match = /^(\d{1,5})(?:\.(\d{1,2}))?$/.exec(settleCommas(value.trim().replace(/^\$\s*/, "")));
  return match ? Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0")) : NaN;
}

const LENGTHS = [15, 30, 45, 60, 75, 90, 120];
type Payment = BookingService["payment"];
type Kept = { name?: string; length?: string; ownLength?: string; price?: string; photo?: boolean; payment?: Payment; deposit?: string; location?: string };

/**
 * The opener's first service (setup pages redesign, 22 December 2026): a photo, a name, a length and a price, on the
 * shop's own booking page as they type. Saved straight into the calendar, with online booking turned on unless the owner
 * turns it off here.
 */
export function QuickFirstService({ onSaved, onCalendar, later, onBringAll }: {
  onSaved?: (service: BookingService) => void | Promise<void>;
  onCalendar: () => void;
  /** The opener's "Do this later", drawn beside the save button in its footer. */
  later?: WizardAction | null;
  /** Opens the way to bring an old site or client list over. */
  onBringAll?: () => void;
}) {
  const [fr, toggle, t] = useOpenerFrench();
  const image = useLookImage();
  const priceId = useId(), depositId = useId();
  // The new way to start: a name, a length and a price, kept while they are half typed; a photo is one press further.
  const way = useStartWay();
  const [was] = useState(() => (way.on ? readDraft<Kept>("service") : null));
  const [name, setName] = useState(was?.name ?? "");
  const [length, setLength] = useState(was?.length ?? "60");
  const [ownLength, setOwnLength] = useState(was?.ownLength ?? "");
  const [price, setPrice] = useState(was?.price ?? "");
  const [photoOpen, setPhotoOpen] = useState(!way.on || !!was?.photo);
  const [deposit, setDeposit] = useState(was?.deposit ?? "");
  const [payment, setPayment] = useState<Payment>(was?.payment ?? "atShop");
  const [location, setLocation] = useState(was?.location ?? "");
  const [more, setMore] = useState(!!was?.payment);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState("");
  const [settings, setSettings] = useState<BookingSettings | null>(null);
  const [online, setOnline] = useState(true);
  // The hours typed here; null keeps what Calendar has.
  const [hours, setHours] = useState<DayWindows[] | null>(null);
  const [hoursOpen, setHoursOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const attempt = useRef("");
  const uploaded = useRef<{ file: File; url: string } | null>(null);
  const currency = shopCurrency();
  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);
  const pick = (f: File) => { setPhoto(f); setPhotoUrl(URL.createObjectURL(f)); if (way.on) void keepPhoto("service", f); };
  useEffect(() => {
    if (!was?.photo) return;
    let on = true;
    void keptPhoto("service").then((f) => { if (on && f) { setPhoto(f); setPhotoUrl(URL.createObjectURL(f)); } });
    return () => { on = false; };
  }, [was]);
  const [kept, drop] = useKeptDraft("service", name.trim() || price.trim() || photo ? { name, length, ownLength, price, ...(more ? { payment, deposit, location } : {}), ...(photo ? { photo: true } : {}) } : null, way.on);
  useEffect(() => {
    let live = true;
    // Only the hours line reads this: a calendar that can't be read still takes the service, and says so when it can't.
    import("../bookingsApi").then((m) => m.readBookingSetup()).then((f) => { if (live && f.settings) setSettings(f.settings); }).catch(() => {});
    return () => { live = false; };
  }, []);

  const minutes = length === "other" ? ownLength : length;
  const priceMinor = payment === "free" ? 0 : amount(price);
  const week = hours ?? settings?.hours ?? null;

  /** The switch and the hours, once the service is in. A miss here is a row on the last page, never a lost service. */
  const finishCalendar = async (facts: { settings?: BookingSettings }) => {
    const { bookingsAdmin } = await import("../bookingsApi");
    if (hours && facts.settings) await bookingsAdmin("saveSettings", { settings: { ...facts.settings, hours } });
    if (facts.settings && facts.settings.live !== online) await bookingsAdmin("setLive", { live: online });
  };

  const add = async () => {
    if (pending.current) return;
    setError("");
    if (!name.trim()) return setError(t("Enter a service name.", "Indiquez le nom du service."));
    if (!/^\d+$/.test(minutes) || +minutes < 5 || +minutes > 480)
      return setError(t("Enter 5 to 480 minutes.", "Indiquez une durée de 5 à 480 minutes."));
    if (payment !== "free" && !(priceMinor >= 50 && priceMinor <= 1000000))
      return setError(t("Enter a price from 0.50 to 10,000.", "Indiquez un prix entre 0,50 et 10 000."));
    const depositMinor = payment === "deposit" ? amount(deposit) : 0;
    if (payment === "deposit" && !(depositMinor >= 50 && depositMinor < priceMinor))
      return setError(t("The deposit must be at least 0.50 and less than the total price.", "L’acompte doit être d’au moins 0,50 et inférieur au prix total."));
    if (hours && hours.some((d) => d.some((x) => x.start >= x.end)))
      return setError(t("Closing time must be after opening time.", "L’heure de fermeture doit suivre l’heure d’ouverture."));
    if (hours && !hours.some((d) => d.length)) return setError(t("Pick at least one day.", "Choisissez au moins un jour."));
    pending.current = true;
    setBusy(true);
    try {
      const { bookingsAdmin, readBookingSetup } = await import("../bookingsApi");
      const facts = await readBookingSetup();
      let made = facts.services.find((s) => s.id === attempt.current);
      if (!made) {
        if (facts.services.some((s) => s.name.trim().toLowerCase() === name.trim().toLowerCase())) {
          setError(t("That name already exists. Review it in Calendar.", "Ce nom existe déjà. Vérifiez le calendrier."));
          return;
        }
        attempt.current ||= crypto.randomUUID();
        if (photo && uploaded.current?.file !== photo) uploaded.current = { file: photo, url: (await uploadBookPhoto(photo)).url };
        const service = cleanService({ name: name.trim(), minutes: Number(minutes), location, payment, priceMinor, depositMinor,
          ...(photo && uploaded.current ? { photo: uploaded.current.url } : {}),
          active: true, order: Math.min(999, facts.services.reduce((max, s) => Math.max(max, s.order || 0), 0) + 1) }, attempt.current);
        if ("problem" in service) {
          setError(t(service.problem, "Vérifiez la durée, le prix et l’acompte."));
          return;
        }
        const result = await bookingsAdmin<{ ok: boolean; service: BookingService }>("saveService", { service });
        if (!result.ok || result.service?.id !== attempt.current) throw new Error("unconfirmed");
        made = result.service;
      }
      // The new way asks for the hours on their own page, which also turns booking on.
      if (!way.on) await finishCalendar(facts).catch(() => {});
      drop();
      await onSaved?.(made);
    } catch {
      setError(t("Couldn’t confirm the save. Retry to check your calendar first.", "Enregistrement non confirmé. Réessayez pour vérifier le calendrier."));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  const shownPrice = payment === "free" ? t("Free", "Gratuit") : priceMinor > 0 ? `${HOME_SIGN}${(priceMinor / 100).toFixed(2)}` : "";
  const draft = { id: "preview", name: name.trim() || t("Your first service", "Votre premier service"), minutes: Number(minutes) || 60, active: true, order: 1, location,
    payment, priceMinor: priceMinor > 0 ? priceMinor : 0, depositMinor: 0, ...(photoUrl ? { photo: photoUrl } : {}) };
  const started = !!(name.trim() || photoUrl || priceMinor > 0);

  return (
    <StageFrame title={way.on ? t("Add a service", "Ajouter un service") : t("Add your first service", "Ajoutez votre premier service")}
      sub={way.on ? t("A name, a length and a price are enough to start.", "Un nom, une durée et un prix suffisent pour commencer.") : t("What people can book, how long it takes and what it costs.", "Ce que l’on peut réserver, la durée et le prix.")} preview={{
      caption: t("What clients will see", "Ce que verra votre clientèle"),
      body: started ? <ShopWindow path="/book" services={[draft]} /> : <ShopWindow path="/book" />,
      strip: { title: t("What clients see", "Ce que voit la clientèle"), note: name.trim() ? [name.trim(), `${minutes || 60} min`, shownPrice].filter(Boolean).join(", ") : t("Fills in as you type", "Se remplit à mesure"), image: photoUrl || image },
    }}>
      <form className="rp-stage-fields" noValidate lang={fr ? "fr-CA" : undefined} onSubmit={(e) => { e.preventDefault(); void add(); }}>
        {photoOpen && <StagePhoto file={photo} url={photoUrl} disabled={busy} empty={t("Add a photo", "Ajouter une photo")} note={t("Your work, or you at work", "Votre travail, ou vous à l’œuvre")} change={t("Change photo", "Changer la photo")}
          onPick={pick} />}
        <div data-start-part="name"><TextField label={t("Name", "Nom")} value={name} maxLength={80} disabled={busy} placeholder={t("Cut and finish", "Coupe et mise en plis")} onChange={(e) => setName(e.target.value)} /></div>
        <div className="rp-stage-cols" data-start-part="price">
          <SelectField label={t("Length", "Durée")} value={length} disabled={busy} onChange={(e) => setLength(e.target.value)}>
            {LENGTHS.map((m) => <option key={m} value={m}>{m < 60 || m % 60 ? `${m} minutes` : `${m / 60} ${m === 60 ? t("hour", "heure") : t("hours", "heures")}`}</option>)}
            <option value="other">{t("Something else", "Autre durée")}</option>
          </SelectField>
          {payment !== "free" && <div className="rp-field">
            <label className="rp-label" htmlFor={priceId}>{t("Price", "Prix")}</label>
            <div className="rp-stage-inset"><input id={priceId} className="rp-input" inputMode="decimal" placeholder="60.00" value={price} disabled={busy} onChange={(e) => setPrice(e.target.value)} /><em>{currency}</em></div>
          </div>}
        </div>
        {length === "other" && <TextField label={t("Length in minutes", "Durée en minutes")} inputMode="numeric" value={ownLength} disabled={busy} placeholder="50" onChange={(e) => setOwnLength(e.target.value)} />}
        {more && <>
          <div className="rp-stage-cols">
            <SelectField label={t("When people pay", "Paiement")} value={payment} disabled={busy} onChange={(e) => setPayment(e.target.value as Payment)}>
              <option value="atShop">{t("In person", "Sur place")}</option>
              <option value="deposit">{t("Deposit when booking", "Acompte à la réservation")}</option>
              <option value="full">{t("In full when booking", "En entier à la réservation")}</option>
              <option value="free">{t("It’s free", "Gratuit")}</option>
            </SelectField>
            {payment === "deposit" && <div className="rp-field">
              <label className="rp-label" htmlFor={depositId}>{t("Deposit", "Acompte")}</label>
              <div className="rp-stage-inset"><input id={depositId} className="rp-input" inputMode="decimal" value={deposit} disabled={busy} onChange={(e) => setDeposit(e.target.value)} /><em>{currency}</em></div>
            </div>}
          </div>
          <TextField label={t("Where it happens (optional)", "Lieu (facultatif)")} value={location} maxLength={160} disabled={busy} onChange={(e) => setLocation(e.target.value)} />
        </>}
        {!way.on && <div className="rp-stage-card">
          <StageSwitch title={t("People can book online", "Réservation en ligne")} checked={online} disabled={busy} onChange={setOnline}
            note={week ? hoursSentence(week, fr) : t("In the hours you set in Calendar.", "Selon les heures du calendrier.")}
            action={week && !hoursOpen ? <button type="button" className="rp-link-btn" disabled={busy} onClick={() => setHoursOpen(true)}>{t("Change", "Modifier")}</button> : null} />
          {week && hoursOpen && <HoursEditor hours={week} french={fr} t={t} disabled={busy} onChange={setHours} />}
        </div>}
        <p className="rp-stage-links">
          {!photoOpen && <button type="button" className="rp-link-btn" disabled={busy} onClick={() => setPhotoOpen(true)}>{t("Add a photo", "Ajouter une photo")}</button>}
          {!more && <button type="button" className="rp-link-btn" disabled={busy} onClick={() => setMore(true)}>{t("Take payment when they book", "Paiement à la réservation")}</button>}
          <button type="button" className="rp-link-btn" disabled={busy} onClick={onCalendar} hidden={way.on}>{t("Add it in Calendar instead", "L’ajouter plutôt dans le calendrier")}</button>
          {onBringAll && <button type="button" className="rp-link-btn" disabled={busy} onClick={onBringAll}>{way.on ? t("Bring a list of services", "Importer une liste de services") : t("Bring your old site over", "Transférer votre ancien site")}</button>}
          <button type="button" className="rp-link-btn" lang={fr ? "en" : "fr-CA"} onClick={toggle}>{fr ? "English" : "Français"}</button>
        </p>
        {error && <StageError>{error}</StageError>}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
      <WizardActions kept={kept} primary={{ label: busy ? t("Saving…", "Enregistrement…") : way.on ? t("Put it in my shop", "Mettre dans ma boutique") : t("Save", "Enregistrer"), busy, onClick: () => void add() }}
        later={later ? { ...later, label: t(later.label, "Plus tard"), disabled: later.disabled || busy } : undefined} />
    </StageFrame>
  );
}
