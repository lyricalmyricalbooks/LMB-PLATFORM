// Admin: Settings › Apps (platform plan 26.5), through the platform's app store door (LMB-PLATFORM
// services/apps/shopDoor.js, PLATFORM_APPS_URL): the apps installed on this shop, the store, and Remove. The shop proves
// who it is with its service key, like the Google and domain doors; only admins get here. A shop without the door answers
// "not_available" and the page shows only its app activity (appRequests, read straight from this shop).
//
//   body { action: "apps", step: "installed" | "store" | "connections" | "remove", appId?, category? }
//   body { action: "apps", step: "connect" | "signIn" | "finish" | "choose" | "test" | "again" | "disconnect" | "phrase", app, values?, choice?, key?, returnUrl?, ticket? }
//        an app connected by pasting one thing (services/connectors). What was pasted goes straight to the platform, which
//        checks and seals it: it is never saved or logged in the shop.
//        again sends one order that didn't go (`key`), or all of them, while the control room leaves `applog` on.
//        signIn answers the company's own sign-in page; it comes back with a one-use ticket that finish hands over.

//   body { action: "apps", step: "helpPages" | "helpLooked" | "helpVoted", text?, id?, helped? }
//        Help pages Colophon wrote since this version, what the owner looked for and didn't find, and Did this help?
//        (LMB-PLATFORM control-room/helpPages.js). A support visit reads them and is never counted.

const { supportOf } = require("./roles");

const STEPS = Object.freeze({ installed: "apps.installed", store: "apps.store", connections: "apps.connections", remove: "apps.remove",
  connect: "apps.connect", signIn: "apps.signIn", finish: "apps.finish", choose: "apps.choose", test: "apps.test", again: "apps.again", disconnect: "apps.disconnect", phrase: "apps.phrase",
  helpPages: "help.pages", helpLooked: "help.looked", helpVoted: "help.voted" });
/** Everything that changes a connection, or shows something private, is the owner's; staff may look. */
const OWNER_STEPS = new Set(["remove", "connect", "signIn", "finish", "choose", "test", "again", "disconnect", "phrase"]);
const APP = /^[a-z]{2,20}$/;
const ID = /^app_[a-f0-9]{12,32}$/;
const TICKET = /^[0-9a-f]{48}$/;
const LINE = /^[\w.:~-]{1,200}$/;
const CATEGORY = /^[a-z-]{2,40}$/;

/** What counts what an owner did, so a support visit's own clicks never do. */
const COUNTED_STEPS = new Set(["helpLooked", "helpVoted"]);

function argsFor(step, body, who) {
  if (step === "helpLooked") return typeof body.text === "string" && body.text.trim() ? { text: body.text.trim().slice(0, 80) } : null;
  if (step === "helpVoted") return typeof body.id === "string" && /^[a-z0-9-]{2,64}$/.test(body.id) && typeof body.helped === "boolean" ? { id: body.id, helped: body.helped } : null;
  if (step === "remove") return typeof body.appId === "string" && ID.test(body.appId) ? { appId: body.appId, by: who } : null;
  if (OWNER_STEPS.has(step)) {
    if (typeof body.app !== "string" || !APP.test(body.app)) return null;
    if (step === "connect") {
      const values = body.values && typeof body.values === "object" && !Array.isArray(body.values) ? body.values : {};
      const kept = Object.fromEntries(Object.entries(values).filter(([name, value]) => APP.test(name) && typeof value === "string" && value.length <= 5000).slice(0, 5));
      return { app: body.app, values: kept, by: who };
    }
    if (step === "signIn") return typeof body.returnUrl === "string" && body.returnUrl.length <= 500 ? { app: body.app, returnUrl: body.returnUrl } : null;
    if (step === "finish") return typeof body.ticket === "string" && TICKET.test(body.ticket) ? { app: body.app, ticket: body.ticket, by: who } : null;
    if (step === "choose") return typeof body.choice === "string" && body.choice && body.choice.length <= 200 ? { app: body.app, choice: body.choice, by: who } : null;
    if (step === "again") return body.key === undefined ? { app: body.app } : typeof body.key === "string" && LINE.test(body.key) ? { app: body.app, key: body.key } : null;
    return { app: body.app, by: who };
  }
  if (step === "store") return typeof body.category === "string" && CATEGORY.test(body.category) ? { category: body.category } : {};
  return {};
}

function appsLinkActions({ url, shopId, serviceKey, requireAdmin, requireOwner = requireAdmin, has = async () => true, fetch = globalThis.fetch, timeoutMs = 25000 }) {
  async function handleApps(req, res) {
    const admin = await (OWNER_STEPS.has(req.body?.step) ? requireOwner : requireAdmin)(req, res);
    if (!admin) return;
    if (!url) {
      res.status(409).json({ error: "The app store isn't available for this shop.", code: "not_available" });
      return;
    }
    const step = req.body?.step;
    const args = Object.hasOwn(STEPS, step) ? argsFor(step, req.body, String(admin.email || "")) : null;
    if (!args) {
      res.status(400).json({ error: "Unknown step.", code: "bad_request" });
      return;
    }
    if (step === "again" && !(await has("applog"))) {
      res.status(409).json({ error: "Sending again is switched off for your shop right now.", code: "off" });
      return;
    }
    if (COUNTED_STEPS.has(step) && supportOf(admin)) {
      res.json({ kept: false });
      return;
    }
    const key = typeof serviceKey === "function" ? serviceKey() : "";
    if (!key) {
      res.status(503).json({ error: "This shop isn't connected to the platform yet.", code: "not_connected" });
      return;
    }
    let response;
    try {
      response = await fetch(`${url}/shop`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Shop-Id": typeof shopId === "function" ? shopId() : shopId, Authorization: `Bearer ${key}` },
        body: JSON.stringify({ op: STEPS[step], args }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      console.error("App store unreachable:", err?.message || err);
      res.status(502).json({ error: "The platform didn't answer. Try again in a minute.", code: "unreachable" });
      return;
    }
    let body = null;
    try { body = await response.json(); } catch { body = null; }
    if (!response.ok || body?.ok === false) {
      const status = response.status >= 400 && response.status < 500 ? response.status : 502;
      res.status(status).json({ error: body?.message || "The platform couldn't do that just now.", code: "platform_error" });
      return;
    }
    res.json(body ?? {});
  }
  return { handleApps };
}

module.exports = { appsLinkActions, STEPS };
