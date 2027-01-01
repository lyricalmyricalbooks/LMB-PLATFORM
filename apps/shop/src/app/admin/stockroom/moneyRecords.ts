// The money pages' records (Tax centre, Bookkeeping, Reports): the stockroom's records plus what the shop's bookings
// brought in (serviceSales.ts), packs of visits included, and gifts from the Support page (money in, never sales). Bookings are read from the shop's own folder (admin read, no server call). A shop that
// never took a booking reads an empty list; a read that fails (a team member the rules refuse, no connection) leaves
// bookings out rather than failing the page, since the stockroom's own figures still stand.
import { getOrdersCached } from "../ordersCache";
import { cardFeeRows } from "./cardFees";
import { bookingsAdmin, readBookingsBetween, type PackRow } from "../bookingsApi";
import { SHOP_CURRENCY } from "../moneySign";
import { shopDayKey } from "../../lib/shopDay";
import { shopTimeZone } from "../../../shared/shopTimeZone";
import { giftSales, membershipSales, packSales, serviceSales, waySales, withPackSales, type ServiceSale, type WayPayment } from "./serviceSales";
import { givingAdmin, type GivingList } from "../givingApi";
import { membersAdmin, type MemberPayment } from "../membersApi";
import { eventsAdmin } from "../eventsApi";
import { rentalsAdmin } from "../rentalsApi";
import { stockroomApi, type StockroomRecords } from "./stockroomData";
import { inPersonRule, itemTaxOf, type ItemTax } from "./inPersonTax";

/** Bookings are read from this day on (before Bookings existed). */
const FIRST_DAY = "2026-01-01T00:00:00.000Z";

export async function readServiceSales(now = Date.now(), readPacks: () => Promise<PackRow[]> = loadPacks, readGifts: () => Promise<GivingList["gifts"]> = loadGifts, readMemberPayments: () => Promise<MemberPayment[]> = loadMemberPayments,
  readTickets: () => Promise<WayPayment[]> = loadTickets, readRentals: () => Promise<WayPayment[]> = loadRentals): Promise<ServiceSale[]> {
  const today = shopDayKey(now);
  const [visits, packs, gifts, members, tickets, rentals] = await Promise.all([
    readBookingsBetween(FIRST_DAY, new Date(now + 2 * 86_400_000).toISOString())
      .then((rows) => serviceSales(rows, shopTimeZone(), today, SHOP_CURRENCY))
      .catch((error) => { console.warn("Bookings could not be read for the money pages", error); return [] as ServiceSale[]; }),
    readPacks()
      .then((rows) => packSales(rows, shopTimeZone(), today, SHOP_CURRENCY))
      .catch((error) => { console.warn("Packs of visits could not be read for the money pages", error); return [] as ServiceSale[]; }),
    readGifts()
      .then((rows) => giftSales(rows, shopTimeZone(), today, SHOP_CURRENCY))
      .catch(() => [] as ServiceSale[]),
    readMemberPayments()
      .then((rows) => membershipSales(rows, shopTimeZone(), today, SHOP_CURRENCY))
      .catch(() => [] as ServiceSale[]),
    readTickets()
      .then((rows) => waySales("ticket", rows, shopTimeZone(), today, SHOP_CURRENCY))
      .catch(() => [] as ServiceSale[]),
    readRentals()
      .then((rows) => waySales("rental", rows, shopTimeZone(), today, SHOP_CURRENCY))
      .catch(() => [] as ServiceSale[]),
  ]);
  return withPackSales(visits, [...packs, ...gifts, ...members, ...tickets, ...rentals]);
}

/** Membership payments (server-only records, read through the Members admin op, whether Memberships is on or off). */
async function loadMemberPayments(): Promise<MemberPayment[]> {
  const answer = await membersAdmin<{ payments?: MemberPayment[] }>("payments");
  return answer.payments || [];
}

/** Tickets sold and rentals paid (server-only records, read through each admin op, whether that way is on or off). */
async function loadTickets(): Promise<WayPayment[]> {
  return (await eventsAdmin<{ payments?: WayPayment[] }>("payments")).payments || [];
}
async function loadRentals(): Promise<WayPayment[]> {
  return (await rentalsAdmin<{ payments?: WayPayment[] }>("payments")).payments || [];
}

/** Gifts from the Support page (server-only records, read through the Donations admin op, whether Donations is on or off). */
async function loadGifts(): Promise<GivingList["gifts"]> {
  const answer = await givingAdmin<Partial<GivingList>>("list", { books: true });
  return answer.gifts || [];
}

/** Packs of visits sold (server-only records, read through the Bookings admin op, whether Bookings is on or off). */
async function loadPacks(): Promise<PackRow[]> {
  const answer = await bookingsAdmin<{ packs?: PackRow[] }>("packs", { books: true });
  return answer.packs || [];
}

/** The website orders' card fees as cost lines. Orders that can't be read leave them out, as the bookings above. */
async function readCardFees() {
  try { return cardFeeRows(await getOrdersCached()); }
  catch (error) { console.warn("Orders could not be read for the card fees", error); return []; }
}

/**
 * What each stockroom item is for its tax, from the website product it is matched to. Read only where it changes a figure:
 * the shop collects sales tax and its answers have a rate where it is. A rate typed for everything in person doesn't use
 * it, but the owner can clear that rate with the page open, and the return must be right at once. It matters with a single
 * rate too, since a product can be sold without tax. Left out when it can't be read: those sales count at the full rate.
 */
export async function readItemTax(): Promise<ItemTax | undefined> {
  try {
    const { adminApi } = await import("../api");
    if (!inPersonRule(await adminApi.getSettings(), null, SHOP_CURRENCY)) return undefined;
    const { inventoryLinkApi } = await import("../inventoryLinkApi");
    const [links, products] = await Promise.all([inventoryLinkApi.links(), adminApi.getAllBooks({ includePrivate: false })]);
    return itemTaxOf(links, products);
  } catch (error) { console.warn("What each item is could not be read for the sales tax return", error); return undefined; }
}

/** The stockroom's records with the service sales and the card fees added. */
export async function loadMoneyRecords(load: () => Promise<StockroomRecords> = stockroomApi.load): Promise<StockroomRecords> {
  const [records, sales, fees] = await Promise.all([load(), readServiceSales(), readCardFees()]);
  const itemTax = await readItemTax();
  return { ...records, ...(itemTax ? { itemTax } : {}), ...(sales.length ? { serviceSales: sales } : {}), ...(fees.length ? { cardFees: fees } : {}) };
}
