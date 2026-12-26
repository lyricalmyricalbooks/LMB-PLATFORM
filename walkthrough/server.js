// The walkthrough server: the platform's own pages on pretend data, for a person to click through on their own computer
// (`npm run walkthrough`, walkthrough/README.md). It serves the pages' own files from their folders, with three small
// changes made as they are sent (the files on disk are never touched):
//   - signup/config.js        points the sign-in library at a stand-in (stub/) so "Continue with Google" signs in as a
//                             made-up person, and drops the platform project's web settings
//   - waitlist/config.js      turns the pricing on (the plans door and the sign-up page) and drops the platform project
//   - waitlist/firestoreStore.js  keeps waitlist sign-ups in this server's memory
// Everything the pages ask of `/api` goes to the same web door the road test uses (world.js), against a pretend Google
// and a pretend Stripe. The card page is a stand-in for Stripe's too (`/walkthrough/card`). No network call is made.
//
// The path `/` is the start page (startPage.js, plan 9.11): every page as the platform owner and as a press. The control
// room is served at `/control/`, and the stand-in sign-in lets admin@example.com in as if with Google.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { platformWorld } from "./world.js";
import { MAX_IMPORT_BYTES } from "../signup/pressRecord.js";
import { randomSuffix } from "../signup/signup.js";
import { TERMS_VERSION } from "../terms/terms.js";
import { TEST_SHOP } from "../setup/test-shop.js";
import { PORTS, url } from "../demo/config.js";
import { pageAt, publicPages } from "../site/pages/index.js";
import { startPage } from "./startPage.js";
import { statusSummary } from "../status/summary.js";
import { INCIDENTS_RECORD, publicIncidents } from "../control-room/incidents.js";
import { PLANNED_RECORD, publicPlanned } from "../control-room/plannedWork.js";
import { seedRoom } from "./seedRoom.js";
import { inboxPage } from "../demo/practiceServices.js";
import { inviteDoor } from "../signup/inviteDoor.js";
import { goPath } from "../control-room/marketing.js";

const PLATFORM_INBOX = {
  intro: "Every email the platform itself sends lands here instead of anyone's mailbox: sign-in links, waitlist invites, trial and billing notices, support answers and the rest. These are the real emails a press would get. Nothing leaves this computer.",
  empty: "No emails yet. Sign up as a new press, invite someone from the waitlist in the control room, or add a card on a paused shop, and the email shows up here. This page checks again every few seconds.",
};

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const HERE = join(ROOT, "walkthrough");

/** Where setup mode's build lands (apps/shop/vite.setup.config.ts). */
export const SETUP_ADMIN_FOLDER = "apps/shop/dist-setup";

/** Where the live demo shops land (apps/shop/vite.demo.config.ts): the shops "See your own shop" draws. */
export const DEMO_FOLDER = "apps/shop/dist-demo";

/** The public website as site/build.js draws it (the front page is at /waitlist/ here: / is the start page). */
const PUBLIC_PAGES = publicPages();

/** The pages: where each is served and the folder its own files come from. */
export const MOUNTS = Object.freeze({
  "/waitlist/": "waitlist",
  "/signup/": "signup",
  "/join/phones/": "apps/shop/public/starters/phones",
  "/join/": "join",
  "/see-your-shop/": "see-your-shop",
  "/account/": "accounts",
  "/accounts/": "accounts",
  "/help/": "help",
  "/terms/": "terms",
  "/trust/": "trust",
  "/control/pictures/": "apps/shop/public/starters/thumbs",
  "/mail/": "site/mail",
  "/control/": "control-room",
  "/status/": "status",
  "/look/": "walkthrough/look",
  // Setup mode (code plan 18.6): the shop's admin before the shop exists, built by `pnpm run build:setup` in apps/shop.
  "/app/": SETUP_ADMIN_FOLDER,
  "/demo/": DEMO_FOLDER,
});

/** The address of each page the walkthrough is for, with what to expect there. */
export const PAGES = Object.freeze([
  { name: "Start page", path: "/", note: "every page below, as the platform owner and as a press, with who each signs in as" },
  { name: "Control room", path: "/control/", note: "signs in as admin@example.com, the platform owner" },
  { name: "Waitlist", path: "/waitlist/", note: "the waitlist page with the plans and Start your free trial" },
  { name: "Sign up", path: "/signup/", note: "signs in as newcomer@example.com, who has no shop yet" },
  { name: "Account", path: "/account/", note: "signs in as owner@example.com, who has three made-up presses" },
]);

/** The three presses the walkthrough starts with, all owned by owner@example.com. */
export const SEED_PRESSES = Object.freeze([
  { pressName: "Moth Press", address: "moth-press", plan: "both", note: "on its free trial, no card yet" },
  { pressName: "Paper Wasp Press", address: "paper-wasp", plan: "shop", note: "paused until a card is added" },
  { pressName: "Fieldnote Editions", address: "fieldnote", plan: "both", note: "paying monthly, with a card and two paid invoices" },
]);

/** People waiting on the waitlist, for the control room's Sign-ups and the waitlist. */
export const SEED_WAITLIST = Object.freeze([
  { email: "riso@example.com", name: "Rae", press: "Riso Rabbit", plan: "shop", source: "join:go:potters", firstSignedUpAt: "2026-10-20T15:00:00Z" },
  { email: "chapbooks@example.com", name: "Cy", press: "Chapbook Corner", plan: "both", firstSignedUpAt: "2026-10-26T09:30:00Z" },
  { email: "stickers@example.com", name: "", press: "", plan: "stockroom", firstSignedUpAt: "2026-10-28T08:10:00Z" },
  { email: "linocut@example.com", name: "Lou", press: "Linocut Lane", plan: "both", source: "join:go:potters", firstSignedUpAt: "2026-10-21T11:20:00Z" },
  { email: "poems@example.com", name: "Priya", press: "Small Hours Poetry", plan: "shop", firstSignedUpAt: "2026-10-23T16:45:00Z" },
  { email: "comics@example.com", name: "Marco", press: "Gutter Comics", plan: "both", firstSignedUpAt: "2026-10-25T10:05:00Z" },
  { email: "tees@example.com", name: "Jo", press: "Ink & Thread", plan: "shop", source: "join:go:newsletter", firstSignedUpAt: "2026-10-27T19:30:00Z" },
]);

const SEED_OWNER = Object.freeze({ uid: "uid-owner", email: "owner@example.com", email_verified: true, name: "Ada Owner" });

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json" };
const SERVED = /\.(html|js|css|svg|png|webp|jpg|ico)$/;

const CARD_PAGE = (session, shop) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Add a card</title>
<style>body{font:18px/1.5 system-ui,sans-serif;max-width:480px;margin:40px auto;padding:0 16px}button,a{font:inherit;padding:12px 16px;min-height:48px;margin:8px 8px 0 0;display:inline-block;border:2px solid #222;background:#fff;color:#222;text-decoration:none;cursor:pointer}#add{background:#ffe800}</style></head>
<body><h1>Add a card</h1>
<p>This page stands in for the card page. Nothing is charged: the walkthrough uses made-up money.</p>
<button id="add" type="button">Add the test card (Visa ending 4242)</button>
<a href="/account/billing?shop=${encodeURIComponent(shop)}">Not now</a>
<p id="status" role="status"></p>
<script>
document.getElementById("add").addEventListener("click", async () => {
  const status = document.getElementById("status");
  status.textContent = "Adding your card…";
  const answer = await fetch("/walkthrough/card", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session: ${JSON.stringify(session)} }) });
  if (!answer.ok) { status.textContent = "That didn't work. Try again."; return; }
  location.href = "/account/billing?shop=${encodeURIComponent(shop)}&card=added";
});
</script></body></html>
`;

/** A clock that follows real time, shaped like world.js `fakeClock`. */
const realClock = { ms: () => Date.now(), date: () => new Date(), tick() {}, days() {} };

/** The platform's own test shop in the walkthrough: the demo shop (`npm run demo`) on this computer. */
export const WALKTHROUGH_TEST_SHOP = Object.freeze({ ...TEST_SHOP, ownerEmail: "admin@example.com", siteUrl: url(PORTS.shop, "").replace(/\/$/, "") });

/**
 * Makes the platform's pretend world and fills it: three made-up presses for owner@example.com (one on its free trial,
 * one paused until a card is added, one paying with past invoices), the platform's test shop, which is the demo shop,
 * with a passed release check, three more presses with repairs, support requests and the rest (seedRoom.js), and an
 * invite, a help request and health checks for the account and status pages. Returns the world.
 */
export async function seedWalkthrough(world) {
  for (const press of SEED_PRESSES) {
    await world.signup.start(SEED_OWNER, { pressName: press.pressName, plan: press.plan, country: "CA", address: press.address, termsAccepted: true, termsVersion: TERMS_VERSION, sellingToday: "fairs", publishes: "books" });
  }
  await world.shopMaker.sweep();
  const { siteUrl, ...row } = WALKTHROUGH_TEST_SHOP;
  if (!(await world.registry.getShop(row.shopId))) {
    await world.registry.createShop(row.shopId, { ...row, status: "live", createdAt: world.clock.date().toISOString() });
    await world.registry.saveProfile(row.shopId, { ...((await world.registry.getProfile(row.shopId)) ?? {}), siteUrl });
    await world.registry.recordReleaseCheck(row.shopId, { ok: true, finishedAt: world.clock.date().toISOString(), version: "demo" });
  }
  // The general test shop (setup/testShopPlace.js) has no demo of its own on this computer: it shows on the control
  // room's cards with its address in the test project.
  if (!(await world.registry.getShop("test-goods"))) {
    await world.registry.createShop("test-goods", { ...row, shopId: "test-goods", pressName: "Test Goods", publishes: "other", status: "live", createdAt: world.clock.date().toISOString() });
    await world.registry.saveProfile("test-goods", { shopId: "test-goods", sells: "other", siteUrl: "https://lmb-test-goods.web.app" });
    await world.registry.recordReleaseCheck("test-goods", { ok: true, finishedAt: world.clock.date().toISOString(), version: "demo" });
  }
  // The rest of the platform's day, so no control-room page starts empty (seedRoom.js).
  await seedRoom(world);
  await seedHistory(world);
  return world;
}

// The pretend owner has already set up two-step sign-in (plan 14.1), so a paid shop's changes work in the walkthrough.
const OWNER_CLAIMS = Object.freeze({ ...SEED_OWNER, firebase: { sign_in_second_factor: "totp" } });
const DAY_SECONDS = 86_400;

/**
 * What a few weeks of use leaves behind, so no page opens empty: Fieldnote Editions has a card and has paid two months
 * (two invoices), Moth Press has a teammate and an invite waiting, the owner has asked the help desk a question, and
 * every live shop has passed its latest health check (the status page reads those).
 */
async function seedHistory(world) {
  const fieldnote = "fieldnote";
  const sub = [...world.stripe.world.subscriptions.values()].find((one) => one.metadata?.lmb_shop_id === fieldnote);
  if (sub && !sub.default_payment_method) {
    const asked = await world.ask(OWNER_CLAIMS, "POST", "/api/billing/card", { shopId: fieldnote });
    const session = String(asked.body?.url ?? "").split("/").pop();
    if (session) await world.stripeEvent("checkout.session.completed", world.stripe.completeSetup(session));
    const now = Math.floor(world.clock.ms() / 1000);
    world.stripe.addInvoice(sub.id, { created: now - 61 * DAY_SECONDS, total: 1040 });
    world.stripe.addInvoice(sub.id, { created: now - 31 * DAY_SECONDS, total: 1120 });
    await world.stripeEvent("customer.subscription.updated", world.stripe.payMonth(sub.id));
  }
  await world.ask(OWNER_CLAIMS, "POST", "/api/accounts/invite", { shopId: "moth-press", email: "sam@example.com", role: "staff" }).catch(() => {});
  await world.ask(OWNER_CLAIMS, "POST", "/api/support/open", {
    shopId: "moth-press", requestId: "walkthrough-1", subject: "Can I sell one book in two editions?",
    body: "We have a hardcover and a riso edition of the same book. Can they share one page?",
  }).catch(() => {});
  const checkedAt = world.clock.date().toISOString();
  const checks = Object.fromEntries(["pages", "checkout", "webhook", "backup"].map((id) => [id, { ok: true }]));
  // Last night's copies, one shop's two nights old, and the monthly try-out of one of them (services/health/restoreDrill.js).
  const hoursAgo = (hours) => new Date(world.clock.ms() - hours * 3_600_000).toISOString();
  for (const row of await world.registry.listShops()) {
    if (row.status === "live" && !row.health?.checkedAt) await world.registry.updateShop(row.shopId, { health: { ...row.health, checkedAt, ok: true, checks: { ...checks, ...row.health?.checks } } });
    if (row.status !== "live") continue;
    const at = hoursAgo(row.shopId === "driftwood" ? 53 : 9);
    const { health } = await world.registry.getShop(row.shopId);
    const release = row.testShop ? { version: "1.2.146-g9ad3f1c02b67", at: hoursAgo(9), runId: "walk-run-2" } : { version: row.shopId === "driftwood" ? "1.2.118-g41b7d02e9a51" : "1.2.131-g7c0e55b1d3f8", at: hoursAgo(row.shopId === "driftwood" ? 384 : 216), runId: "walk-run-1" };
    await world.registry.updateShop(row.shopId, {
      release, health: { ...health, checks: { ...health.checks, backup: { ok: row.shopId !== "driftwood", memo: { shopAt: at, stockroomAt: at } } } },
      ...(row.shopId === "kestrel" ? { restoreDrill: { at: hoursAgo(20 * 24), ok: true, folder: "walkthrough", counts: { orders: { restored: 212, live: 212 }, books: { restored: 48, live: 48 } } } } : {}),
    });
  }
  // Money: last month's running cost on each paying shop's bill, three months of bills, and one still to be paid.
  const seconds = Math.floor(world.clock.ms() / 1000);
  const lantern = [...world.stripe.world.subscriptions.values()].find((one) => one.metadata?.lmb_shop_id === "lantern-zines");
  if (lantern) {
    Object.assign(world.stripe.pastDue(lantern.id), { total: 808, amount_due: 808 });
    await world.stripeEvent("customer.subscription.updated", world.stripe.subscription(lantern.id));
  }
  // After that event, which writes the billing copy on the registry row afresh.
  const month = new Date(Date.UTC(world.clock.date().getUTCFullYear(), world.clock.date().getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
  for (const [shopId, cents, months] of [["kestrel", 412, 3], ["fieldnote", 620, 0], ["lantern-zines", 308, 3]]) {
    const row = await world.registry.getShop(shopId);
    if (!row) continue;
    await world.registry.updateShop(shopId, { billing: { ...row.billing, lastRunningCost: { month, cents } } });
    const mine = [...world.stripe.world.subscriptions.values()].find((one) => one.metadata?.lmb_shop_id === shopId);
    for (let back = shopId === "lantern-zines" ? 1 : 0; mine && back < months; back += 1) world.stripe.addInvoice(mine.id, { created: seconds - (4 + back * 30) * DAY_SECONDS, total: 500 + cents - back * 40 });
  }
  // The bills the pretend Stripe made by itself get the number and the file every real one has.
  for (const [i, invoice] of [...world.stripe.world.invoices.values()].filter((one) => !one.number).entries()) {
    const own = invoice.parent?.subscription_details?.metadata?.lmb_shop_id;
    Object.assign(invoice, { number: `COL-${String(11 + i).padStart(4, "0")}`, invoice_pdf: `https://pay.stripe.example/invoice/${invoice.id}/pdf`, hosted_invoice_url: `https://invoice.stripe.example/${invoice.id}` }, own === "fieldnote" ? { total: 1120, amount_due: 1120 } : own === "paper-wasp" ? { created: seconds - 40 * DAY_SECONDS } : {});
  }
  // A few of the jobs that run by themselves, as the hosted schedule records them.
  for (const [i, name] of ["health-checks", "web-addresses", "nightly-backups", "self-checks", "closing", "drift-watch", "usage-meters", "running-costs", "income-record", "search-watch", "keep-times", "shop-checkup"].entries()) {
    const startedAt = new Date(world.clock.ms() - (4 + i * 3) * 60_000).toISOString();
    await world.jobRuns.add(name, { name, startedAt, finishedAt: startedAt, ms: 900 + i * 400, ok: true, error: null, summary: "" });
  }
  // Income over time (19.7): a few pretend month-ends so Today's line has a shape, then tonight's real record.
  if (world.incomeHistory) {
    const at = world.clock.date();
    for (const [back, incomeCents, paying] of [[5, 500, 1], [4, 560, 1], [3, 1240, 2], [2, 1310, 2], [1, 2190, 3]]) {
      const end = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() - back + 1, 0, 12));
      const day = end.toISOString().slice(0, 10);
      await world.incomeHistory.set(day, { day, at: end.toISOString(), currency: world.settings.currency, incomeCents, paying, trial: 1, paused: 0, closed: 0, first: back === 5, moves: {} });
    }
    await world.nightly();
  }
}

const readBody = (request) => new Promise((resolve, reject) => {
  let size = 0;
  const chunks = [];
  request.on("data", (chunk) => {
    size += chunk.length;
    if (size > 100_000) {
      reject(Object.assign(new Error("too big"), { status: 413 }));
      request.destroy();
    } else chunks.push(chunk);
  });
  request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
  request.on("error", reject);
});

/** The pages' own files, with the walkthrough's changes. Null when the file isn't one to serve. */
async function fileFor(folder, name) {
  // Setup mode is one page: every address under /app/ that isn't one of its files opens it.
  if (folder === SETUP_ADMIN_FOLDER && !extname(name || "")) name = "setup.html";
  if (folder === DEMO_FOLDER && !extname(name || "")) name = "demo.html";
  const wanted = normalize(name || "index.html");
  if (wanted.startsWith("..") || wanted.includes(`..${sep}`) || /\.test\.js$/.test(wanted) || !SERVED.test(wanted)) return null;
  const path = join(ROOT, folder, wanted);
  let text;
  try {
    text = await readFile(path);
  } catch {
    return null;
  }
  const key = `${folder}/${wanted}`;
  if (key === "signup/config.js") {
    return {
      type: TYPES[".js"],
      body: text.toString("utf8")
        .replace(/export const PLATFORM_FIREBASE = Object\.freeze\(\{[\s\S]*?\}\);/, 'export const PLATFORM_FIREBASE = Object.freeze({ apiKey: "walkthrough", authDomain: "walkthrough.example", projectId: "demo-walkthrough" });')
        .replace(/export const FIREBASE_SDK = ".*";/, 'export const FIREBASE_SDK = "/walkthrough/firebase";')
        .replace(/export const SETUP_ADMIN_URL = ".*";/, 'export const SETUP_ADMIN_URL = "/app/";'),
    };
  }
  if (key === "waitlist/config.js") {
    return {
      type: TYPES[".js"],
      body: text.toString("utf8")
        .replace(/export const WAITLIST_FIREBASE = .*;/, 'export const WAITLIST_FIREBASE = { projectId: "demo-walkthrough", apiKey: "" };')
        .replace(/export const PLANS_URL = .*;/, 'export const PLANS_URL = "/api/plans";')
        .replace(/export const SIGNUP_URL = .*;/, 'export const SIGNUP_URL = "/join/";'),
    };
  }
  if (key === "status/config.js") return { type: TYPES[".js"], body: text.toString("utf8").replace(/export const STATUS_URL = .*;/, 'export const STATUS_URL = "/walkthrough/status";') };
  if (key === "waitlist/firestoreStore.js") return { type: TYPES[".js"], body: await readFile(join(HERE, "stub", "waitlistStore.js")) };
  return { type: TYPES[extname(wanted)] ?? "application/octet-stream", body: text };
}

/**
 * Starts the walkthrough. `port` 0 picks a free one (the tests do). Returns { server, url, world, waitlist, close }.
 */
export async function startWalkthrough({ port = 0, host = "127.0.0.1", world = null, sweepEveryMs = 1000 } = {}) {
  const made = world ?? (await seedWalkthrough(platformWorld({ clock: realClock, suffix: randomSuffix, waitlisted: structuredClone(SEED_WAITLIST) })));
  const waitlist = new Map();
  const sweep = setInterval(() => made.shopMaker.sweep().catch(() => {}), sweepEveryMs);
  sweep.unref();

  const send = (response, status, body, type = "application/json; charset=utf-8", headers = {}) => {
    response.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store", ...headers });
    response.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };

  async function handle(request, response) {
    const { pathname } = new URL(request.url, "http://walkthrough.local");

    if (pathname === "/" || pathname === "/start" || pathname === "/start/") return send(response, 200, startPage({ presses: SEED_PRESSES, waitlist: SEED_WAITLIST }), TYPES[".html"]);

    // The platform's web door, the same one the road test walks.
    if (pathname.startsWith("/api/")) {
      let body;
      if (request.method !== "GET") {
        try {
          const text = await readBody(request);
          body = text ? JSON.parse(text) : {};
        } catch (error) {
          return send(response, error.status ?? 400, { ok: false, message: "That request couldn't be read." });
        }
      }
      // The query rides on the path (`?shopId=…`): the door hands it to the route as `request.query`.
      const { search } = new URL(request.url, "http://walkthrough.local");
      const answer = await made.door({ method: request.method, path: `${pathname}${search}`, headers: request.headers, body });
      // Stripe's card page is pretend here: send the owner to the stand-in.
      if (pathname === "/api/billing/card" && typeof answer.body?.url === "string" && answer.body.url.startsWith("https://checkout.stripe.example/")) {
        const session = answer.body.url.split("/").pop();
        answer.body.url = `/walkthrough/card?session=${encodeURIComponent(session)}&shop=${encodeURIComponent(body?.shopId ?? "")}`;
      }
      return send(response, answer.status, answer.body);
    }

    // The links in the emails to shops: a page, a picture or a way on (control-room/letters.js).
    if (pathname.startsWith("/n/") || pathname.startsWith("/go/")) {
      const { search } = new URL(request.url, "http://walkthrough.local");
      const asked = { method: request.method, path: `${pathname}${search}`, headers: request.headers, body: {}, rawBody: request.method === "POST" ? await readBody(request) : "" };
      const answer = await made.door(pathname.startsWith("/go/") ? goPath(asked, pathname) : asked);
      if (answer.image) return send(response, 200, Buffer.from(answer.image.base64, "base64"), answer.image.type);
      return send(response, answer.status, answer.html ?? answer.body, TYPES[".html"], answer.headers);
    }

    if (pathname.startsWith("/from/")) {
      const { status, headers } = inviteDoor({ method: request.method, path: pathname });
      return send(response, status, "", TYPES[".html"], headers);
    }

    // The pretend upload link for a kept product file (18.7): the real one is a signed link to the platform's bucket.
    if (pathname.startsWith("/walkthrough/uploads/") && request.method === "PUT") {
      const chunks = [];
      let size = 0;
      for await (const chunk of request) {
        size += chunk.length;
        if (size > MAX_IMPORT_BYTES) return send(response, 413, { ok: false });
        chunks.push(chunk);
      }
      const put = await made.stagedFiles.put(pathname.slice("/walkthrough/uploads/".length), Buffer.concat(chunks));
      return send(response, put.status, { ok: put.ok });
    }

    if (pathname.startsWith("/walkthrough/firebase/")) {
      const file = await readFile(join(HERE, "stub", pathname.slice("/walkthrough/firebase/".length).replace(/[^\w.-]/g, "")), "utf8").catch(() => null);
      return file === null ? send(response, 404, "Not found\n", "text/plain") : send(response, 200, file, TYPES[".js"]);
    }

    if (pathname === "/walkthrough/card") {
      const query = new URL(request.url, "http://walkthrough.local").searchParams;
      if (request.method === "GET") return send(response, 200, CARD_PAGE(query.get("session") ?? "", query.get("shop") ?? ""), TYPES[".html"]);
      if (request.method === "POST") {
        const { session } = JSON.parse((await readBody(request)) || "{}");
        const sessions = made.stripe.world.sessions;
        if (!sessions.has(session)) return send(response, 404, { ok: false, message: "There's no card page open for that." });
        const answer = await made.stripeEvent("checkout.session.completed", made.stripe.completeSetup(session));
        return send(response, answer.status, { ok: answer.status === 200 });
      }
    }

    // The status page's one public summary, made from the pretend shops' health checks as status/publish.js would.
    // The platform's own emails (practiceEmail.js), shown as a mailbox would.
    if (pathname === "/inbox" || pathname === "/inbox/") {
      const open = new URL(request.url, "http://walkthrough.local").searchParams.get("open");
      return send(response, 200, inboxPage(made.email.inbox.all(), open, PLATFORM_INBOX), TYPES[".html"]);
    }
    if (pathname === "/walkthrough/status") {
      const incidents = await made.platformState.get(INCIDENTS_RECORD);
      return send(response, 200, { ...statusSummary(await made.registry.listShops(), { now: made.clock.date }), incidents: publicIncidents(incidents?.items, { now: made.clock.date }), planned: publicPlanned((await made.platformState.get(PLANNED_RECORD))?.items, { now: made.clock.date }) });
    }

    if (pathname === "/walkthrough/waitlist" && request.method === "POST") {
      const { id, record } = JSON.parse((await readBody(request)) || "{}");
      if (typeof id !== "string" || !id) return send(response, 400, { ok: false });
      if (!waitlist.has(id)) waitlist.set(id, record);
      return send(response, 200, { ok: true });
    }

    // The pages: /waitlist/, /signup/, /account/ (and /accounts/), /help/, /terms/, /control/, and the Plan & billing page.
    if (pathname === "/account/billing") {
      const page = await fileFor("accounts", "billing.html");
      return send(response, 200, page.body, page.type);
    }
    const mount = Object.keys(MOUNTS).find((prefix) => pathname.startsWith(prefix) || `${pathname}/` === prefix);
    if (mount) {
      if (`${pathname}/` === mount) return send(response, 301, "", TYPES[".html"], { Location: mount });
      const drawn = mount === "/waitlist/" ? PUBLIC_PAGES[pathname.endsWith("/") ? `${pathname}index.html` : pathname] : null;
      if (drawn) return send(response, 200, drawn, TYPES[".html"]);
      const file = await fileFor(MOUNTS[mount], pathname.slice(mount.length));
      if (file) return send(response, 200, file.body, file.type);
      if (mount === "/demo/") return send(response, 503, "The sample shops aren't built yet. Run: cd apps/shop && pnpm install && pnpm run build:setup\n", "text/plain; charset=utf-8");
      if (mount === "/app/") return send(response, 503, "Setup mode isn't built yet. Run: cd apps/shop && pnpm install && pnpm run build:setup\n", "text/plain; charset=utf-8");
    }
    const publicPage = pageAt(pathname, PUBLIC_PAGES);
    if (publicPage) return send(response, 200, publicPage, TYPES[".html"]);
    return send(response, 404, "There's nothing here.\n", "text/plain; charset=utf-8");
  }

  const server = createServer((request, response) => {
    handle(request, response).catch(() => {
      if (!response.headersSent) send(response, 500, { ok: false, message: "Something went wrong on the walkthrough." });
    });
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });
  const { port: actual } = server.address();
  return {
    server, world: made, waitlist, url: `http://${host === "0.0.0.0" ? "localhost" : host}:${actual}`, port: actual,
    close: () => new Promise((resolve) => {
      clearInterval(sweep);
      server.closeAllConnections?.();
      server.close(resolve);
    }),
  };
}
