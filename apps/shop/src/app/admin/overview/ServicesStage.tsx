import { QuickFirstService } from "./QuickFirstService";
import type { BookingService } from "../../../shared/bookingTimes";
import { useState } from "react";
import type { BringMarker } from "../bringShop";
import { bookable, type BookingsFacts } from "../servicesSetup";
import { friendlyError } from "../studio/friendlyError";
import { LoadingState, SecondaryButton, SectionCard } from "../riso/components";
import { LATER_LABEL, WizardActions } from "./WizardActions";
import { useShopWords } from "../shopWords";

/**
 * Get started, step 2 for a services shop (services plan, phase 1): what clients can book. Calendar holds the services
 * themselves, so this step sends the owner there and, once one is saved, lists them and moves on. It records itself where
 * the products step does (`bring`), always as `skipped`: nothing came over from another shop, so Your move so far
 * (moveProgress.ts) stays away.
 * `bookings` is undefined while Home is still reading, and null when Bookings couldn't be read.
 */
export function ServicesStage({ bookings, onDone, onOpen }: {
  bookings?: BookingsFacts | null;
  onDone: (marker: BringMarker) => Promise<void>;
  onOpen?: (tab: string) => void;
}) {
  const [created, setCreated] = useState<BookingService>();
  const w = useShopWords();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const finish = async () => {
    if (busy) return;
    setBusy(true); setError("");
    try { await onDone({ at: new Date().toISOString(), skipped: true }); }
    catch (e) { setError(friendlyError(e, "your shop")); setBusy(false); }
  };

  if (bookings === undefined) {
    return <SectionCard title="Your services" collapsible={false}><LoadingState label="Opening your calendar…" /></SectionCard>;
  }
  const ready = bookable(bookings);
  if (created && !ready.some(s => s.id === created.id)) ready.push(created);
  const later = { label: LATER_LABEL, busy, onClick: () => void finish() };
  const quick = !!bookings && ready.length === 0;
  return (
    <SectionCard title="Your services" description={w("Add what clients can book: a name, how long it takes and a price. You can add more any time.")} collapsible={false}>
      {quick && <QuickFirstService onSaved={setCreated} onCalendar={() => onOpen?.("bookings")} later={later} />}
      {ready.length > 0 && (
        <ul data-services-ready aria-label="Your services so far" style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
          {ready.slice(0, 5).map(s => (
            <li key={s.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "10px 14px", background: "var(--rp-primary-tint)", borderRadius: "var(--rp-radius, 0)" }}>
              <strong>{s.name}</strong>
              <span className="rp-mono">{s.minutes} min</span>
            </li>
          ))}
          {ready.length > 5 && <li className="rp-hint">and {ready.length - 5} more</li>}
        </ul>
      )}
      {error && <p role="alert" className="rp-hint" style={{ margin: "12px 0 0", color: "var(--rp-danger)" }}>{error}</p>}
      {ready.length > 0 && (
        <div style={{ marginTop: 16 }}><SecondaryButton disabled={busy} onClick={() => onOpen?.("bookings")}>Add another in Calendar</SecondaryButton></div>
      )}
      {/* One main button: the form's own Save while it is up, Calendar when bookings couldn't be read, then Continue. */}
      {!quick && (
        <WizardActions
          primary={ready.length > 0 ? { label: busy ? "Saving…" : "Continue", disabled: busy, onClick: () => void finish() } : { label: "Add your first service", disabled: busy, onClick: () => onOpen?.("bookings") }}
          later={ready.length > 0 ? null : later}
        />
      )}
    </SectionCard>
  );
}
