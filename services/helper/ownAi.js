// Owners bring their own AI (shop helper plan, step 10): someone who already pays for Claude or ChatGPT connects it to
// their shop. It can look things up and prepare a change. The change waits in the shop's Helper, and only a person
// signed in to the admin can say yes, so nothing here changes a shop. It costs the shop nothing: the owner's own AI
// does the thinking.
//
// It speaks the open connection those apps use (MCP over HTTPS, with OAuth sign-in and PKCE):
//   GET  /.well-known/oauth-protected-resource/api/ai/mcp    where to sign in
//   GET  /.well-known/oauth-authorization-server/api/ai      the sign-in's addresses
//   POST /api/ai/register    an app introduces itself. Nothing is kept: only return addresses on KNOWN are accepted.
//   (the app opens /account/connect-ai.html, where the owner signs in and says yes: `preview`, `approve`)
//   POST /api/ai/token       the one-time code (10 minutes, PKCE) becomes a key for that one shop
//   POST /api/ai/mcp         the connection itself
//
// What it can see: products, stock, collections, and sales and other figures as numbers. Never a customer, an order's details, a payment or a message,
// so words written by a customer can't reach an AI that prepares changes. Keys and codes are kept as fingerprints. A
// key ends when the owner removes it, when the person who made it stops being an owner, or after 60 days unused.
//
//   createOwnAi({ store, helper, roleIn, registry, shopData, platformUrl, now })
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { SignupError, personOf } from "../../signup/signup.js";

export const CODE_MINUTES = 10;
export const UNUSED_DAYS = 60;
export const PER_MINUTE = 60;
export const MAX_LINKS = 10;
/** The addresses `handle` answers. The page's own calls (preview, approve) go through the signed-in door instead. */
export const OWN_AI_PATHS = /^\/api\/ai\/(mcp|register|token)$|^\/\.well-known\/oauth-(protected-resource\/api\/ai\/mcp|authorization-server\/api\/ai)$/;
const WAIT_MS = 8000;
const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];
const PRODUCTS_A_PAGE = 50;
const MAX_ORDERS = 5000;
const DAY = 86_400_000;

const hashOf = (text) => createHash("sha256").update(String(text), "utf8").digest("hex");
const text = (value, max) => String(value ?? "").trim().slice(0, max);
const header = (headers, name) => {
  const found = Object.entries(headers ?? {}).find(([key]) => key.toLowerCase() === name);
  return typeof found?.[1] === "string" ? found[1] : "";
};

/** The apps an owner can connect, by the exact address each one is sent back to. No other address ever gets a code. */
const KNOWN = [
  { id: "claude", name: "Claude", fits: (u) => u.protocol === "https:" && ["claude.ai", "claude.com"].includes(u.host) && u.pathname === "/api/mcp/auth_callback" },
  { id: "chatgpt", name: "ChatGPT", fits: (u) => u.protocol === "https:" && u.host === "chatgpt.com" && (/^\/connector\/oauth\/[A-Za-z0-9_-]{1,100}$/.test(u.pathname) || u.pathname === "/connector_platform_oauth_redirect") },
  { id: "claude-code", name: "Claude Code", local: true, fits: (u) => u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname) && u.pathname === "/callback" },
];
export function appAt(address) {
  try {
    const url = new URL(String(address));
    if (url.username || url.password || url.hash || url.search) return null;
    return KNOWN.find((app) => app.fits(url)) ?? null;
  } catch {
    return null;
  }
}

const IDS = { type: "array", items: { type: "string" }, description: "Product ids from find_products." };
const DATE = { type: "string", description: "YYYY-MM-DD" };
const TOOLS = [
  {
    name: "shop_overview", title: "Shop overview",
    description: "The shop's name and address, how many products it has, and its paid orders and money for the last 7, 30 and 90 days, with how many orders wait to be sent.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "find_products", title: "Find products",
    description: "Products with their id, price, stock, sizes, and how many sold in the last 30 and 90 days. Give search to look by name. Pass next back as after for more.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: { search: { type: "string", description: "Part of the product's name." }, sort: { type: "string", enum: ["name", "best_selling", "lowest_stock"] }, after: { type: "string" } },
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "look_up", title: "Look something up",
    description: "Figures from the shop's own records, already worked out: read them, don't add them up. what is one of: "
      + "\"sales\" (orders and money between from and to; groupBy product, day, week, month, weekday, code or country; compareFrom and compareTo for an earlier period; productId for one product), "
      + "\"codes\" (what each discount code brought in), \"customers\" (how many, new and returning; never who), \"margins\" (cost, price and what each product earns), "
      + "\"orders\" (find: an order's number, \"waiting\" for what still has to be sent with everything to pack, or \"refunded\" or \"latest\" with dates; never who ordered), \"stock_history\" (needs productId), \"reviews\" (scores), \"results\" (what each sale, price and code did), \"past_bookings\" (visits and money kept), "
      + "\"can_do\" (every kind of change prepare_change accepts beyond the five it names, with the details each needs, and the shop's collections and other lists with their ids). All but orders, margins, reviews, results and can_do need from and to.",
    inputSchema: {
      type: "object", additionalProperties: false, required: ["what"],
      properties: {
        what: { type: "string", enum: ["sales", "codes", "customers", "margins", "stock_history", "reviews", "results", "past_bookings", "orders", "can_do"] },
        from: DATE, to: DATE, compareFrom: DATE, compareTo: DATE, productId: { type: "string" }, find: { type: "string" },
        groupBy: { type: "string", enum: ["none", "product", "day", "week", "month", "weekday", "code", "country"] },
      },
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "prepare_change", title: "Prepare a change",
    description: "Prepares ONE change for the owner. It does not happen: it waits in the shop's Helper until the owner says yes there. Always tell the owner that. "
      + "product.update needs items. product.draft needs title and price, and stays hidden until published. sale.start needs productIds and percentOff, with startsAt and endsAt if given. sale.end needs productIds. "
      + "discount.create needs code, type and value, with startDate, expiryDate and usageLimit if given. For anything else (collections, tags, sizes, launch days, offers, opening hours, the website's draft, blog drafts and more) call look_up with can_do first, then give its action and put its details in details. Never invent a price, number or date: ask the owner.",
    inputSchema: {
      type: "object", additionalProperties: false, required: ["action"],
      properties: {
        action: { type: "string", description: "product.update, product.draft, sale.start, sale.end, discount.create, or one from look_up can_do." },
        details: { type: "object", description: "For an action from can_do: its details by name. Several ids go in one value with commas between them.", additionalProperties: { type: "string" } },
        items: {
          type: "array", description: "For product.update: one entry for each product or size.",
          items: {
            type: "object", additionalProperties: false, required: ["productId", "set"],
            properties: {
              productId: { type: "string" }, variantId: { type: "string", description: "A size, colour or edition's id. Leave out for the product itself." },
              set: {
                type: "object", additionalProperties: false, description: "Only the fields that change.",
                properties: {
                  title: { type: "string" }, description: { type: "string" }, metaTitle: { type: "string", description: "The title Google shows." }, metaDescription: { type: "string", description: "The words Google shows." },
                  price: { type: "string" }, stock: { type: "string", description: "The new total, or +3 or -2 to add or take away." },
                },
              },
            },
          },
        },
        productIds: IDS, percentOff: { type: "number" }, startsAt: DATE, endsAt: DATE,
        title: { type: "string" }, description: { type: "string" }, price: { type: "string" }, stock: { type: "string" },
        code: { type: "string" }, type: { type: "string", enum: ["percentage", "fixed"] }, value: { type: "number" }, startDate: DATE, expiryDate: DATE, usageLimit: { type: "integer" },
      },
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
];
const INSTRUCTIONS = "This is the owner's own online shop. Look things up with shop_overview, find_products and look_up, and prepare changes with prepare_change. A prepared change waits in the shop's Helper for the owner's yes: say so, and never say it is done. "
  + "You can't see who customers are or read messages, and you can't refund, charge, delete, publish, email anyone or change payment, tax, team or sign-in settings: those are done by hand in the shop.";

const DISPATCHED = ["shipped", "out_for_delivery", "delivered", "collected"];
function givenBack(order) {
  const total = Number(order.total) || 0, minor = Number(order.refundedAmountMinor) || 0, expected = Number(order.expectedAmountMinor) || 0;
  if (minor <= 0 || total <= 0) return 0;
  return Math.min(total, expected > 0 ? (total * minor) / expected : minor / 100);
}
/** Sales as numbers only, counted as the shop's own helper counts them (apps/shop/functions/shopAsk.js salesFrom). */
export function salesFrom(orders, now) {
  const sold = { 30: {}, 90: {} };
  const totals = Object.fromEntries([7, 30, 90].map((days) => [days, { orders: 0, money: 0 }]));
  let waitingToSend = 0;
  for (const order of orders) {
    if (order.paymentStatus !== "paid" || order.isTest === true) continue;
    if (!DISPATCHED.includes(order.fulfillmentStatus) && order.status !== "completed" && order.status !== "cancelled") waitingToSend += 1;
    const age = (now.getTime() - Date.parse(order.createdAt || "")) / DAY;
    for (const days of [7, 30, 90]) {
      if (!(age <= days)) continue;
      totals[days].orders += 1;
      totals[days].money = Math.round((totals[days].money + (Number(order.total) || 0) - givenBack(order)) * 100) / 100;
      if (!sold[days]) continue;
      for (const item of order.items || []) sold[days][item.id] = (sold[days][item.id] || 0) + (Number(item.quantity) || 1);
    }
  }
  return { sold, totals, waitingToSend };
}

/** Stored links and codes: ownAiLinks and ownAiCodes in the platform project. */
export function firestoreOwnAi(firestore) {
  const rows = async (where, limit) => (await firestore.query("ownAiLinks", { where, limit })).map((row) => row.data);
  return {
    get: (id) => firestore.get(`ownAiLinks/${id}`),
    put: (id, link) => firestore.set(`ownAiLinks/${id}`, link),
    byKey: async (hash) => (await rows([["keyHash", "==", hash]], 1))[0] ?? null,
    byShop: (shopId) => rows([["shopId", "==", shopId], ["status", "==", "active"]], 100),
    putCode: (hash, code) => firestore.set(`ownAiCodes/${hash}`, code),
    /** Marks a code used and answers it as it was before, in one step, so two calls can't both be first. */
    useCode: (hash, at) => firestore.transaction(async (tx) => {
      const code = await tx.get(`ownAiCodes/${hash}`);
      if (code && !code.usedAt) tx.set(`ownAiCodes/${hash}`, { ...code, usedAt: at });
      return code;
    }),
  };
}

export function createOwnAi({
  store, helper, roleIn, registry, shopData, platformUrl, now = () => new Date(),
  sleep = (ms) => new Promise((done) => setTimeout(done, ms)), waitMs = WAIT_MS, newId = (bytes) => randomBytes(bytes).toString("base64url"),
}) {
  const site = String(platformUrl ?? "").replace(/\/+$/, "");
  const address = `${site}/api/ai/mcp`;
  const issuer = `${site}/api/ai`;
  const at = () => now().toISOString();
  const stale = (link) => now().getTime() - Date.parse(link.lastUsedAt ?? link.createdAt) > UNUSED_DAYS * DAY;
  const counts = new Map();

  /** Why this shop can't have its own AI connected right now, or "". */
  async function closed(shopId) {
    const row = await registry.getShop(shopId);
    if (!row) return "We couldn't find that shop.";
    const status = await helper.statusOf(shopId, row);
    if (status.offForAll) return "The Helper is off for every shop on Colophon right now. Try again later.";
    if (!status.available) return "The shop helper isn't open for this shop yet.";
    if (status.stopped) return "This shop is paused or has a bill to pay first.";
    return status.on ? "" : "Turn on the Helper in this shop first. You'll find it in the shop's menu.";
  }
  const pageProblem = "This link is missing something. Go back to your AI and connect again.";
  /** The checks both the page and the yes make on what the AI app sent. */
  function asked({ returnAddress, challenge, method, state } = {}) {
    const app = appAt(returnAddress);
    if (!app) throw new SignupError(400, "We don't know the app that sent you here, so we stopped.");
    if (method !== "S256" || !/^[A-Za-z0-9_-]{43}$/.test(String(challenge ?? ""))) throw new SignupError(400, pageProblem);
    if (state !== undefined && (typeof state !== "string" || state.length > 2000)) throw new SignupError(400, pageProblem);
    return app;
  }
  async function ownerOf(claims, shopId) {
    const person = personOf(claims);
    if (typeof shopId !== "string" || !/^[a-z0-9][a-z0-9-]{1,62}$/.test(shopId)) throw new SignupError(400, "Pick a shop.");
    if ((await roleIn(person, shopId)) !== "owner") throw new SignupError(403, "Only the shop's owner can connect an AI.");
    return person;
  }

  const oauthError = (status, error, description) => ({ status, body: { error, error_description: description } });

  function register(body) {
    const addresses = Array.isArray(body?.redirect_uris) ? body.redirect_uris : [];
    const apps = addresses.map(appAt);
    if (!addresses.length || addresses.length > 10 || apps.some((app) => !app || app.id !== apps[0].id)) return oauthError(400, "invalid_redirect_uri", "Only Claude and ChatGPT can connect for now.");
    return {
      status: 201,
      body: { client_id: apps[0].id, client_name: apps[0].name, redirect_uris: addresses, token_endpoint_auth_method: "none", grant_types: ["authorization_code"], response_types: ["code"] },
    };
  }

  async function token(request) {
    const form = /json/i.test(header(request.headers, "content-type")) ? request.body ?? {} : Object.fromEntries(new URLSearchParams(request.rawBody ?? ""));
    if (form.grant_type !== "authorization_code") return oauthError(400, "unsupported_grant_type", "Connect again.");
    const wrong = oauthError(400, "invalid_grant", "That code isn't valid any more. Connect again.");
    if (typeof form.code !== "string" || !form.code) return wrong;
    const codeHash = hashOf(form.code);
    const code = await store.useCode(codeHash, at());
    if (!code) return wrong;
    if (code.usedAt) {
      // Used twice: someone else has the code, so the key made from it is taken back.
      const link = await store.get(code.linkId);
      if (link?.status === "active") await end(link, "Colophon: its code was used twice");
      return wrong;
    }
    const proof = createHash("sha256").update(String(form.code_verifier ?? ""), "utf8").digest("base64url");
    const proven = proof.length === code.challenge.length && timingSafeEqual(Buffer.from(proof), Buffer.from(code.challenge));
    if (!proven || code.expiresAt < at() || form.redirect_uri !== code.returnAddress) return wrong;
    const key = `cai_${newId(32)}`;
    await store.put(code.linkId, { id: code.linkId, shopId: code.shopId, app: code.app, name: code.name, by: code.by, keyHash: hashOf(key), createdAt: at(), lastUsedAt: at(), status: "active" });
    return { status: 200, headers: { Pragma: "no-cache" }, body: { access_token: key, token_type: "Bearer", scope: "shop" } };
  }

  const end = (link, by) => store.put(link.id, { ...link, status: "removed", keyHash: null, removedAt: at(), removedBy: by });

  /** The live link behind a key, or null. */
  async function linkOf(request) {
    const key = /^Bearer\s+(cai_[A-Za-z0-9_-]{20,100})$/i.exec(header(request.headers, "authorization"))?.[1];
    const link = key ? await store.byKey(hashOf(key)) : null;
    if (!link || link.status !== "active") return null;
    if (stale(link)) { await end(link, "Colophon: not used for a while"); return null; }
    if ((await roleIn({ email: link.by }, link.shopId)) !== "owner") { await end(link, "Colophon: its owner left the shop"); return null; }
    // Once a day is enough to know it is in use.
    if (link.lastUsedAt.slice(0, 10) !== at().slice(0, 10)) await store.put(link.id, { ...link, lastUsedAt: at() });
    return link;
  }

  function tooMany(link) {
    const minute = Math.floor(now().getTime() / 60_000);
    const mine = counts.get(link.id);
    if (counts.size > 5000) counts.clear();
    const used = mine?.minute === minute ? mine.used + 1 : 1;
    counts.set(link.id, { minute, used });
    return used > PER_MINUTE;
  }

  const books = async (shopId) => (await shopData.list(shopId, "books")).filter((row) => row.data.status !== "archived");
  const sales = async (shopId) => salesFrom((await shopData.find(shopId, "orders", { where: [["createdAt", ">=", new Date(now().getTime() - 90 * DAY).toISOString()]], limit: MAX_ORDERS })).map((row) => row.data), now());

  const DO = {
    async shop_overview(link) {
      const [row, website, products, { totals, waitingToSend }] = await Promise.all([
        registry.getShop(link.shopId), shopData.get(link.shopId, "settings/website").catch(() => null), books(link.shopId), sales(link.shopId),
      ]);
      const live = products.filter((p) => p.data.status === "published").length;
      return {
        name: row?.pressName ?? website?.storeName ?? link.shopId, currency: website?.currency ?? row?.currency ?? null,
        products: { all: products.length, live }, paidOrders: { last7Days: totals[7], last30Days: totals[30], last90Days: totals[90] }, ordersWaitingToSend: waitingToSend,
      };
    },
    async find_products(link, { search = "", sort = "name", after = "" } = {}) {
      const [rows, { sold }] = await Promise.all([books(link.shopId), sales(link.shopId)]);
      const words = text(search, 100).toLowerCase().split(/\s+/).filter(Boolean);
      const found = rows.filter(({ data }) => words.every((word) => String(data.title ?? "").toLowerCase().includes(word))).map(({ id, data }) => {
        const counted = data.trackInventory === true;
        const sizes = (Array.isArray(data.variants) ? data.variants : []).filter(Boolean).map((v) => ({ id: v.id, name: text(v.name ?? v.title, 80), price: v.price ?? null, ...(counted ? { stock: Number(v.stockLevel ?? v.stock) || 0 } : {}) }));
        const stock = sizes.length ? sizes.reduce((sum, size) => sum + (size.stock ?? 0), 0) : Number(data.stockLevel) || 0;
        return {
          id, name: text(data.title, 200), status: data.status || "draft", price: data.retailPrice ?? null, ...(counted ? { stock } : {}),
          ...(data.isOnSale ? { salePrice: data.salePrice ?? null } : {}), sold30: sold[30][id] || 0, sold90: sold[90][id] || 0,
          ...(data.description ? { description: text(data.description, words.length ? 4000 : 200) } : {}),
          ...(data.metaTitle ? { googleTitle: text(data.metaTitle, 120) } : {}), ...(data.metaDescription ? { googleWords: text(data.metaDescription, 320) } : {}),
          ...(sizes.length ? { sizes: sizes.slice(0, 60) } : {}),
        };
      });
      const by = { best_selling: (a, b) => b.sold30 - a.sold30 || b.sold90 - a.sold90, lowest_stock: (a, b) => (a.stock ?? Infinity) - (b.stock ?? Infinity) || 0 }[sort];
      found.sort((a, b) => (by ? by(a, b) || 0 : 0) || a.name.localeCompare(b.name) || (a.id < b.id ? -1 : 1));
      const from = after ? found.findIndex((p) => p.id === after) + 1 : 0;
      const products = found.slice(from, from + PRODUCTS_A_PAGE);
      return { products, found: found.length, ...(from + PRODUCTS_A_PAGE < found.length ? { next: products.at(-1).id } : {}) };
    },
    /** Handed to the shop's own server, which checks it and writes down exactly what would change (functions/appRequests.js). */
    async prepare_change(link, args) {
      const prepared = await askShop(link, "helper.propose", args);
      return prepared === undefined
        ? { next: "The shop is still preparing it. Nothing has changed. The owner can look in the shop's Helper, under Activity, in a minute." }
        : { prepared, next: "Nothing has changed yet. It waits in the shop's Helper, under Activity, until the owner says yes there." };
    },
    /** Read by the shop's own server too: the same look-ups its Helper uses (functions/shopLookups.js). */
    async look_up(link, args) {
      const found = await askShop(link, "helper.look", args);
      if (found === undefined) throw new SignupError(400, "The shop is taking long to answer. Try again in a minute.");
      return found;
    },
  };

  /** Asks the shop's own server through a request it answers on the same record. Undefined: not answered in time. */
  async function askShop(link, op, input) {
    const path = `appRequests/ai_${newId(12)}`;
    await shopData.create(link.shopId, path, { op, appId: link.id, appName: link.name, input, createdAt: at() });
    for (let waited = 0; ; waited += 500) {
      const answer = await shopData.get(link.shopId, path);
      if (answer?.status === "done") return answer.result;
      if (answer?.status) throw new SignupError(400, answer.reason || "The shop couldn't do that.");
      if (waited >= waitMs) return undefined;
      await sleep(500);
    }
  }

  async function answer(link, message) {
    const { id, method, params = {} } = message;
    const result = (value) => ({ jsonrpc: "2.0", id, result: value });
    if (method === "initialize") {
      return result({
        protocolVersion: VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : VERSIONS[0],
        capabilities: { tools: {} }, serverInfo: { name: "colophon-shop", title: "Colophon shop", version: "1.0.0" }, instructions: INSTRUCTIONS,
      });
    }
    if (method === "ping") return result({});
    if (method === "tools/list") return result({ tools: TOOLS });
    if (method !== "tools/call") return { jsonrpc: "2.0", id, error: { code: -32601, message: "That isn't something this shop can do." } };
    const run = Object.hasOwn(DO, params.name) ? DO[params.name] : null;
    if (!run) return { jsonrpc: "2.0", id, error: { code: -32602, message: "There's no such tool." } };
    const said = (words, isError = false) => result({ content: [{ type: "text", text: words }], ...(isError ? { isError } : {}) });
    const args = params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments) ? params.arguments : {};
    if (JSON.stringify(args).length > 200_000) return said("That's too much for one change. Send fewer products at a time.", true);
    try {
      const problem = await closed(link.shopId);
      if (problem) return said(problem, true);
      return said(JSON.stringify(await run(link, args)));
    } catch (error) {
      if (error?.status < 500) return said(error.message, true);
      console.error(`ownAi: ${params.name} failed for ${link.shopId}: ${error?.message ?? error}`);
      return said("The shop couldn't be reached. Try again in a minute.", true);
    }
  }

  async function mcp(request) {
    if (request.method !== "POST") return { status: 405, headers: { Allow: "POST" }, body: { error: "Use POST." } };
    const link = await linkOf(request);
    if (!link) {
      return { status: 401, headers: { "WWW-Authenticate": `Bearer resource_metadata="${site}/.well-known/oauth-protected-resource/api/ai/mcp"` }, body: { error: "invalid_token", error_description: "Connect your shop again." } };
    }
    if (tooMany(link)) return { status: 429, headers: { "Retry-After": "60" }, body: { error: "Too many calls. Wait a minute." } };
    const message = request.body;
    if (!message || typeof message !== "object" || Array.isArray(message) || message.jsonrpc !== "2.0" || typeof message.method !== "string") {
      return { status: 400, body: { jsonrpc: "2.0", id: null, error: { code: -32600, message: "That isn't a request." } } };
    }
    if (message.id === undefined || message.id === null) return { status: 202, body: {} };
    return { status: 200, body: await answer(link, message) };
  }

  const shown = ({ id, name, by, createdAt, lastUsedAt }) => ({ id, name, by, createdAt, lastUsedAt });

  return {
    address,
    /** Everything an AI app calls. Null when the path isn't one of these. */
    async handle(request) {
      const path = String(request.path ?? "").replace(/\/+$/, "");
      const only = (method, run) => (request.method === method ? run() : { status: 405, headers: { Allow: method }, body: { error: `Use ${method}.` } });
      if (path === "/api/ai/mcp") return mcp(request);
      if (path === "/api/ai/register") return only("POST", () => register(request.body));
      if (path === "/api/ai/token") return only("POST", () => token(request));
      if (path === "/.well-known/oauth-protected-resource/api/ai/mcp") {
        return only("GET", () => ({ status: 200, body: { resource: address, authorization_servers: [issuer], scopes_supported: ["shop"], bearer_methods_supported: ["header"], resource_name: "Your Colophon shop" } }));
      }
      if (path === "/.well-known/oauth-authorization-server/api/ai") {
        return only("GET", () => ({
          status: 200,
          body: {
            issuer, authorization_endpoint: `${site}/account/connect-ai.html`, token_endpoint: `${issuer}/token`, registration_endpoint: `${issuer}/register`,
            scopes_supported: ["shop"], response_types_supported: ["code"], grant_types_supported: ["authorization_code"], code_challenge_methods_supported: ["S256"], token_endpoint_auth_methods_supported: ["none"],
          },
        }));
      }
      return null;
    },

    /** What the page shows the owner before they say yes. */
    async preview(claims, args = {}) {
      const app = asked(args);
      await ownerOf(claims, args.shopId);
      const row = await registry.getShop(args.shopId);
      return { app: { id: app.id, name: app.name, local: app.local === true, goesTo: new URL(args.returnAddress).host }, shopId: args.shopId, shopName: row?.pressName ?? args.shopId, problem: await closed(args.shopId) };
    },

    /** The owner's yes: where to send them back to, with a one-time code. */
    async approve(claims, args = {}) {
      const app = asked(args);
      const person = await ownerOf(claims, args.shopId);
      const problem = await closed(args.shopId);
      if (problem) throw new SignupError(409, problem);
      if ((await store.byShop(args.shopId)).length >= MAX_LINKS) throw new SignupError(409, "This shop has 10 AIs connected already. Remove one in the shop's Helper settings first.");
      const code = newId(32);
      await store.putCode(hashOf(code), {
        linkId: `ai-${newId(12)}`, shopId: args.shopId, app: app.id, name: app.name, by: person.email, challenge: args.challenge, returnAddress: args.returnAddress,
        createdAt: at(), expiresAt: new Date(now().getTime() + CODE_MINUTES * 60_000).toISOString(), usedAt: null,
      });
      const back = new URL(args.returnAddress);
      back.searchParams.set("code", code);
      if (args.state) back.searchParams.set("state", args.state);
      return { redirect: back.href };
    },

    /** The shop's own list, for its Helper settings (through the helper's shop door). */
    async links(shopId) {
      return { address, links: (await store.byShop(shopId)).filter((link) => !stale(link)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(shown) };
    },
    async unlink(shopId, id, by) {
      const link = /^ai-[A-Za-z0-9_-]{8,40}$/.test(String(id)) ? await store.get(id) : null;
      if (!link || link.shopId !== shopId) throw new SignupError(404, "That AI isn't connected any more.");
      if (link.status === "active") await end(link, text(by, 200));
      return this.links(shopId);
    },
  };
}

export function ownAiRoutes(ownAi) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "POST /api/ai/preview": (claims, request) => ownAi.preview(claims, body(request)),
    "POST /api/ai/approve": (claims, request) => ownAi.approve(claims, body(request)),
  };
}
