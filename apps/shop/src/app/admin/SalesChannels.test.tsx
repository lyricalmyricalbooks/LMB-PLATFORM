// @vitest-environment jsdom
// Channels and Social posts (plan 27.5, 27.6; ads and channels plan) against a pretend social service: connect, send
// products, adding a place by hand, a lost connection, and posting now, later, cancelling and trying again.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PROFILE_LINKS, profileLink, connectOutcome, fromLocalInput, inFilter, localInputValue, maybeNotJpeg, postPhotos, postablePlaces, starterCaption } from "./socialChannels";

const api = vi.hoisted(() => ({ social: vi.fn(), marketplaces: vi.fn(), getAllBooks: vi.fn(), getDailyAnalyticsBetween: vi.fn(), setChannelPlaces: vi.fn() }));
const paid = vi.hoisted(() => ({ orders: vi.fn() }));
vi.mock("./api", () => ({ adminApi: api }));
vi.mock("./ordersCache", () => ({ getOrdersCached: paid.orders }));
vi.mock("./googleConnect", () => ({ useGoogleConnect: () => ({ mode: "hand", status: null }) }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { SalesChannels } = await import("./SalesChannels");
const { SocialPosts } = await import("./SocialPosts");
const { ToastProvider } = await import("./riso/components");

let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; vi.clearAllMocks(); });
const flush = async () => { for (let i = 0; i < 8; i++) await act(async () => { await Promise.resolve(); }); };
const button = (label: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === label) as HTMLButtonElement | undefined;
const click = async (label: string) => { const b = button(label); if (!b) throw new Error(`no button ${label}: ${text()}`); await act(async () => { b.click(); }); await flush(); };
const text = () => document.body.textContent || "";
const card = (network: string) => document.querySelector(`[data-channel="${network}"]`) as HTMLElement;
/** Opens a place's own page from the list. */
const visit = async (id: string) => { await act(async () => { (card(id).querySelector("button") as HTMLButtonElement).click(); }); await flush(); };
/** On a place's page: opens More, then picks one of its items. */
const pick = async (channel: string, item: string) => {
  const menu = document.querySelector(`[aria-label="More for ${channel}"]`) as HTMLButtonElement;
  if (!menu) throw new Error(`no menu for ${channel}: ${text()}`);
  await act(async () => { menu.click(); });
  await click(item);
};

const network = (id: string, fields: any = {}) => ({
  network: id, name: { meta: "Facebook & Instagram", pinterest: "Pinterest", tiktok: "TikTok", tiktokads: "TikTok product list", snapchat: "Snapchat", reddit: "Reddit" }[id], available: true, connected: false,
  problem: null, accountName: null, places: [], catalog: null, canSendCatalog: id !== "tiktok", canPost: !["tiktokads", "snapchat", "reddit"].includes(id), ...fields,
});
const META_ON = network("meta", { connected: true, accountName: "Jo Moth", places: [{ id: "fb:111", kind: "facebookPage", name: "Moth Press" }, { id: "ig:222", kind: "instagram", name: "@mothpress" }] });
const BOOKS = [
  { id: "nm", slug: "night-moths", title: "Night Moths", retailPrice: 24, description: "<p>Poems for the dark.</p>", photos: [{ url: "https://img.example/a.jpg" }, { url: "https://img.example/b.png" }] },
  { id: "draft", status: "draft", title: "No page yet", photoUrl: "https://img.example/c.jpg" },
];

function fakeService(world: { status: any; posts?: any[]; fail?: Record<string, string> }) {
  world.posts ??= [];
  api.getAllBooks.mockResolvedValue(BOOKS);
  api.getDailyAnalyticsBetween.mockResolvedValue([]);
  api.setChannelPlaces.mockResolvedValue(undefined);
  paid.orders.mockResolvedValue([]);
  api.marketplaces.mockResolvedValue({ enabled: false, places: [], listings: [] });
  api.social.mockImplementation(async (step: string, args: any = {}) => {
    if (world.fail?.[step]) throw Object.assign(new Error(world.fail[step]), { code: "refused" });
    if (step === "status") return world.status;
    if (step === "connect") return { url: `https://signin.example/?network=${args.network}` };
    if (step === "sendCatalog") {
      world.status.networks = world.status.networks.map((n: any) => (n.network === args.network ? { ...n, catalog: { sentAt: "2026-11-04T12:00:00Z", feedUrl: "https://x/f.csv" } } : n));
      return { changed: true };
    }
    if (step === "disconnect") {
      world.status.networks = world.status.networks.map((n: any) => (n.network === args.network ? network(n.network) : n));
      return { disconnected: true };
    }
    if (step === "posts") return { posts: world.posts };
    if (step === "savePost") {
      const post = { id: `p${world.posts!.length + 1}`, bookId: args.bookId, bookTitle: "Night Moths", imageUrl: args.imageUrl, caption: args.caption,
        places: args.placeIds.map((id: string) => ({ id, kind: id.startsWith("ig") ? "instagram" : "facebookPage", name: id })),
        sendAt: args.sendAt || "2026-11-04T12:00:00Z", status: args.sendAt ? "scheduled" : "posted", createdAt: "2026-11-04T12:00:00Z",
        results: args.sendAt ? {} : Object.fromEntries(args.placeIds.map((id: string) => [id, { state: "posted" }])) };
      world.posts!.unshift(post);
      return { post };
    }
    if (step === "cancelPost") { world.posts = world.posts!.map((p) => (p.id === args.id ? { ...p, status: "cancelled" } : p)); return { cancelled: true }; }
    if (step === "retryPost") {
      world.posts = world.posts!.map((p) => (p.id === args.id ? { ...p, status: "posted", results: { "fb:111": { state: "posted" } } } : p));
      return { post: world.posts!.find((p) => p.id === args.id) };
    }
    throw new Error(`unexpected ${step}`);
  });
}

const mount = async (el: any) => {
  const host = document.createElement("div"); document.body.append(host);
  root = createRoot(host);
  act(() => root!.render(h(ToastProvider, null, el)));
  await flush();
};

describe("the words and rules both pages share", () => {
  it("says how a sign-in went, in plain words", () => {
    expect(connectOutcome("connected", "meta")?.text).toMatch(/Facebook & Instagram is connected/);
    expect(connectOutcome("denied", "tiktok")?.tone).toBe("warning");
    expect(connectOutcome("connected", "tiktokads")?.text).toBe("TikTok is connected. Send your products there next.");
    expect(connectOutcome("no_places", "reddit")?.text).toContain("ads.reddit.com");
    expect(connectOutcome("no_places", "pinterest")?.text).toMatch(/no boards/);
    expect(connectOutcome("failed", "meta")?.tone).toBe("danger");
    expect(connectOutcome(null, null)).toBeNull();
  });
  it("lists only connected places, in the channels' order", () => {
    const places = postablePlaces({ enabled: true, networks: [network("tiktok", { connected: true, places: [{ id: "tt:1", kind: "tiktok", name: "Moth" }] }), META_ON] as any });
    expect(places.map((p) => p.id)).toEqual(["fb:111", "ig:222", "tt:1"]);
    expect(postablePlaces({ enabled: false, networks: [META_ON] as any })).toEqual([]);
  });
  it("starts a post with the product's name, a short line and the price", () => {
    const words = starterCaption({ title: "Night Moths", subtitle: "by Jo Moth", price: 24, description: "<p>Poems for the dark.</p>" });
    expect(words).toBe("Night Moths by Jo Moth\n\nPoems for the dark.\n\n$24.00. Link in the post.");
    expect(starterCaption({ title: "Mug", description: "x ".repeat(200) }).split("\n\n")[1].length).toBeLessThanOrEqual(180);
  });
  it("uses the product's photos, never a video, and spots a photo Instagram may refuse", () => {
    expect(postPhotos({ photos: [{ url: "https://a/1.jpg" }, { url: "https://a/v.mp4", type: "video" }], photoUrl: "https://a/1.jpg" })).toEqual(["https://a/1.jpg"]);
    expect(maybeNotJpeg("https://firebasestorage.example/o/books%2Fcover.webp?alt=media")).toBe(true);
    expect(maybeNotJpeg("https://img.example/cover.jpg")).toBe(false);
  });
  it("reads the time box on the press's own clock", () => {
    const ms = Date.parse("2026-11-04T15:30:00Z");
    expect(fromLocalInput(localInputValue(ms))).toBe(new Date(ms).toISOString());
    // The shop's clock (Toronto here), whatever clock this computer is on.
    expect(localInputValue(ms)).toBe("2026-11-04T10:30");
    expect(fromLocalInput("")).toBeNull();
    expect(inFilter({ status: "partly" }, "attention")).toBe(true);
    expect(inFilter({ status: "scheduled" }, "upcoming")).toBe(true);
  });
});

describe("Channels", () => {
  const OFF = { status: { enabled: false, networks: [] } };
  it("with nothing added: every place can be added, and says what it does", async () => {
    fakeService(OFF);
    await mount(h(SalesChannels, { onOpen: vi.fn() }));
    expect(text()).toContain("Nothing sold from other places yet");
    expect([...document.querySelectorAll('[aria-label="Add a place"] [data-channel]')].map((li) => li.getAttribute("data-channel"))).toEqual(["google", "meta", "pinterest", "tiktok", "snapchat", "reddit", "microsoft"]);
    expect(document.querySelector('[aria-label="Selling on"]')).toBeNull();
  });

  it("adds a place by hand: its link, its steps, and it moves to Selling on once the owner says so", async () => {
    fakeService(OFF);
    const onSettingsChange = vi.fn();
    await mount(h(SalesChannels, { onOpen: vi.fn(), onSettingsChange, settings: { channelPlaces: { google: "2026-12-20T10:00:00Z" } } }));
    await visit("snapchat");
    expect(text()).toContain("/social-product-feed.csv");
    expect(button("Connect Snapchat")).toBeUndefined();
    await click("I've added it");
    expect(api.setChannelPlaces).toHaveBeenCalledWith({ google: "2026-12-20T10:00:00Z", snapchat: expect.stringMatching(/^20\d\d-/) });
    expect(onSettingsChange).toHaveBeenCalledWith({ channelPlaces: expect.objectContaining({ snapchat: expect.any(String) }) });
    expect(text()).not.toContain("I've added it");
    await click("← Channels");
    expect(document.querySelector('[aria-label="Selling on"] [data-channel="snapchat"]')).toBeTruthy();
    await visit("snapchat");
    await pick("Snapchat", "Take it off this list");
    expect(api.setChannelPlaces).toHaveBeenLastCalledWith({ google: "2026-12-20T10:00:00Z" });
  });

  it("a save that fails says so and leaves the steps on screen", async () => {
    fakeService(OFF);
    api.setChannelPlaces.mockRejectedValue(new Error("offline"));
    await mount(h(SalesChannels, { onOpen: vi.fn(), place: "reddit", onPlace: vi.fn() }));
    await click("I've added it");
    expect(document.querySelector('[role="alert"]')).toBeTruthy();
    expect(button("I've added it")).toBeTruthy();
  });

  it("lists what a place would refuse, with the button that opens the product", async () => {
    fakeService(OFF);
    api.getAllBooks.mockResolvedValue([...BOOKS, { id: "bare", slug: "bare", title: "Bare Mug", retailPrice: 9, photos: [] }]);
    const onOpenBook = vi.fn();
    await mount(h(SalesChannels, { onOpen: vi.fn(), onOpenBook }));
    expect(text()).toContain("1 product is missing something");
    await click("Fix it");
    expect(text()).toContain("Bare Mug");
    await click("Add a photo");
    expect(onOpenBook).toHaveBeenCalledWith("bare");
  });

  it("sales that can't be read never take the page down", async () => {
    fakeService(OFF);
    paid.orders.mockRejectedValue(new Error("no"));
    await mount(h(SalesChannels, { onOpen: vi.fn() }));
    expect(text()).toContain("Your sales couldn't be read");
    expect(card("google")).toBeTruthy();
  });

  it("connects: the sign-in page opens with a way back to this page", async () => {
    fakeService({ status: { enabled: true, networks: [network("meta"), network("pinterest"), network("tiktok")] } });
    const openSignIn = vi.fn();
    await mount(h(SalesChannels, { onOpen: vi.fn(), openSignIn }));
    await visit("pinterest");
    await click("Connect Pinterest");
    expect(api.social).toHaveBeenCalledWith("connect", { network: "pinterest", returnUrl: expect.stringMatching(/#channels\/pinterest$/) });
    expect(openSignIn).toHaveBeenCalledWith("https://signin.example/?network=pinterest");
  });

  it("connected: the account and its places, send products, create a post, disconnect after asking", async () => {
    const world = { status: { enabled: true, networks: [META_ON, network("pinterest"), network("tiktok")] } };
    fakeService(world);
    const onOpen = vi.fn();
    await mount(h(SalesChannels, { onOpen }));
    expect(card("meta").textContent).toContain("products not sent yet");
    await visit("meta");
    expect(text()).toContain("Connected as Jo Moth");
    expect(text()).toContain("@mothpress");
    await click("Send my products");
    expect(api.social).toHaveBeenCalledWith("sendCatalog", { network: "meta" });
    expect(text()).toContain("Products sent to Facebook & Instagram");
    await click("Create a post");
    expect(onOpen).toHaveBeenCalledWith("socialPosts");
    await pick("Facebook & Instagram", "Send products again");
    await pick("Facebook & Instagram", "Disconnect");
    expect(text()).toContain("Disconnect Facebook & Instagram?");
    const yes = [...document.querySelectorAll('[role="dialog"] button, [role="alertdialog"] button')].find((b) => b.textContent?.trim() === "Disconnect") as HTMLButtonElement;
    await act(async () => { yes.click(); });
    await flush();
    const disconnects = api.social.mock.calls.filter(([s]) => s === "disconnect");
    expect(disconnects).toEqual([["disconnect", { network: "meta" }]]);
  });

  it("Snapchat: products only, and the owner picks which business holds them", async () => {
    const businesses = [{ id: "snap:1", kind: "business", name: "Moth Press" }, { id: "snap:2", kind: "business", name: "Moth Events" }];
    fakeService({ status: { enabled: true, networks: [network("snapchat", { connected: true, accountName: "Moth Press", places: businesses })] } });
    await mount(h(SalesChannels, { onOpen: vi.fn() }));
    await visit("snapchat");
    expect(text()).toContain("Connected to Moth Press.");
    expect(button("Create a post")).toBeUndefined();
    const pickBusiness = async (id: string) => {
      const select = document.querySelector("select") as HTMLSelectElement;
      await act(async () => { select.value = id; select.dispatchEvent(new Event("change", { bubbles: true })); });
      await flush();
    };
    await pickBusiness("snap:2");
    expect(api.social).not.toHaveBeenCalledWith("sendCatalog", expect.anything());
    await click("Send my products");
    expect(api.social).toHaveBeenLastCalledWith("status");
    expect(api.social).toHaveBeenCalledWith("sendCatalog", { network: "snapchat", placeId: "snap:2" });
    expect(text()).toContain("Products sent to Snapchat");
    await pickBusiness("snap:2");
    await pick("Snapchat", "Disconnect");
    expect(text()).toContain("Snapchat keeps the products it has");
  });

  it("TikTok: its product list and its posts connect apart, and by hand still works", async () => {
    fakeService({ status: { enabled: true, networks: [network("tiktok"), network("tiktokads")] } });
    const openSignIn = vi.fn();
    await mount(h(SalesChannels, { onOpen: vi.fn(), openSignIn }));
    await visit("tiktok");
    await click("Connect TikTok");
    expect(api.social).toHaveBeenCalledWith("connect", { network: "tiktokads", returnUrl: expect.stringMatching(/#channels\/tiktok$/) });
    await click("Connect");
    expect(api.social).toHaveBeenCalledWith("connect", { network: "tiktok", returnUrl: expect.stringMatching(/#channels\/tiktok$/) });
    await pick("TikTok", "Add it by hand instead");
    expect(text()).toContain("social-product-feed.csv");
  });

  it("a lost connection asks to connect again", async () => {
    fakeService({ status: { enabled: true, networks: [network("meta", { problem: "lost" }), network("pinterest"), network("tiktok")] } });
    await mount(h(SalesChannels, { onOpen: vi.fn() }));
    expect(card("meta").textContent).toContain("Connection lost");
    await visit("meta");
    expect(button("Connect again")).toBeTruthy();
  });

  it("back from a sign-in: says how it went and takes the word off the address", async () => {
    window.history.replaceState(null, "", "/admin?social=connected&network=meta#channels");
    fakeService({ status: { enabled: true, networks: [META_ON, network("pinterest"), network("tiktok")] } });
    await mount(h(SalesChannels, { onOpen: vi.fn() }));
    expect(text()).toContain("Facebook & Instagram is connected");
    expect(window.location.search).toBe("");
    expect(window.location.hash).toBe("#channels");
  });
});

describe("Social posts", () => {
  it("with nothing connected, points to Channels", async () => {
    fakeService({ status: { enabled: true, networks: [network("meta"), network("pinterest"), network("tiktok")] } });
    const onOpen = vi.fn();
    await mount(h(SocialPosts, { onOpen }));
    expect(text()).toContain("Connect an account to start posting");
    await click("Open Channels");
    expect(onOpen).toHaveBeenCalledWith("channels");
  });

  it("posts a product now: product, photo, words filled in, places, then it shows as posted", async () => {
    const world = { status: { enabled: true, networks: [META_ON, network("pinterest"), network("tiktok")] } };
    fakeService(world);
    await mount(h(SocialPosts, { onOpen: vi.fn(), startWithBook: "nm" }));
    expect(text()).toContain("New post");
    // Only products with a photo are offered, and picking the same one again brings it back.
    await click("Change");
    const offered = [...document.querySelectorAll<HTMLButtonElement>(".rp-pop-picks button")];
    expect(offered).toHaveLength(1);
    expect(offered[0].textContent).toContain("Night Moths");
    await act(async () => { offered[0].click(); });
    const words = document.querySelector("textarea") as HTMLTextAreaElement;
    expect(words.value).toContain("Night Moths");
    expect(words.value).toContain("$24.00");
    // The second photo is a PNG: the square picture is a JPEG, so only with it off does Instagram ticked warn.
    await act(async () => { (document.querySelectorAll(".rp-composer-photos input")[1] as HTMLInputElement).click(); });
    expect(text()).not.toContain("Instagram may refuse this photo");
    const square = () => document.querySelector('[role=switch][aria-label^="Square picture"]') as HTMLButtonElement;
    await act(async () => { square().click(); });
    expect(text()).toContain("Instagram may refuse this photo");
    await act(async () => { square().click(); });
    await act(async () => { (document.querySelectorAll(".rp-composer-photos input")[0] as HTMLInputElement).click(); });
    await click("Post now");
    expect(api.social).toHaveBeenCalledWith("savePost", { bookId: "nm", imageUrl: "https://img.example/a.jpg", caption: words.value, placeIds: ["fb:111", "ig:222"], sendAt: null, tagProduct: true, square: true });
    expect(text()).toContain("Posted.");
  });

  it("schedules for later, lists it under Scheduled, and cancels it after asking", async () => {
    const world = { status: { enabled: true, networks: [META_ON, network("pinterest"), network("tiktok")] } };
    fakeService(world);
    await mount(h(SocialPosts, { onOpen: vi.fn(), startWithBook: "nm" }));
    const later = [...document.querySelectorAll('input[name="post-when"]')][1] as HTMLInputElement;
    await act(async () => { later.click(); });
    await click("Schedule post");
    const call = api.social.mock.calls.find(([s]) => s === "savePost")!;
    expect(typeof call[1].sendAt).toBe("string");
    expect(text()).toContain("Scheduled for");
    expect(text()).toContain("Goes out");
    await act(async () => { (document.querySelector('[aria-label="Actions for the Night Moths post"]') as HTMLButtonElement).click(); });
    await click("Cancel");
    const yes = [...document.querySelectorAll('[role="dialog"] button, [role="alertdialog"] button')].find((b) => b.textContent?.trim() === "Cancel post") as HTMLButtonElement;
    await act(async () => { yes.click(); });
    await flush();
    expect(api.social).toHaveBeenCalledWith("cancelPost", { id: "p1" });
  });

  it("a post a place didn't take comes first with the reason, and Try again in its menu", async () => {
    fakeService({
      status: { enabled: true, networks: [META_ON, network("pinterest"), network("tiktok")] },
      posts: [{ id: "p9", bookId: "nm", bookTitle: "Night Moths", imageUrl: "https://img.example/a.jpg", caption: "Out now", sendAt: "2026-11-04T12:00:00Z", createdAt: "2026-11-04T12:00:00Z",
        status: "failed", places: [{ id: "fb:111", kind: "facebookPage", name: "Moth Press" }], results: { "fb:111": { state: "failed", message: "Facebook & Instagram turned that down." } } }],
    });
    await mount(h(SocialPosts, { onOpen: vi.fn() }));
    expect(text()).toContain("turned that down");
    await act(async () => { (document.querySelector('[aria-label="Actions for the Night Moths post"]') as HTMLButtonElement).click(); });
    await click("Try again");
    expect(api.social).toHaveBeenCalledWith("retryPost", { id: "p9" });
    expect(text()).toContain("Posted.");
  });
});

describe("profile links", () => {
  it("marks the shop's address with where the visit came from", () => {
    expect(profileLink("https://shop.example", PROFILE_LINKS[0])).toBe("https://shop.example/?utm_source=instagram&utm_medium=social&utm_campaign=bio");
    expect(profileLink("https://shop.example/store/?x=1#y", PROFILE_LINKS[2])).toBe("https://shop.example/store/?utm_source=pinterest&utm_medium=social&utm_campaign=profile");
  });
});
