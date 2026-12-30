// The Colophon shop admin with the stockroom inside it, on the practice shop in apps/shop/admin-fixture.html.
import fs from "node:fs";
import path from "node:path";
import { settle } from "../finder.mjs";

const WAYS = "ways=events,classes,giving,memberships,rentals";
const FULL = `busy=1&alerts=1&${WAYS}`;

export default {
  name: "shop-admin", title: "Colophon shop admin", folder: "apps/shop", kindOf: "react", file: "admin-fixture.html",
  papers: { mail: ["functions"].filter(Boolean), print: ["src/app/admin", "src/styles"] },
  // Every page address the menus name, read from the menu file itself.
  pages: ({ root }) => {
    const nav = fs.readFileSync(path.join(root, "src/app/admin/riso/nav.ts"), "utf8"), combined = fs.readFileSync(path.join(root, "src/app/admin/combined.ts"), "utf8");
    const top = [...nav.slice(nav.indexOf("export const NAV"), nav.indexOf("export const SETTINGS_ITEM_PREFIX")).matchAll(/\{ id: "([^"]+)", label: /g)].map((m) => m[1]);
    const stock = [...combined.slice(combined.indexOf("export const STOCKROOM_PAGES")).matchAll(/\{ id: "([^"]+)", label: /g)].map((m) => `stockroom/${m[1]}`);
    return [...new Set([...top, ...stock])];
  },
  leaveOut: ["spa-fallback-base", "canonical-host", "preload-shop-chrome"],
  dirs: ["src/app/admin"],
  look: {
    popups: ["Dialog", "Drawer", "ConfirmDialog", "Sheet", "AlertDialog"], menus: ["ActionMenu", "MoreMenu", "MenuSheet"], folds: ["SectionCard"],
    kit: ["src/app/admin/riso/components.tsx", "src/app/admin/riso/calm.tsx"], skip: ["src/app/admin/studio/"],
  },
  // Shared parts a button is drawn by: it is named after the screen that uses them, not after these.
  parts: ["src/app/admin/riso/"],
  // The frame round every page: each of its buttons is pressed once, not again on every page.
  once: ["Sidebar", "Topbar", "PageTabs", "SideSwitch", "ShopStatusMenu", "AdminAccountMenu", "WhatsNew", "Breadcrumbs"],
  // Never pressed: the menus that only lead to other pages, which are opened by themselves.
  skip: ["src/app/admin/WebsiteFrame.tsx"],
  ready: "main h1, main h2, .rp h1, .rp h2",
  tokens: ["--rp-"],
  /** Out to a light page and back: the page starts over with the practice shop's records still loaded. */
  async leave(page, start) {
    if (start.page.startsWith("settings/security")) return false;
    await page.evaluate(() => { location.hash = "settings/security"; });
    await settle(page, 1500);
    await page.evaluate((h) => { location.hash = h; }, start.page);
    await settle(page, 3000);
    if (await page.evaluate(() => window.__probe.folds())) await settle(page, 1000);
    return true;
  },
  night: () => {
    for (const e of document.querySelectorAll("[data-rp-appearance]")) e.setAttribute("data-rp-appearance", "dark");
    for (const e of document.querySelectorAll("[data-admin-theme]")) e.setAttribute("data-admin-theme", "dark");
  },
  query: (s) => `page=${encodeURIComponent(s.page)}&${s.only ? "" : FULL}${s.query ? `&${s.query}` : ""}`,
  /** Every page of both menus, then the pages behind them, then the other states a page can be in. */
  async starts(load) {
    const nav = await load("/src/app/admin/riso/nav.ts");
    const all = new Set([...nav.MENU, ...nav.WEBSITE_SIDE, ...(nav.STOCKROOM_SIDE || [])].flatMap((m) => m.pages));
    const { STOCKROOM_PAGES } = await load("/src/app/admin/combined.ts");
    // One order of each kind the busy shop holds: paid, sent, late, unpaid, refunded and done each offer different pop-ups.
    const { BUSY_ORDERS } = await load("/src/adminFixture/busyShop.ts");
    const kinds = new Map(BUSY_ORDERS.map((o) => [`${o.status}|${o.paymentStatus}|${o.fulfillmentStatus || ""}|${!!o.trackingNumber}|${!!o.labelUrl}`, o.id]));
    for (const p of STOCKROOM_PAGES) all.add(`stockroom/${p.id}`);
    return [...[...all].map((page) => ({ page })), ...[...BEHIND, ...[...kinds.values()].map((id) => `orders/${id}`)].map((page) => ({ page, behind: true })), ...STATES.map(([page, query, only]) => ({ page, query, only: only === true, shallow: only !== "deep" }))];
  },
};

const BEHIND = ["catalog/book/b1", "catalog/book/new", "customers/jules@example.com", "channels/google", "channels/ebay", "channels/amazon", "ads/new",
  "analytics/sales", "analytics/customers", "analytics/checkout", "analytics/reports", "analytics/notes", "settings/google/near", "settings/shipping/local", "settings/apps/klaviyo", "settings/billing", "help", "alerts", "settings/designer"];

// [page, extra address words]: states the practice shop can show (src/adminFixture/main.ts names each one).
const STATES = [
  ["overview", "empty=1", true], ["overview", "setup=new"], ["overview", "setup=some"], ["overview", "setup=ready"], ["overview", "guide=1"], ["overview", "guide=1&open=1"], ["overview", "tour=1"], ["overview", "move=1"], ["overview", "plan=open&news=new"],
  ["overview", "plan=open&news=congrats"], ["overview", "plan=trial"], ["overview", "plan=closed"], ["overview", "sells=hair"], ["overview", "sells=hair&start=1&bookings=new"], ["overview", "offer=products"], ["overview", "offer=services"], ["overview", "offer=both"], ["overview", "start=1"], ["overview", "alerts=many"], ["overview", "terms=needed"], ["overview", "terms=changed"], ["overview", "helper=1"], ["overview", "weblink=1"],
  ["overview", "accountant=1"], ["overview", "desk=frontDesk"], ["overview", "desk=provider"], ["alerts", "alerts=many&costs=over&plan=open"],
  ...["orders", "catalog", "discounts", "giftCards", "newsletter", "reviews", "messages", "customers", "analytics", "sales", "stockroom/todo"].map((p) => [p, "empty=1", true]),
  ["orders/o1", "", true], ["orders/o2", "", true], ["orders/o3", "", true], ["orders/o3", "return=asked", true], ["orders/o3", "return=approved", true], ["repeats", "repeats=empty"], ["catalog", "books=goods"], ["catalog", "tags=1"], ["catalog", "low=1"], ["catalog/book/tee", "variants=1", "deep"], ["inventory", "variants=1"],
  ["catalog/book/wine", "approval=ask"], ["catalog/book/wine", "approval=waiting"], ["catalog/book/wine", "approval=declined"], ["catalog/book/wine", "approval=approved"], ["catalog/book/b1", "told=1"], ["collections", "collections=empty"], ["filters", "filters=off"], ["countries", "countries=none"],
  ["tellFriend", "friends=none"], ["tellFriend", "friends=off"], ["newsletter", "welcome=off"], ["newsletter", "welcome=address"], ["newsletter", "welcome=error"], ["newsletter", "newsletters=none"], ["newsletter", "newsletters=paused"], ["bringBack", "back=off"], ["bringBack", "back=address"], ["bringBack", "back=error"],
  ["searchCheck", "search=ready"], ["searchCheck", "ai=off"], ["searchCheck", "searched=off"], ["searchCheck", "searched=new"], ["searchCheck", "find=clean"], ["searchCheck", "sales=none"], ["searchCheck", "look=fine"], ["searchCheck", "look=none"], ["searchCheck", "sales=loading"], ["searchCheck", "sales=busy"], ["searchCheck", "find=loading"], ["searchCheck", "find=busy"], ["reviews", "photos=1"], ["trade", "trade=empty"], ["points", "points=off"], ["shopCard", "on=shopcard", "deep"], ["shopCard", "on=shopcard&card=new"], ["shopCard", "on=shopcard&card=off"], ["ads", "ads=new"], ["launches", "launches=empty"], ["languages", "languages=none"],
  ["giving", "giving=new"], ["memberships", "members=new"], ["memberships", "members=square"], ["rentals", "rentals=new"], ["events", "events=new"], ["bookings", "bookings=new"], ["bookings", "team=1", "deep"], ["bookings", "sells=hair"], ["takePayment", "readers=none"], ["takePayment", "readers=empty"], ["takePayment", "reader=decline"],
  ["customers", "sells=hair"], ["customers/ben@example.com", "sells=hair", "deep"], ["design", "site=starter-gallery&style=stone&back=1"], ["design", "site=starter-gallery&wall=1"], ["design", "mix=1", "deep"], ["design", "mix=1&photos=few"], ["design", "draft=0"],
  ["helper", "helper=on&plan=open", "deep"], ["helper", "helper=busy&plan=open"], ["helper", "helper=full&plan=open"], ["overview", "helper=on&plan=open", "deep"], ["settings/billing", "helper=off&plan=open"], ["settings/billing", "helper=trial&plan=open"], ["settings/billing", "helper=unpaid&plan=open"],
  ["settings/plan", "plan=open", "deep"], ["settings/plan", "plan=trial&test=1", "deep"], ["settings/plan", "plan=cancelled"], ["settings/plan", "plan=closed"], ["settings/plan", "plan=open&cards=two", "deep"], ["settings/plan", "plan=open&cards=backup"], ["settings/plan", "plan=open&bankaddon=on"], ["settings/plan", "plan=open&costs=over"], ["settings/plan", "plan=open&costs=new"], ["settings/plan", "plan=trial&costs=trial"], ["settings/plan", "plan=open&texts=sent"],
  ["settings/refer", "plan=open&refer=all", "deep"], ["settings/refer", "plan=open&refer=empty"], ["settings/refer", "plan=open&refer=down"], ["settings/close", "plan=open", "deep"], ["settings/team", "plan=open", "deep"],
  ["settings/notifications", "emails=empty"], ["settings/notifications", "emails=error"], ["settings/notifications", "emails=gmail"], ["settings/general", "extras=none"], ["settings/general", "extras=trade"],
  ...["ask", "waiting", "securing", "live", "old", "cloud", "locked"].map((d) => ["settings/general", `domain=${d}`, d === "ask" || d === "waiting" ? "deep" : undefined]), ["settings/general", "domain=waiting&seller=Porkbun", "deep"],
  ["settings/shipping", "shipping=1", "deep"], ...["new", "one", "several", "stop", "many", "none"].map((d) => ["settings/shipping", `on=newshipping&delivery=${d}`, d === "several" ? "deep" : undefined]), ["settings/shipping/local", "pickup=vancouver", "deep"], ["settings/shipping/local", "pickup=new", "deep"],
  ...["coming", "ready", "connected", "trouble"].map((g) => ["settings/google", `gstate=${g}`, g === "connected" ? "deep" : undefined]), ["settings/google/near", "gstate=connected"], ["settings/google/near", "gstate=connected&shelf=asked"], ["settings/google/near", "gstate=connected&shelf=checking"],
  ["settings/apps", "apps=none"], ["settings/apps", "appfix=1"], ["settings/apps", "pasted=on", "deep"], ["settings/apps/klaviyo", "signin=on"], ["settings/apps", "qb=connected", "deep"], ["settings/apps", "qb=off"], ["settings/rules", "rules="],
  ["settings/security", "twostep=on"], ["settings/taxes", "tax=ca"], ["settings/taxes", "tax=us"],
  ["stockroom/todo", "stock=empty"], ["stockroom/dashboard", "stock=empty"], ["stockroom/history", "stocksave=offline"], ["stockroom/pos", "till=busy", "deep"], ["stockroom/consignment", "counted=1", "deep"],
  ...["soon", "off", "connect", "signin", "empty", "files"].map((b) => ["stockroom/reconcile", `bank=${b}`, b === "files" || b === "signin" ? "deep" : undefined]), ...["soon", "off", "code"].map((r) => ["stockroom/receipts", `receipts=${r}`]),
  ["stockroom/books", "tax=ca&pot=1", "deep"], ["stockroom/reconcile", "closed=1", "deep"], ...["ca", "quick", "us", "notyet", "none"].map((t) => ["stockroom/taxcenter", `tax=${t}`, "deep"]), ["stockroom/taxcenter", "tax=ca&filed=1", "deep"], ["stockroom/sheets", "gstate=connected", "deep"], ["reorder", "orders=1", "deep"],
];
