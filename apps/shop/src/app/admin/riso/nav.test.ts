import { describe, expect, it } from "vitest";
import { MENU, NAV, PAGE_COPY, SETTINGS_ITEM_PREFIX, menuItemFor, navPages, sidebarItems, withoutPages } from "./nav";

describe("admin navigation", () => {
  it("lists the primary modules in order", () => {
    expect(NAV.map((n) => n.id)).toEqual([
      "overview",
      "helper",
      "analytics",
      "orders",
      "repeats",
      "customers",
      "trade",
      "points",
      "shopCard",
      "inventory",
      "catalog",
      "collections",
      "filters",
      "countries",
      "launches",
      "discounts",
      "giftCards",
      "newsletter",
      "tellFriend",
      "bringBack",
      "linkPage",
      "campaignLinks",
      "reviews",
      "messages",
      "bookings",
      "takePayment",
      "events",
      "classes",
      "giving",
      "memberships",
      "rentals",
      "ads",
      "channels",
      "socialPosts",
      "searchCheck",
      "design",
      "languages",
      "settings",
    ]);
  });

  it("has unique ids across modules and settings children", () => {
    const ids = [...NAV.map((n) => n.id), ...NAV.flatMap((n) => (n.children || []).map((c) => `settings-${c.id}`))];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps nested Settings navigation (general, shipping, payments, taxes, design, notifications, email sender, team)", () => {
    const settings = NAV.find((n) => n.id === "settings");
    expect(settings?.children?.map((c) => c.id)).toEqual([
      "general",
      "shipping",
      "payments",
      "taxes",
      "accounts",
      "questions",
      "rules",
      "designer",
      "notifications",
      "google",
      "apps",
      "data",
      "move",
      "team",
      "security",
      "plan",
      "refer",
      "close",
    ]);
    // Notifications and Email sender are one page, listed once as "Emails".
    expect(settings?.children?.find((c) => c.id === "notifications")?.label).toBe("Emails");
  });

  it("has a title and description for every module", () => {
    for (const n of NAV) {
      expect(PAGE_COPY[n.id]?.title, n.id).toBeTruthy();
      expect(PAGE_COPY[n.id]?.description, n.id).toBeTruthy();
    }
  });
});

describe("the five-item admin menu (plan 1.27)", () => {
  const items = sidebarItems(NAV);

  it("has six items: Home, Helper, Orders, Books, Design and Settings", () => {
    expect(items.map((i) => i.label)).toEqual(["Home", "Helper", "Orders", "Books", "Design", "Settings"]);
    expect(MENU).toHaveLength(6);
    for (const i of items) expect(typeof i.icon === "function" || typeof i.icon === "object").toBe(true);
  });

  it("holds every admin page exactly once, and each item opens its first page", () => {
    const pages = MENU.flatMap((g) => g.pages);
    expect(new Set(pages).size).toBe(pages.length);
    // Studio (settings/designer) opens full screen from Design's page, so it is on no menu item of its own.
    expect([...pages].sort()).toEqual(navPages(NAV).map((p) => p.id).filter((id) => id !== SETTINGS_ITEM_PREFIX + "designer").sort());
    for (const [i, g] of MENU.entries()) expect(items[i].id).toBe(g.pages[0]);
  });

  it("lists an item's pages under it with their own names", () => {
    const orders = items.find((i) => i.label === "Orders")!;
    expect(orders.children?.map((c) => c.label)).toEqual([
      "Orders",
      "Repeat deliveries",
      "Bookings",
      "Take a payment",
      "Events",
      "Classes",
      "Donations",
      "Members",
      "Rentals",
      "Customers",
      "Trade accounts",
      "Points",
      "Shop card",
      "Discounts",
      "Gift cards",
      "Newsletter",
      "Tell a friend",
      "Bring people back",
      "Links",
      "Campaign links",
      "Social posts",
      "SEO",
      "Messages",
    ]);
    expect(items.find((i) => i.label === "Books")!.children?.map((c) => c.label)).toEqual([
      "Books",
      "Collections",
      "Filters",
      "Prices by country",
      "Launches",
      "Inventory",
      "Reviews",
      "Channels",
      "Ads",
    ]);
    const settings = items.find((i) => i.label === "Settings")!;
    expect(settings.children?.map((c) => c.id)).toEqual([
      "general",
      "shipping",
      "payments",
      "taxes",
      "accounts",
      "questions",
      "rules",
      "notifications",
      "google",
      "apps",
      "data",
      "move",
      "team",
      "security",
      "plan",
      "refer",
      "close",
    ].map((id) => SETTINGS_ITEM_PREFIX + id));
    expect(items.find((i) => i.label === "Design")!.children?.map((c) => c.label)).toEqual(["Design", "Languages"]);
    expect(withoutPages(items, new Set(["languages"])).find((i) => i.label === "Design")!.children).toHaveLength(1);
  });

  it("hides a page the shop doesn't have, keeping the other Settings pages", () => {
    const hidden = withoutPages(items, new Set([SETTINGS_ITEM_PREFIX + "google"]));
    const settings = hidden.find((i) => i.label === "Settings")!;
    expect(settings.children?.map((c) => c.id)).not.toContain(SETTINGS_ITEM_PREFIX + "google");
    expect(settings.children).toHaveLength(16);
    expect(withoutPages(items, new Set())).toBe(items);
  });

  it("finds the item that holds a page", () => {
    expect(menuItemFor("customers")).toBe("orders");
    expect(menuItemFor("reviews")).toBe("catalog");
    expect(menuItemFor(SETTINGS_ITEM_PREFIX + "team")).toBe(SETTINGS_ITEM_PREFIX + "general");
    expect(menuItemFor("design")).toBe("design");
    expect(menuItemFor("overview")).toBe("overview");
  });
});

describe("Settings in groups (redesign)", () => {
  it("lists every Settings page but Design under exactly one heading", async () => {
    const { SETTINGS_SECTIONS } = await import("./nav");
    // The stockroom's Sales spreadsheet is listed too, but only the combined admin has it.
    const listed = SETTINGS_SECTIONS.flatMap((g) => g.pages).filter((id) => !id.startsWith("stockroom/"));
    const settings = sidebarItems(NAV).find((i) => i.label === "Settings")!;
    expect([...listed].sort()).toEqual(settings.children!.map((c) => c.id).sort());
    expect(SETTINGS_SECTIONS.map((g) => g.label)).toEqual(["Shop", "Selling", "Runs by itself", "Connections", "Data and safety"]);
  });

  it("keeps a page that has no heading yet, and drops empty groups", async () => {
    const { settingsSections } = await import("./nav");
    const groups = settingsSections([{ id: SETTINGS_ITEM_PREFIX + "security", label: "Security" }, { id: SETTINGS_ITEM_PREFIX + "new", label: "New" }]);
    expect(groups).toEqual([{ label: "Data and safety", pages: [{ id: SETTINGS_ITEM_PREFIX + "security", label: "Security" }, { id: SETTINGS_ITEM_PREFIX + "new", label: "New" }] }]);
  });
});

describe("Events in the menu (beta)", () => {
  it("is marked Beta wherever it shows, and leaves with its switch", async () => {
    const { WEBSITE_SIDE, SERVICES_MENU, withoutPages, menuWithout } = await import("./nav");
    const own = sidebarItems(NAV, WEBSITE_SIDE).find((i) => i.label === "Ways to sell")!.children!.find((c) => c.id === "events")!;
    expect(own).toMatchObject({ label: "Events", tag: "Beta" });
    const underOrders = sidebarItems(NAV).find((i) => i.label === "Orders")!.children!.find((c) => c.id === "events")!;
    expect(underOrders.tag).toBe("Beta");
    expect(sidebarItems(NAV, SERVICES_MENU).some((i) => i.id === "events")).toBe(true);
    const hidden = sidebarItems(NAV, menuWithout(WEBSITE_SIDE, new Set(["events"])));
    expect(hidden.find((i) => i.label === "Ways to sell")!.children!.some((c) => c.id === "events")).toBe(false);
    // With only Events on, Ways to sell opens on Events.
    const only = sidebarItems(NAV, menuWithout(WEBSITE_SIDE, new Set(["bookings", "takePayment", "classes", "giving", "memberships", "rentals"])));
    expect(only.find((i) => i.label === "Ways to sell")!.id).toBe("events");
    expect(sidebarItems(NAV, menuWithout(WEBSITE_SIDE, new Set(["bookings", "takePayment", "events", "classes", "giving", "memberships", "rentals"]))).some((i) => i.label === "Ways to sell")).toBe(false);
    expect(withoutPages(sidebarItems(NAV), new Set(["events"])).find((i) => i.label === "Orders")!.children!.some((c) => c.id === "events")).toBe(false);
  });
});

describe("Marketing's tabs in groups (Julian, 26 December 2026)", () => {
  it("puts every Marketing page under one heading, and drops the ones this shop hides", async () => {
    const { WEBSITE_SIDE, menuWithout, rowGroups } = await import("./nav");
    const tabs = (hidden: string[]) => {
      const menu = menuWithout(WEBSITE_SIDE, new Set(hidden)), item = sidebarItems(NAV, menu).find((i) => i.label === "Marketing")!;
      return rowGroups(menu, item.id, item.children!)!.map((g) => [g.label, g.pages.map((p) => p.id)]);
    };
    expect(tabs([])).toEqual([["Offers", ["discounts", "giftCards", "tellFriend"]], ["Write to people", ["newsletter", "bringBack", "socialPosts"]], ["Get found", ["searchCheck", "linkPage", "campaignLinks", "channels", "ads"]]]);
    // Without its first page the item has another id, and an empty group goes.
    expect(tabs(["discounts", "giftCards", "tellFriend"]).map((g) => g[0])).toEqual(["Write to people", "Get found"]);
    const orders = sidebarItems(NAV, WEBSITE_SIDE).find((i) => i.label === "Orders")!;
    expect(rowGroups(WEBSITE_SIDE, orders.id, orders.children!)).toBeNull();
  });
});
