// Zero-AI workflow playbooks (F16): multi-step recipes computed strictly from the shop's own records.
// No AI calls, no customer PII, and every suggested action stays owner-confirmed.
import { shopDate } from "../../../shared/preorder";
import { saleActive } from "../../../shared/promotions";
import { trackedStockRows } from "../stockRules";
import { money } from "../overview/OverviewParts";
import { cleanLinkPage } from "../../../shared/linkPage";
import type { HelperNotice, HelperRoutines } from "../shopHelper";
import { plain } from "./quickAsks";
import type { Report, ReportRow } from "./reports";

export type PlaybookId = "weekend-sale" | "holiday-away" | "launch-check" | "month-end";

export type PlaybookMeta = {
  id: PlaybookId;
  label: string;
  description: string;
  ask: string;
};

export const PLAYBOOKS: PlaybookMeta[] = [
  { id: "weekend-sale", label: "Weekend sale prep", description: "Slow stock, active sales and link page readiness", ask: "Run the weekend sale prep" },
  { id: "holiday-away", label: "Holiday / away check", description: "Shop status, waiting orders and routine pause", ask: "Run the holiday check" },
  { id: "launch-check", label: "Launch checklist", description: "Upcoming launches, stock and search words", ask: "Run the launch checklist" },
  { id: "month-end", label: "Month-end closeout", description: "Sales summary, expired codes and open items", ask: "Run the month-end closeout" },
];

const PATTERNS: [PlaybookId, RegExp][] = [
  ["weekend-sale", /^(?:run |start |do |show me )?(?:the |my |a )?(?:weekend sale(?: prep| checklist| playbook)?|prep(?:are)? (?:for )?(?:a |the )?weekend sale|preparation vente (?:de |du )?(?:fin de semaine|weekend))$/],
  ["holiday-away", /^(?:run |start |do |show me )?(?:the |my |a )?(?:holiday(?:\/away| away)?(?: check| checklist| playbook)?|away(?: check| checklist| playbook)?|vacation(?: check| checklist)?|verification vacances|liste vacances)$/],
  ["launch-check", /^(?:run |start |do |show me )?(?:the |my |a )?(?:launch(?: check| checklist| playbook)?|new product launch(?: check| checklist)?|liste de lancement|verification lancement)$/],
  ["month-end", /^(?:run |start |do |show me )?(?:the |my |a )?(?:(?:end of month|month[- ]end)(?: closeout| check| checklist| playbook)?|close(?: out)? the month|fin de mois|bilan fin de mois)$/],
];

export function matchPlaybook(words: string): PlaybookId | null {
  const said = plain(words).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  for (const [id, re] of PATTERNS) {
    if (re.test(said)) return id;
  }
  return null;
}

export type PlaybookInputs = {
  books?: any[];
  orders?: any[];
  discounts?: any[];
  settings?: any;
  notices?: HelperNotice[];
  routines?: HelperRoutines | null;
};

const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

export function runPlaybook(id: PlaybookId, data: PlaybookInputs, now = new Date()): Report {
  const books = (data.books || []).filter((b) => b && b.status !== "archived");
  const live = books.filter((b) => b.status === "published");
  const orders = (data.orders || []).filter((o) => o && !o.isTest && !o.sandbox);
  const discounts = (data.discounts || []).filter((d) => d && !d.madeFor);
  const notices = (data.notices || []).filter((n) => !n.done);
  const today = shopDate(now);
  const stockRows = trackedStockRows(live);

  if (id === "weekend-sale") {
    const onSale = live.filter((b) => saleActive(b, now));
    const missingDesc = live.filter((b) => !String(b.metaDescription || "").trim());
    const low = stockRows.filter((r) => r.stock <= 2);
    const linkPage = cleanLinkPage(data.settings?.linkPage);
    const slowNotice = notices.find((n) => n.id === "slow-stock");
    return {
      tone: "lilac",
      from: "your shop records (no AI)",
      title: "Weekend sale prep",
      intro: "A quick checklist before you turn on a weekend promotion.",
      groups: [{
        long: true,
        rows: [
          { title: "Slow-moving stock", detail: slowNotice ? slowNotice.why : "No stalled products flagged right now.", ask: "Plan a sale", askLabel: "Plan sale" },
          { title: "Already on sale", detail: onSale.length ? `${many(onSale.length, "product")} currently discounted.` : "Nothing is on sale yet.", figure: `${onSale.length}`, ask: "What’s on sale?", askLabel: "View" },
          { title: "Low stock items", detail: low.length ? "Check quantities before advertising." : "Everything tracked has more than 2 left.", figure: `${low.length}`, open: "inventory" },
          { title: "Link page", detail: linkPage.on ? "On — ready to feature your best weekend offer." : "Currently off.", figure: linkPage.on ? "On" : "Off", open: "linkPage" },
          { title: "Search descriptions", detail: missingDesc.length ? `${many(missingDesc.length, "product")} missing search words.` : "All published products have search words.", figure: `${missingDesc.length}`, open: "searchCheck" },
        ],
      }],
      next: [{ label: "Plan a sale", does: "sale" }, { label: "Open Discounts", open: "discounts" }],
    };
  }

  if (id === "holiday-away") {
    const closed = data.settings?.design?.showUnderConstruction === true;
    const unpaidOrOpen = orders.filter((o) => o.paymentStatus === "paid" && o.status !== "cancelled" && o.status !== "completed" && !["shipped", "out_for_delivery", "delivered", "collected"].includes(o.fulfillmentStatus));
    const paused = (data.routines as any)?.pausedUntil || "";
    const autoJobs = (data.routines?.jobs || []).filter((j) => j.level === "do").length;
    return {
      tone: "sky",
      from: "your shop records (no AI)",
      title: "Holiday / away check",
      intro: "Make sure orders and automated routines are covered while you’re away.",
      groups: [{
        long: true,
        rows: [
          { title: "Storefront status", detail: closed ? "Shop is currently paused for visitors." : "Shop is open to orders.", figure: closed ? "Paused" : "Open", open: "spot/status" },
          { title: "Open paid orders", detail: unpaidOrOpen.length ? "Pack or message before leaving." : "All paid orders are sent.", figure: `${unpaidOrOpen.length}`, open: "orders" },
          { title: "Routines while away", detail: paused ? `Paused until ${paused}.` : autoJobs ? `${many(autoJobs, "routine")} set to run automatically.` : "All routines ask before acting.", figure: paused ? "Snoozed" : `${autoJobs} auto` },
          { title: "Waiting notices", detail: notices.length ? `${many(notices.length, "item")} on your morning list.` : "Nothing pressing right now.", figure: `${notices.length}`, ask: "What needs me?", askLabel: "Review" },
        ],
      }],
      next: [{ label: "Check orders to ship", does: "orders" }, { label: "Open Shop status", open: "spot/status" }],
    };
  }

  if (id === "launch-check") {
    const upcoming = books.filter((b) => b.comingSoon === true || (b.launchAt && String(b.launchAt).slice(0, 10) >= today));
    const zeroStock = upcoming.filter((b) => b.trackInventory && stockRows.filter((r) => r.bookId === b.id).reduce((s, r) => s + r.stock, 0) <= 0);
    const missingSeo = upcoming.filter((b) => !String(b.metaDescription || "").trim());
    const linkPage = cleanLinkPage(data.settings?.linkPage);
    return {
      tone: "apricot",
      from: "your shop records (no AI)",
      title: "Launch checklist",
      intro: upcoming.length ? `Checking ${many(upcoming.length, "upcoming launch")}.` : "No upcoming launches scheduled yet.",
      groups: [{
        long: true,
        rows: [
          { title: "Scheduled launches", detail: upcoming.length ? upcoming.slice(0, 4).map((b) => String(b.title || "Untitled")).join(", ") : "Set a launch date on a product to track it here.", figure: `${upcoming.length}`, open: "launches" },
          { title: "Stock ready", detail: zeroStock.length ? `${many(zeroStock.length, "launch")} still has 0 stock.` : "All scheduled launches have stock or aren't tracked.", figure: zeroStock.length ? `${zeroStock.length} at 0` : "Ready", open: "inventory" },
          { title: "Search words", detail: missingSeo.length ? `${many(missingSeo.length, "launch")} missing search descriptions.` : "All scheduled launches have search descriptions.", figure: missingSeo.length ? `${missingSeo.length} missing` : "Ready", open: "searchCheck" },
          { title: "Link page", detail: linkPage.on ? "Feature the new product at the top once live." : "Turn on your link page to highlight launches.", figure: linkPage.on ? "On" : "Off", open: "linkPage" },
        ],
      }],
      next: [{ label: "Open Launches", open: "launches" }, { label: "Open Link page", open: "linkPage" }],
    };
  }

  // month-end
  const monthPrefix = today.slice(0, 7);
  const monthOrders = orders.filter((o) => o.paymentStatus === "paid" && o.status !== "cancelled" && String(o.paidAt || o.createdAt || "").slice(0, 7) === monthPrefix);
  const monthTotal = monthOrders.reduce((s, o) => s + (Number(o.total) || 0), 0);
  const expiredCodes = discounts.filter((d) => d.isActive !== false && d.expiryDate && String(d.expiryDate).slice(0, 10) < today);
  const brokenNotice = notices.find((n) => n.id === "broken-links");
  const rows: ReportRow[] = [
    { title: `Paid orders (${monthPrefix})`, detail: "Website orders paid this month (zero customer details shown).", figure: `${monthOrders.length} · ${money(monthTotal)}`, open: "analytics" },
    { title: "Expired active codes", detail: expiredCodes.length ? `${many(expiredCodes.length, "expired code")} still switched on.` : "No expired codes left active.", figure: `${expiredCodes.length}`, open: "discounts" },
    { title: "Broken links", detail: brokenNotice ? brokenNotice.why : "No high-confidence broken links waiting.", figure: brokenNotice ? "Review" : "Clean", ask: "Which links lead nowhere?", askLabel: "Check" },
    { title: "Open items", detail: notices.length ? `${many(notices.length, "item")} still waiting on your list.` : "Morning list is clear.", figure: `${notices.length}`, ask: "What needs me?", askLabel: "Review" },
  ];
  return {
    tone: "mint",
    from: "your shop records (no AI)",
    title: "Month-end closeout",
    intro: `Quick snapshot for ${monthPrefix} with links to tidy up loose ends.`,
    groups: [{ long: true, rows }],
    next: [{ label: "Open Analytics", open: "analytics" }, { label: "Open Discounts", open: "discounts" }],
  };
}
