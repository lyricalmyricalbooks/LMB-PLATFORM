// Settings › Apps through the platform's app store door: admin only, service key, plain errors.
import { describe, test, expect } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { appsLinkActions } = require("./appsLink");
const { readShopConfig } = require("./shopConfig");

const res = () => { const r = { statusCode: 200, body: null }; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };
const admin = async () => ({ email: "ada@example.com" });

describe("apps link", () => {
  test("lists the store and removes an app, with the shop's key and the admin's email", async () => {
    const calls = [];
    const fetch = async (url, init) => { calls.push({ url, ...init, json: JSON.parse(init.body) }); return { ok: true, status: 200, json: async () => ({ ok: true, apps: [] }) }; };
    const { handleApps } = appsLinkActions({ url: "https://platform.example/api/apps", shopId: "moth-press", serviceKey: () => "sk_1", requireAdmin: admin, fetch });
    const r1 = res();
    await handleApps({ body: { step: "store", category: "marketing" } }, r1);
    expect(r1.body).toEqual({ ok: true, apps: [] });
    const r2 = res();
    await handleApps({ body: { step: "remove", appId: "app_0123456789ab" } }, r2);
    expect(calls.map((c) => c.json)).toEqual([{ op: "apps.store", args: { category: "marketing" } }, { op: "apps.remove", args: { appId: "app_0123456789ab", by: "ada@example.com" } }]);
    expect(calls[0].url).toBe("https://platform.example/api/apps/shop");
    expect(calls[0].headers).toMatchObject({ "X-Shop-Id": "moth-press", Authorization: "Bearer sk_1" });
  });

  test("connecting and disconnecting a pasted app is the owner's, and nothing pasted is logged", async () => {
    const calls = [];
    const fetch = async (_url, init) => { calls.push(JSON.parse(init.body)); return { ok: true, status: 200, json: async () => ({ ok: true }) }; };
    const staff = appsLinkActions({ url: "https://p.example", shopId: "s", serviceKey: () => "k", requireAdmin: admin, requireOwner: async (_req, r) => { r.status(403).json({ error: "Owner only" }); return null; }, fetch });
    for (const step of ["connect", "signIn", "finish", "choose", "test", "again", "disconnect", "phrase", "remove"]) {
      const r = res();
      await staff.handleApps({ body: { step, app: "klaviyo", appId: "app_0123456789ab", choice: "l1" } }, r);
      expect(r.statusCode, step).toBe(403);
    }
    expect(calls).toEqual([]);
    const { handleApps } = appsLinkActions({ url: "https://p.example", shopId: "s", serviceKey: () => "k", requireAdmin: admin, fetch });
    await handleApps({ body: { step: "connect", app: "klaviyo", values: { key: "pk_1", "bad name": "x", other: 3 } } }, res());
    await handleApps({ body: { step: "choose", app: "klaviyo", choice: "l1" } }, res());
    expect(calls).toEqual([{ op: "apps.connect", args: { app: "klaviyo", values: { key: "pk_1" }, by: "ada@example.com" } }, { op: "apps.choose", args: { app: "klaviyo", choice: "l1", by: "ada@example.com" } }]);
    calls.length = 0;
    const ticket = "ab".repeat(24);
    await handleApps({ body: { step: "signIn", app: "klaviyo", returnUrl: "https://s.example/admin#settings/apps/klaviyo", shopId: "other" } }, res());
    await handleApps({ body: { step: "finish", app: "klaviyo", ticket } }, res());
    await handleApps({ body: { step: "finish", app: "klaviyo", ticket: "nope" } }, res());
    expect(calls).toEqual([{ op: "apps.signIn", args: { app: "klaviyo", returnUrl: "https://s.example/admin#settings/apps/klaviyo" } }, { op: "apps.finish", args: { app: "klaviyo", ticket, by: "ada@example.com" } }]);
    const bad = res();
    await handleApps({ body: { step: "test", app: "../x" } }, bad);
    expect(bad.statusCode).toBe(400);
  });

  test("sending again goes for one order or all of them, and not while the control room has it off", async () => {
    const calls = [];
    const fetch = async (_url, init) => { calls.push(JSON.parse(init.body)); return { ok: true, status: 200, json: async () => ({ ok: true }) }; };
    const ask = async (body, has) => { const r = res(); await appsLinkActions({ url: "https://p.example", shopId: "s", serviceKey: () => "k", requireAdmin: admin, fetch, ...(has ? { has } : {}) }).handleApps({ body: { step: "again", ...body } }, r); return r; };
    await ask({ app: "discord", key: "al_1:orders-paid~x" });
    await ask({ app: "discord" });
    expect(calls).toEqual([{ op: "apps.again", args: { app: "discord", key: "al_1:orders-paid~x" } }, { op: "apps.again", args: { app: "discord" } }]);
    expect((await ask({ app: "discord", key: "a b/../c" })).statusCode).toBe(400);
    const off = await ask({ app: "discord" }, async (id) => id !== "applog");
    expect([off.statusCode, off.body.code, calls.length]).toEqual([409, "off", 2]);
  });

  test("Help: what an owner looked for and whether an answer helped go to the platform, a support visit's never do", async () => {
    const calls = [];
    const fetch = async (_url, init) => { calls.push(JSON.parse(init.body)); return { ok: true, status: 200, json: async () => ({ kept: true }) }; };
    const ask = async (body, who = admin) => { const r = res(); await appsLinkActions({ url: "https://p.example", shopId: "s", serviceKey: () => "k", requireAdmin: who, fetch }).handleApps({ body }, r); return r; };
    await ask({ step: "helpPages" });
    await ask({ step: "helpLooked", text: ` ${"gift wrap ".repeat(20)}` });
    await ask({ step: "helpVoted", id: "own-address", helped: false, by: "x" });
    expect(calls).toEqual([{ op: "help.pages", args: {} }, { op: "help.looked", args: { text: "gift wrap ".repeat(8) } }, { op: "help.voted", args: { id: "own-address", helped: false } }]);
    for (const bad of [{ step: "helpLooked", text: " " }, { step: "helpVoted", id: "own-address" }, { step: "helpVoted", id: "../x", helped: true }]) expect((await ask(bad)).statusCode).toBe(400);
    const visit = async () => ({ firebase: { sign_in_provider: "custom" }, support: { mode: "edit", until: Date.now() / 1000 + 600 } });
    expect((await ask({ step: "helpLooked", text: "gift wrap" }, visit)).body).toEqual({ kept: false });
    expect(calls).toHaveLength(3);
    await ask({ step: "helpPages" }, visit);
    expect(calls).toHaveLength(4);
  });

  test("off without the door; bad steps refused; platform errors passed on plainly", async () => {
    const off = res();
    await appsLinkActions({ url: "", shopId: "s", serviceKey: () => "k", requireAdmin: admin }).handleApps({ body: { step: "installed" } }, off);
    expect(off.body.code).toBe("not_available");
    const fetch = async () => ({ ok: false, status: 404, json: async () => ({ ok: false, message: "That app isn't installed on this shop." }) });
    const { handleApps } = appsLinkActions({ url: "https://p.example", shopId: "s", serviceKey: () => "k", requireAdmin: admin, fetch });
    const bad = res();
    await handleApps({ body: { step: "remove", appId: "nope" } }, bad);
    expect(bad.statusCode).toBe(400);
    const gone = res();
    await handleApps({ body: { step: "remove", appId: "app_0123456789ab" } }, gone);
    expect([gone.statusCode, gone.body.error]).toEqual([404, "That app isn't installed on this shop."]);
  });

  test("PLATFORM_APPS_URL turns it on; a plain http address doesn't", () => {
    expect(readShopConfig({ GCLOUD_PROJECT: "lmb-test-shop", PLATFORM_APPS_URL: "https://platform.example/api/apps/" }).platformAppsUrl).toBe("https://platform.example/api/apps");
    expect(readShopConfig({ GCLOUD_PROJECT: "lmb-test-shop", PLATFORM_APPS_URL: "http://plain.example" }).platformAppsUrl).toBe("");
  });
});
