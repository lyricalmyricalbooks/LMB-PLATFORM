import { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router";
import { useBookingsLive } from "../bookingsLive";
import { useMembershipsLive } from "../membershipLive";
import { getCopy } from "../storeCopy";
import { regionProps } from "../storefrontRegions";
import type { AccountHome } from "./accountHome";
import { ACCOUNT_PATHS, accountView } from "./accountRules";

/** The account's menu: down the side on a computer, a row that scrolls on a phone. Parts the shop doesn't run stay out. */
export function AccountMenu({ design, home, choices, onSignOut }: { design: any; home: AccountHome | null; choices: { savedProducts: boolean; giftCards: boolean }; onSignOut: () => void }) {
  const { view } = accountView(useLocation().pathname);
  const bookings = useBookingsLive();
  const membership = useMembershipsLive();
  const items: [string, string, boolean][] = [
    [ACCOUNT_PATHS.home, "accountOrdersMenu", ["home", "orders", "order"].includes(view)],
    ...(home?.card || view === "card" ? [[ACCOUNT_PATHS.card, "accountShopCard", view === "card"] as [string, string, boolean]] : []),
    ...(home?.deliveries || view === "deliveries" ? [[ACCOUNT_PATHS.deliveries, "accountRepeats", view === "deliveries"] as [string, string, boolean]] : []),
    ...(bookings || view === "bookings" ? [[ACCOUNT_PATHS.bookings, "accountBookingsMenu", view === "bookings"] as [string, string, boolean]] : []),
    ...(membership || view === "membership" ? [[ACCOUNT_PATHS.membership, "accountMemberHeading", view === "membership"] as [string, string, boolean]] : []),
    ...(choices.savedProducts || view === "saved" ? [[ACCOUNT_PATHS.saved, "accountWishlist", view === "saved"] as [string, string, boolean]] : []),
    ...((choices.giftCards && (home?.giftCards.length || home?.points)) || view === "gift-cards" ? [[ACCOUNT_PATHS.cards, "accountCards", view === "gift-cards"] as [string, string, boolean]] : []),
    ...(home?.trade || view === "trade" ? [[ACCOUNT_PATHS.trade, "accountTrade", view === "trade"] as [string, string, boolean]] : []),
    [ACCOUNT_PATHS.details, "accountDetails", view === "details"],
  ];
  // On a phone the menu is a row that scrolls: the page you are on is always in view.
  const menu = useRef<HTMLElement>(null);
  const shown = items.length;
  useEffect(() => {
    const row = menu.current, here = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && here && row.scrollWidth > row.clientWidth) row.scrollLeft = here.offsetLeft - row.offsetLeft - (row.clientWidth - here.offsetWidth) / 2;
  }, [view, shown]);
  return (
    <nav ref={menu} {...regionProps("accountHeader")} className="fm-acct-menu" aria-label={getCopy(design, "accountTitle")}>
      {items.map(([to, key, on]) => <Link key={key} to={to} aria-current={on ? "page" : undefined}>{getCopy(design, key)}</Link>)}
      <button type="button" onClick={onSignOut}>{getCopy(design, "accountSignOut")}</button>
    </nav>
  );
}
