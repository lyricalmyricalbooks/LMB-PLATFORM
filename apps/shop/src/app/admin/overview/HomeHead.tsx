// Home's greeting: always first on the page, with the day's date under it. What the day holds is the big tile's to say.
import type { ReactNode } from "react";
import { SHOP_TZ } from "../../lib/shopDay";
import { dateFormat } from "../../../shared/dateFormats";
import { greeting } from "./homeFigures";

export function HomeHead({ ownerName, actions }: {
  /** The signed-in person's name. */
  ownerName: string;
  /** The "+ New" button (HomeQuickActions). */
  actions?: ReactNode;
}) {
  const now = Date.now();
  return (
    <header className="rp-home-head">
      <div>
        <h1 className="rp-home-title">{greeting(ownerName, now)}</h1>
        <p className="rp-home-sub">{dateFormat(undefined, { timeZone: SHOP_TZ, weekday: "long", day: "numeric", month: "long" }).format(now)}</p>
      </div>
      {actions}
    </header>
  );
}
