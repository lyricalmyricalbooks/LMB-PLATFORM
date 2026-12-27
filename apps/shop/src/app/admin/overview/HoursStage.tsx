import { useEffect, useRef, useState } from "react";
import type { BookingSettings, BookingService } from "../../../shared/bookingTimes";
import { LoadingState, SecondaryButton, TextField } from "../riso/components";
import { friendlyError } from "../studio/friendlyError";
import { HoursEditor } from "./HoursEditor";
import { hoursSentence, type DayWindows } from "./openerHours";
import { ShopWindow, StageFrame, useLookImage } from "./StageFrame";
import { StageError } from "./StageParts";
import { useStartWay } from "./startWay";
import { WizardActions } from "./WizardActions";

const TITLE = "When can people book?";
const PLACES = ["At my place", "At theirs", "Online"] as const;
type Place = (typeof PLACES)[number] | "Something else";

/** A service's own place as this page shows it: one of the three, or the owner's words. */
export function placeOf(location: string): { place: Place; words: string } {
  const said = location.trim();
  if (!said) return { place: "At my place", words: "" };
  if (said === "Online" || said === "At theirs") return { place: said, words: "" };
  const [first, ...rest] = said.split(", ");
  return first === "At my place" ? { place: "At my place", words: rest.join(", ") } : { place: "Something else", words: said };
}

/** What is kept on each service (pure). "At my place" carries its address, so a client reads where to go. */
export const locationOf = (place: Place, words: string): string =>
  (place === "Something else" ? words.trim() : place === "At my place" && words.trim() ? `At my place, ${words.trim()}` : place).slice(0, 160);

/**
 * When people can book, and where (new path to creating a shop, 23 December 2026). Saves the calendar's hours, puts the
 * place on every service that has none of its own, and turns online booking on. Calendar keeps breaks and days off.
 */
export function HoursStage({ address, onDone, onCalendar }: {
  /** The shop's own address, to start "At my place" from. */
  address?: string;
  onDone: () => Promise<void>;
  onCalendar: () => void;
}) {
  const image = useLookImage();
  const way = useStartWay();
  const [facts, setFacts] = useState<{ settings: BookingSettings; services: BookingService[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [hours, setHours] = useState<DayWindows[] | null>(null);
  const [place, setPlace] = useState<Place>("At my place");
  const [words, setWords] = useState("");
  const [placed, setPlaced] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const live = useRef(true);
  const load = () => {
    setFailed(false);
    import("../bookingsApi").then((m) => m.readBookingSetup()).then((f) => {
      if (!live.current) return;
      const said = placeOf(f.services.find((s) => s.location)?.location || "");
      setPlace(said.place);
      setWords(said.words || (said.place === "At my place" ? address || "" : ""));
      setFacts(f);
    }).catch(() => { if (live.current) setFailed(true); });
  };
  useEffect(() => { live.current = true; load(); return () => { live.current = false; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (failed) return <StageFrame title={TITLE}><p role="alert" className="rp-stage-error">Your calendar couldn't be read. Check your connection.</p><div style={{ marginTop: 16 }}><SecondaryButton onClick={load}>Try again</SecondaryButton></div><WizardActions /></StageFrame>;
  if (!facts) return <StageFrame title={TITLE}><LoadingState label="Opening your calendar…" /></StageFrame>;

  const week = hours ?? facts.settings.hours;
  const location = locationOf(place, words);
  // The services that move with this page: all that said the same as before, once the owner touches the place.
  const before = facts.services.find((s) => s.location)?.location || "";
  const services = facts.services.map((s) => (!s.location || (placed && s.location === before) ? { ...s, location } : s));

  const save = async () => {
    if (busy) return;
    setError("");
    if (!week.some((d) => d.length)) return setError("Pick at least one day.");
    if (week.some((d) => d.some((x) => x.start >= x.end))) return setError("Closing time must be after opening time.");
    if (place === "Something else" && !words.trim()) return setError("Say where it happens.");
    setBusy(true);
    try {
      const { bookingsAdmin } = await import("../bookingsApi");
      await bookingsAdmin("saveSettings", { settings: { ...facts.settings, hours: week } });
      for (const s of services) if (s.location !== facts.services.find((x) => x.id === s.id)!.location) await bookingsAdmin("saveService", { service: s });
      if (!facts.settings.live) await bookingsAdmin("setLive", { live: true });
      await onDone();
    } catch (e) {
      setError(friendlyError(e, "save your hours"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <StageFrame title={TITLE} sub="People are offered times inside these hours." preview={{
      body: <ShopWindow path="/book" {...(services.length ? { services } : {})} />,
      strip: { title: "What clients see", note: hoursSentence(week, false), image },
    }}>
      <form className="rp-stage-fields" noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <HoursEditor hours={facts.settings.hours} french={false} t={(en) => en} disabled={busy} onChange={(h) => { setHours(h); setError(""); }} />
        <fieldset className="rp-setup-choice">
          <legend>Where</legend>
          <div className="rp-stage-pills">
            {[...PLACES, "Something else" as const].map((p) => (
              <button key={p} type="button" className="rp-stage-pill" aria-pressed={place === p} disabled={busy}
                onClick={() => { setPlace(p); setPlaced(true); setWords(p === "At my place" ? address || "" : ""); setError(""); }}>{p}</button>
            ))}
          </div>
        </fieldset>
        {place === "At my place" && <TextField label="Address" value={words} maxLength={140} disabled={busy} autoComplete="street-address" placeholder="12 Main Street" onChange={(e) => { setWords(e.target.value); setPlaced(true); }} />}
        {place === "Something else" && <TextField label="Where is it?" value={words} maxLength={160} disabled={busy} placeholder="The park by the river" onChange={(e) => { setWords(e.target.value); setPlaced(true); }} />}
        <p className="rp-stage-links"><button type="button" className="rp-link-btn" disabled={busy} onClick={onCalendar}>Breaks, days off and different hours each day</button></p>
        {error && <StageError>{error}</StageError>}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
      <WizardActions primary={{ label: busy ? "Saving…" : way.on ? "Save my hours" : "Save", busy, onClick: () => void save() }} />
    </StageFrame>
  );
}
