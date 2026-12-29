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
  {
    name: "shop_notices", title: "Shop notices",
    description: "Current alerts and items needing the owner's attention (low stock, ending sales, waiting items), with no customer details.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "shop_rules_and_goals", title: "Shop rules and goals",
    description: "The owner's saved rules (never on sale, keep stock, notes), active shop goals, and daily routine settings.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "list_pending", title: "List pending proposals and plans",
    description: "Prepared changes and multi-step plans in the shop's Helper. Defaults to items waiting for the owner's yes.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: {
        status: { type: "string", enum: ["waiting", "done", "all"], description: "Which items to list (defaults to waiting)." },
        limit: { type: "integer", minimum: 1, maximum: 50, description: "How many items to return (defaults to 20, max 50)." },
      },
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "prepare_job", title: "Prepare a multi-step plan",
    description: "Prepares a multi-step plan (1 to 10 changes, optionally scheduled on YYYY-MM-DD dates, with an optional goal) for the owner. Nothing happens until the owner says yes in the shop's Helper under Activity. Always tell the owner that.",
    inputSchema: {
      type: "object", additionalProperties: false, required: ["title", "steps"],
      properties: {
        title: { type: "string", description: "Short plain-word title for the plan." },
        steps: {
          type: "array", maxItems: 10,
          description: "1 to 10 changes, each with an action, optional YYYY-MM-DD date (on), and details.",
          items: {
            type: "object", additionalProperties: false, required: ["action"],
            properties: {
              on: DATE,
              action: { type: "string", description: "An action from prepare_change or look_up can_do." },
              details: { type: "object", description: "Details for this step by name." },
            },
          },
        },
        goal: {
          type: "object", additionalProperties: false,
          description: "Optional goal this plan works toward.",
          properties: {
            measure: { type: "string", enum: ["clear_stock", "sell", "earn", "orders"] },
            target: { type: "number" },
            by: DATE,
            productIds: IDS,
          },
        },
      },
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "prepare_remember", title: "Prepare a rule to remember",
    description: "Prepares one rule for the shop's Helper to remember (never_sale, keep_stock, or note). Nothing is saved until the owner says yes in the shop's Helper under Activity. Always tell the owner that.",
    inputSchema: {
      type: "object", additionalProperties: false, required: ["kind"],
      properties: {
        kind: { type: "string", enum: ["never_sale", "keep_stock", "note"], description: "What kind of rule to prepare." },
        productId: { type: "string", description: "Product id from find_products (required for never_sale and keep_stock)." },
        minimum: { type: "integer", minimum: 1, maximum: 10000, description: "Minimum stock to keep on hand (required for keep_stock)." },
        text: { type: "string", description: "Short plain-word note to remember (required for note, up to 200 characters)." },
      },
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
];

const RESOURCES = [
  {
    uri: "shop://overview",
    name: "Shop overview",
    description: "Shop name, product counts, paid orders and revenue for the last 7, 30 and 90 days, and orders waiting to be sent.",
    mimeType: "application/json",
  },
  {
    uri: "shop://notices",
    name: "Shop notices",
    description: "Current shop alerts and items needing attention, with no customer details.",
    mimeType: "application/json",
  },
  {
    uri: "shop://rules-and-goals",
    name: "Shop rules and goals",
    description: "The owner's saved rules, active goals, and routine settings.",
    mimeType: "application/json",
  },
  {
    uri: "shop://pending",
    name: "Pending proposals and plans",
    description: "Prepared changes and multi-step plans waiting for the owner's yes.",
    mimeType: "application/json",
  },
];

const PROMPTS = [
  {
    name: "weekly_review",
    title: "Weekly shop review",
    description: "Review this week's sales, notices, goals, and waiting proposals, then prepare helpful next steps for the owner.",
    arguments: [
      { name: "focus", description: "Optional area to focus on (for example: stock, sales, or goals).", required: false },
    ],
  },
  {
    name: "slow_stock_plan",
    title: "Slow stock plan",
    description: "Find slow-moving stocked products, check owner rules, and prepare a multi-step clearance plan.",
    arguments: [
      { name: "days", description: "Optional lookback window in days (for example: 30 or 90).", required: false },
    ],
  },
  {
    name: "seo_checkup",
    title: "Search visibility checkup",
    description: "Check published products for missing search titles or descriptions and prepare clean updates.",
    arguments: [
      { name: "search", description: "Optional product name filter to narrow the checkup.", required: false },
    ],
  },
];

const PROMPT_BUILDERS = {
  weekly_review(args = {}) {
    const focus = text(args.focus, 120);
    return {
      description: PROMPTS[0].description,
      messages: [{
        role: "user",
        content: {
          type: "text",
          text: [
            "Run a calm weekly shop review for the owner in plain words.",
            focus ? `Pay special attention to: ${focus}.` : "",
            "1. Call shop_overview, shop_notices, shop_rules_and_goals, and list_pending.",
            "2. Call look_up with what \"sales\" for the last 7 days compared with the 7 days before that.",
            "3. Summarize sales, active notices, goal progress, and anything waiting for approval.",
            "4. Suggest clear next steps and offer to prepare them using prepare_change, prepare_job, or prepare_remember.",
            "Never invent prices or dates, and always remind the owner that prepared items wait for their yes in the shop's Helper under Activity.",
          ].filter(Boolean).join(" "),
        },
      }],
    };
  },
  slow_stock_plan(args = {}) {
    const rawDays = String(args.days ?? "").trim();
    const days = /^[0-9]{1,3}$/.test(rawDays) ? Math.min(365, Math.max(7, Number(rawDays))) : 90;
    return {
      description: PROMPTS[1].description,
      messages: [{
        role: "user",
        content: {
          type: "text",
          text: [
            `Find slow-moving stocked products over the last ${days} days and help the owner plan how to move them.`,
            "1. Call find_products sorted by best_selling and lowest_stock, and call shop_rules_and_goals so you respect every never_sale and keep_stock rule.",
            `2. Call look_up with what "margins" and what "sales" for the last ${days} days.`,
            "3. Highlight stocked items that have sold slowly while leaving protected items untouched.",
            "4. Propose a clear multi-step clearance plan with prepare_job (or a single change with prepare_change) only after confirming any discount amounts or dates with the owner, and remind them it waits for their yes in the shop's Helper under Activity.",
          ].join(" "),
        },
      }],
    };
  },
  seo_checkup(args = {}) {
    const search = text(args.search, 100);
    return {
      description: PROMPTS[2].description,
      messages: [{
        role: "user",
        content: {
          type: "text",
          text: [
            "Check published products for missing or weak search titles and descriptions.",
            search ? `Start by calling find_products with search "${search}" (paging with after if needed).` : "Start by calling find_products (paging with after if needed).",
            "Also call shop_rules_and_goals to respect any saved owner notes on voice or style.",
            "List published products missing googleTitle, googleWords, or a clear description, draft concise search titles (under 60 characters) and descriptions (under 155 characters), and prepare a product.update with prepare_change setting metaTitle and metaDescription so the owner can review and say yes in the shop's Helper under Activity.",
          ].join(" "),
        },
      }],
    };
  },
};

const INSTRUCTIONS = "This is the owner's own online shop. Look things up with shop_overview, find_products, look_up, shop_notices, shop_rules_and_goals, and list_pending (or read the shop:// resources and use the built-in prompts). "
  + "Prepare changes with prepare_change, multi-step plans with prepare_job, and saved rules with prepare_remember. Every prepared change, plan, or rule waits in the shop's Helper under Activity for the owner's yes: always say so, and never say it is done. "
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
    /** Updates only lastUsedAt so daily touches cannot overwrite concurrent usage counters. */
    touch: (id, at) => firestore.set(`ownAiLinks/${id}`, { lastUsedAt: at }, { fields: ["lastUsedAt"] }),
    /** Atomically increments per-link usage counters without resurrecting a revoked link. */
    recordUse: (id, { at, tool = null, isError = false }) => firestore.transaction(async (tx) => {
      const link = await tx.get(`ownAiLinks/${id}`);
      if (!link || link.status !== "active") return null;
      const next = {
        ...link,
        lastUsedAt: at,
        callCount: (Number(link.callCount) || 0) + 1,
        errorCount: (Number(link.errorCount) || 0) + (isError ? 1 : 0),
        ...(tool ? { lastTool: tool } : {}),
      };
      tx.set(`ownAiLinks/${id}`, next);
      return next;
    }),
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
    await store.put(code.linkId, {
      id: code.linkId, shopId: code.shopId, app: code.app, name: code.name, by: code.by,
      keyHash: hashOf(key), createdAt: at(), lastUsedAt: at(),
      callCount: 0, errorCount: 0, lastTool: null, status: "active",
    });
    return { status: 200, headers: { Pragma: "no-cache" }, body: { access_token: key, token_type: "Bearer", scope: "shop" } };
  }

  const end = (link, by) => store.put(link.id, { ...link, status: "removed", keyHash: null, removedAt: at(), removedBy: by });

  /** Best-effort per-link usage counter increment (never resurrects a revoked link, never breaks MCP responses). */
  async function recordUse(link, { tool = null, isError = false } = {}) {
    const when = at();
    try {
      if (typeof store.recordUse === "function") {
        await store.recordUse(link.id, { at: when, tool, isError });
        return;
      }
      const fresh = await store.get(link.id);
      if (!fresh || fresh.status !== "active") return;
      await store.put(link.id, {
        ...fresh,
        lastUsedAt: when,
        callCount: (Number(fresh.callCount) || 0) + 1,
        errorCount: (Number(fresh.errorCount) || 0) + (isError ? 1 : 0),
        ...(tool ? { lastTool: tool } : {}),
      });
    } catch (error) {
      console.error(`ownAi: telemetry update failed for ${link.id}: ${error?.message ?? error}`);
    }
  }

  /** The live link behind a key, or null. */
  async function linkOf(request) {
    const key = /^Bearer\s+(cai_[A-Za-z0-9_-]{20,100})$/i.exec(header(request.headers, "authorization"))?.[1];
    const link = key ? await store.byKey(hashOf(key)) : null;
    if (!link || link.status !== "active") return null;
    if (stale(link)) { await end(link, "Colophon: not used for a while"); return null; }
    if ((await roleIn({ email: link.by }, link.shopId)) !== "owner") { await end(link, "Colophon: its owner left the shop"); return null; }
    // Once a day is enough to know it is in use.
    if (String(link.lastUsedAt ?? "").slice(0, 10) !== at().slice(0, 10)) {
      if (typeof store.touch === "function") await store.touch(link.id, at());
      else await store.put(link.id, { ...link, lastUsedAt: at() });
    }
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
    async shop_notices(link) {
      const found = await askShop(link, "helper.notices", {});
      if (found === undefined) throw new SignupError(400, "The shop is taking long to answer. Try again in a minute.");
      return found;
    },
    async shop_rules_and_goals(link) {
      const found = await askShop(link, "helper.context", {});
      if (found === undefined) throw new SignupError(400, "The shop is taking long to answer. Try again in a minute.");
      return found;
    },
    async list_pending(link, args = {}) {
      const status = args.status === undefined ? "waiting" : args.status;
      if (!["waiting", "done", "all"].includes(status)) throw new SignupError(400, "status must be waiting, done, or all.");
      const limit = args.limit === undefined ? 20 : args.limit;
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 50) {
        throw new SignupError(400, "limit must be a whole number from 1 to 50.");
      }
      const found = await askShop(link, "helper.pending", { status, limit });
      if (found === undefined) throw new SignupError(400, "The shop is taking long to answer. Try again in a minute.");
      return found;
    },
    async prepare_job(link, args = {}) {
      const title = text(args.title, 120);
      if (!title) throw new SignupError(400, "Give the plan a short title.");
      if (!Array.isArray(args.steps)) throw new SignupError(400, "Give a list of steps.");
      if (args.steps.length > 10) throw new SignupError(400, "A plan can have at most 10 steps.");
      if (args.steps.length === 0 && !args.goal) throw new SignupError(400, "Add at least one step or a goal.");
      const validIsoDay = (value) => {
        const day = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null;
        return Boolean(day) && !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === value;
      };
      const cleanSteps = args.steps.map((step) => {
        if (!step || typeof step !== "object" || Array.isArray(step)) throw new SignupError(400, "Each step must be an object.");
        const action = text(step.action, 80);
        if (!action) throw new SignupError(400, "Each step needs an action.");
        const out = { action };
        if (step.on !== undefined && step.on !== null && String(step.on).trim() !== "") {
          const on = text(step.on, 10);
          if (!validIsoDay(on)) throw new SignupError(400, "Use YYYY-MM-DD dates for step schedules.");
          out.on = on;
        }
        if (step.details !== undefined) {
          if (!step.details || typeof step.details !== "object" || Array.isArray(step.details)) {
            throw new SignupError(400, "Step details must be an object.");
          }
          out.details = step.details;
        }
        return out;
      });
      let cleanGoal = null;
      if (args.goal !== undefined) {
        if (!args.goal || typeof args.goal !== "object" || Array.isArray(args.goal)) throw new SignupError(400, "Goal must be an object.");
        const g = args.goal;
        cleanGoal = {};
        if (g.measure !== undefined) {
          const measure = text(g.measure, 40);
          if (!["clear_stock", "sell", "earn", "orders"].includes(measure)) throw new SignupError(400, "Unknown goal measure.");
          cleanGoal.measure = measure;
        }
        if (g.target !== undefined) {
          if (typeof g.target !== "number" || !Number.isFinite(g.target) || g.target <= 0) throw new SignupError(400, "Goal target must be a positive number.");
          cleanGoal.target = g.target;
        }
        if (g.by !== undefined && g.by !== null && String(g.by).trim() !== "") {
          const by = text(g.by, 10);
          if (!validIsoDay(by)) throw new SignupError(400, "Use a YYYY-MM-DD date for the goal deadline.");
          cleanGoal.by = by;
        }
        if (g.productIds !== undefined) {
          if (!Array.isArray(g.productIds)) throw new SignupError(400, "Goal productIds must be a list.");
          cleanGoal.productIds = g.productIds.slice(0, 50).map((id) => text(id, 128)).filter(Boolean);
        }
      }
      const prepared = await askShop(link, "helper.propose_job", { title, steps: cleanSteps, ...(cleanGoal ? { goal: cleanGoal } : {}) });
      return prepared === undefined
        ? { next: "The shop is still preparing this plan. Nothing has changed. The owner can look in the shop's Helper, under Activity, in a minute." }
        : { prepared, next: "Nothing has changed yet. This plan waits in the shop's Helper, under Activity, until the owner says yes there." };
    },
    async prepare_remember(link, args = {}) {
      const kind = args.kind;
      if (!["never_sale", "keep_stock", "note"].includes(kind)) throw new SignupError(400, "Choose never_sale, keep_stock, or note.");
      let payload;
      if (kind === "note") {
        const note = text(args.text, 200);
        if (!note) throw new SignupError(400, "Write a short note to remember.");
        payload = { kind: "note", text: note };
      } else {
        const productId = text(args.productId, 128);
        if (!/^[A-Za-z0-9_-]{1,128}$/.test(productId)) throw new SignupError(400, "Give a valid productId from find_products.");
        if (kind === "never_sale") {
          payload = { kind: "never_sale", productId };
        } else {
          const minimum = args.minimum;
          if (typeof minimum !== "number" || !Number.isInteger(minimum) || minimum < 1 || minimum > 10000) {
            throw new SignupError(400, "minimum must be a whole number from 1 to 10000.");
          }
          payload = { kind: "keep_stock", productId, minimum };
        }
      }
      const prepared = await askShop(link, "helper.propose_rule", payload);
      return prepared === undefined
        ? { next: "The shop is still preparing that rule. Nothing has been saved yet. The owner can look in the shop's Helper, under Activity, in a minute." }
        : { prepared, next: "Nothing has been saved yet. It waits in the shop's Helper, under Activity, until the owner says yes there." };
    },
  };

  const RESOURCE_READERS = {
    "shop://overview": (link) => DO.shop_overview(link),
    "shop://notices": (link) => DO.shop_notices(link),
    "shop://rules-and-goals": (link) => DO.shop_rules_and_goals(link),
    "shop://pending": (link) => DO.list_pending(link, { status: "waiting", limit: 20 }),
  };

  /** Asks the shop's own server through a request it answers on the same record. Undefined: not answered in time. */
  async function askShop(link, op, input) {
    const path = `appRequests/ai_${newId(12)}`;
    await shopData.create(link.shopId, path, { op, appId: link.id, appName: link.name, input, createdAt: at() });
    for (let waited = 0; ; waited += 500) {
      const answer = await shopData.get(link.shopId, path);
      if (answer?.status === "done") return answer.result;
      if (answer?.status) throw new SignupError(400, answer.reason || answer.error || "The shop couldn't do that.");
      if (waited >= waitMs) return undefined;
      await sleep(500);
    }
  }

  async function answer(link, message) {
    const { id, method } = message;
    const params = message.params && typeof message.params === "object" && !Array.isArray(message.params) ? message.params : {};
    const result = (value) => ({ jsonrpc: "2.0", id, result: value });
    if (method === "initialize") {
      return result({
        protocolVersion: VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : VERSIONS[0],
        capabilities: { tools: {}, resources: {}, prompts: {} },
        serverInfo: { name: "colophon-shop", title: "Colophon shop", version: "2.0.0" },
        instructions: INSTRUCTIONS,
      });
    }
    if (method === "ping") return result({});
    if (method === "tools/list") return result({ tools: TOOLS });
    if (method === "resources/list") return result({ resources: RESOURCES });
    if (method === "prompts/list") return result({ prompts: PROMPTS });
    if (method === "resources/read") {
      if (typeof params.uri !== "string" || !params.uri) {
        await recordUse(link, { tool: null, isError: true });
        return { jsonrpc: "2.0", id, error: { code: -32602, message: "Give a resource address." } };
      }
      const read = Object.hasOwn(RESOURCE_READERS, params.uri) ? RESOURCE_READERS[params.uri] : null;
      if (!read) {
        await recordUse(link, { tool: null, isError: true });
        return { jsonrpc: "2.0", id, error: { code: -32002, message: "There's no such resource.", data: { uri: params.uri } } };
      }
      try {
        const problem = await closed(link.shopId);
        if (problem) {
          await recordUse(link, { tool: params.uri, isError: true });
          return { jsonrpc: "2.0", id, error: { code: -32000, message: problem } };
        }
        const data = await read(link);
        await recordUse(link, { tool: params.uri, isError: false });
        return result({ contents: [{ uri: params.uri, mimeType: "application/json", text: JSON.stringify(data) }] });
      } catch (error) {
        await recordUse(link, { tool: params.uri, isError: true });
        if (error?.status < 500) return { jsonrpc: "2.0", id, error: { code: -32000, message: error.message } };
        console.error(`ownAi: resource ${params.uri} failed for ${link.shopId}: ${error?.message ?? error}`);
        return { jsonrpc: "2.0", id, error: { code: -32603, message: "The shop couldn't be reached. Try again in a minute." } };
      }
    }
    if (method === "prompts/get") {
      const build = typeof params.name === "string" && Object.hasOwn(PROMPT_BUILDERS, params.name) ? PROMPT_BUILDERS[params.name] : null;
      if (!build) {
        await recordUse(link, { tool: null, isError: true });
        return { jsonrpc: "2.0", id, error: { code: -32602, message: "There's no such prompt." } };
      }
      const args = params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments) ? params.arguments : {};
      if (JSON.stringify(args).length > 10_000) {
        await recordUse(link, { tool: params.name, isError: true });
        return { jsonrpc: "2.0", id, error: { code: -32602, message: "Those details are too long." } };
      }
      const problem = await closed(link.shopId);
      if (problem) {
        await recordUse(link, { tool: params.name, isError: true });
        return { jsonrpc: "2.0", id, error: { code: -32000, message: problem } };
      }
      await recordUse(link, { tool: params.name, isError: false });
      return result(build(args));
    }
    if (method !== "tools/call") return { jsonrpc: "2.0", id, error: { code: -32601, message: "That isn't something this shop can do." } };
    const run = typeof params.name === "string" && Object.hasOwn(DO, params.name) ? DO[params.name] : null;
    if (!run) {
      await recordUse(link, { tool: null, isError: true });
      return { jsonrpc: "2.0", id, error: { code: -32602, message: "There's no such tool." } };
    }
    const said = (words, isError = false) => result({ content: [{ type: "text", text: words }], ...(isError ? { isError } : {}) });
    const args = params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments) ? params.arguments : {};
    if (JSON.stringify(args).length > 200_000) {
      await recordUse(link, { tool: params.name, isError: true });
      return said("That's too much for one change. Send fewer products at a time.", true);
    }
    try {
      const problem = await closed(link.shopId);
      if (problem) {
        await recordUse(link, { tool: params.name, isError: true });
        return said(problem, true);
      }
      const out = await run(link, args);
      await recordUse(link, { tool: params.name, isError: false });
      return said(JSON.stringify(out));
    } catch (error) {
      await recordUse(link, { tool: params.name, isError: true });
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

  const shown = ({ id, app = null, name, by, createdAt, lastUsedAt, callCount = 0, errorCount = 0, lastTool = null }) => ({
    id,
    app,
    name,
    by,
    createdAt,
    lastUsedAt,
    callCount: Number(callCount) || 0,
    errorCount: Number(errorCount) || 0,
    lastTool: lastTool ?? null,
  });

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
      // An unused one the shop's list no longer shows (it can't be removed there) doesn't take a place.
      if ((await store.byShop(args.shopId)).filter((link) => !stale(link)).length >= MAX_LINKS) throw new SignupError(409, "This shop has 10 AIs connected already. Remove one in the shop's Helper settings first.");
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
