// Bookings › Hours & rules › Points: what a visit earns today, and the way to the Points page, where the rules live
// (points/PointsPage.tsx). A shop that hasn't switched points on is sent to the switch.
import { TileTitle } from "./BookingSetupTops";
import { jumpWhenShown } from "./settingsLayout";
import { SecondaryButton } from "./riso/components";
import { cleanLoyalty } from "../../shared/loyalty";
import type { BookingSettings } from "../../shared/bookingTimes";
import { earnLine, headline } from "./points/pointsView";

export function LoyaltyTile({ form }: { form: BookingSettings }) {
  const s = cleanLoyalty(form.loyalty);
  return (
    <section className="bkg-tile" data-loyalty-tile>
      <TileTitle title="Points" />
      <div className="bkg-form">
        <p className="bkg-cal-text">{s.on ? `${headline(s)}. ${earnLine(s)}, the day after they come.` : "Give clients points when they come, and money off once they have enough."}</p>
        <div><SecondaryButton type="button" onClick={() => { window.location.hash = s.on ? "points" : "settings/general/offer"; if (!s.on) jumpWhenShown("gs-extras"); }}>{s.on ? "Open Points" : "Switch it on"}</SecondaryButton></div>
      </div>
    </section>
  );
}
