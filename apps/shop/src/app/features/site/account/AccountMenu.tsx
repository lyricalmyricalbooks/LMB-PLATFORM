import { Link, useLocation } from "react-router";
import { useBookingsLive } from "../bookingsLive";
import { useMembershipsLive } from "../membershipLive";
import { getCopy } from "../storeCopy";
import { regionProps } from "../storefrontRegions";
import { ACCOUNT_PATHS, accountView } from "./accountRules";

/** The account's menu: down the side on a computer, a row that scrolls on a phone. Parts the shop doesn't run stay out. */
export function AccountMenu({ design, onSignOut }: { design: any; onSignOut: () => void }) {
  const { view } = accountView(useLocation().pathname);
  const bookings = useBookingsLive();
  const membership = useMembershipsLive();
  const items: [string, string, boolean][] = [
    [ACCOUNT_PATHS.home, "accountOrdersMenu", ["home", "orders", "order"].includes(view)],
    ...(bookings || view === "bookings" ? [[ACCOUNT_PATHS.bookings, "accountBookingsMenu", view === "bookings"] as [string, string, boolean]] : []),
    ...(membership || view === "membership" ? [[ACCOUNT_PATHS.membership, "accountMemberHeading", view === "membership"] as [string, string, boolean]] : []),
    [ACCOUNT_PATHS.saved, "accountWishlist", view === "saved"],
    [ACCOUNT_PATHS.details, "accountDetails", view === "details"],
  ];
  return (
    <nav {...regionProps("accountHeader")} className="fm-acct-menu" aria-label={getCopy(design, "accountTitle")}>
      {items.map(([to, key, on]) => <Link key={key} to={to} aria-current={on ? "page" : undefined}>{getCopy(design, key)}</Link>)}
      <button type="button" onClick={onSignOut}>{getCopy(design, "accountSignOut")}</button>
    </nav>
  );
}
