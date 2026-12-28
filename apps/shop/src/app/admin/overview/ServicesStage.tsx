import { useState } from "react";
import { shopCurrency } from "../../../lib/shopProfile";
import type { BookingService } from "../../../shared/bookingTimes";
import type { BringMarker } from "../bringShop";
import { LoadingState } from "../riso/components";
import { bookable, type BookingsFacts } from "../servicesSetup";
import { useShopWords } from "../shopWords";
import { friendlyError } from "../studio/friendlyError";
import { QuickFirstService } from "./QuickFirstService";
import { ShopWindow, StageFrame, useLookImage } from "./StageFrame";
import { StageError } from "./StageParts";
import { LATER_LABEL, WizardActions } from "./WizardActions";

const TITLE = "Your services";

/**
 * Get started, step 2 for a services shop (services plan, phase 1; setup pages redesign, 22 December 2026): what clients
 * can book. Calendar holds the services themselves; the first one is added here. It records itself where the products
 * step does (`bring`), always as `skipped`: nothing came over from another shop, so Your move so far (moveProgress.ts)
 * stays away. `bookings` is undefined while Home is still reading, and null when Bookings couldn't be read.
 */
export function ServicesStage({ bookings, onDone, onOpen, onBringAll, adding = false }: {
  bookings?: BookingsFacts | null;
  /** `made` is the service just added here, for the new way's "is in your shop" page. */
  onDone: (marker: BringMarker, made?: BookingService) => Promise<void>;
  /** Opens on adding a service, whatever is there already. */
  adding?: boolean;
  onOpen?: (tab: string) => void;
  onBringAll?: () => void;
}) {
  const w = useShopWords();
  const image = useLookImage();
  const [created, setCreated] = useState<BookingService>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const finish = async (made?: BookingService) => {
    if (busy) return;
    setBusy(true); setError("");
    try { await onDone({ at: new Date().toISOString(), skipped: true }, made); }
    catch (e) { setError(friendlyError(e, "save this step")); setBusy(false); }
  };

  if (bookings === undefined) return <StageFrame title={TITLE}><LoadingState label="Opening your calendar…" /></StageFrame>;
  const ready = [...bookable(bookings)];
  if (created && !ready.some((s) => s.id === created.id)) ready.push(created);
  const later = { label: LATER_LABEL, busy, onClick: () => void finish() };
  if (bookings && (!ready.length || (adding && !created))) {
    return <>
      <QuickFirstService onSaved={async (s) => { setCreated(s); await finish(s); }} onCalendar={() => onOpen?.("bookings")} later={later} onBringAll={onBringAll} />
      {error && <div style={{ marginTop: 16 }}><StageError>{error}</StageError></div>}
    </>;
  }
  const price = (s: BookingService) => (s.payment === "free" ? "Free" : `${shopCurrency()} ${(s.priceMinor / 100).toFixed(2)}`);
  return (
    <StageFrame title={ready.length ? TITLE : "Add your first service"}
      sub={w(ready.length ? "What people can book so far. You can add more any time." : "Your calendar couldn't be read just now. You can add a service there.")}
      preview={ready.length ? {
        caption: "What clients will see", body: <ShopWindow path="/book" services={ready} />,
        strip: { title: "What clients see", note: `${ready.length} ${ready.length === 1 ? "service" : "services"} to book`, image },
      } : null}>
      <div className="rp-stage-fields">
        {ready.length > 0 && (
          <ul className="rp-stage-card" data-services-ready="" aria-label="Your services so far">
            {ready.slice(0, 5).map((s) => (
              <li key={s.id} className="rp-stage-row"><span className="rp-stage-row-words"><strong>{s.name}</strong><small>{s.minutes} min</small></span><b>{price(s)}</b></li>
            ))}
            {ready.length > 5 && <li className="rp-stage-row"><span className="rp-stage-row-words">and {ready.length - 5} more</span></li>}
          </ul>
        )}
        {ready.length > 0 && <div className="rp-stage-pills"><button type="button" className="rp-stage-pill" disabled={busy} onClick={() => onOpen?.("bookings")}>Add another in Calendar</button>{onBringAll && <button type="button" className="rp-stage-pill" disabled={busy} onClick={onBringAll}>Bring your old site over</button>}</div>}
        {error && <StageError>{error}</StageError>}
      </div>
      <WizardActions
        primary={ready.length > 0 ? { label: busy ? "Saving…" : "Done", disabled: busy, onClick: () => void finish() } : { label: "Open Calendar", disabled: busy, onClick: () => onOpen?.("bookings") }}
        later={ready.length > 0 ? null : later} />
    </StageFrame>
  );
}
