import { createRequire } from "module";
import { describe, expect, it, vi } from "vitest";

const require = createRequire(import.meta.url);
const { phoneAlertActions, orderAlertWords, readSubscription } = require("./phoneAlerts");

function fakeDb(data = {}) {
  const snap = (name, id) => ({ id, exists: data[name]?.[id] !== undefined, data: () => data[name]?.[id], ref: ref(name, id) });
  const ref = (name, id) => ({
    id, name,
    get: async () => snap(name, id),
    set: async value => { (data[name] ||= {})[id] = value; },
    delete: async () => { delete data[name]?.[id]; },
  });
  return {
    data,
    collection: name => ({
      doc: id => ref(name, id),
      limit: () => ({ get: async () => ({ docs: Object.keys(data[name] || {}).map(id => snap(name, id)) }) }),
    }),
    runTransaction: async fn => fn({ get: r => r.get(), set: (r, value) => r.set(value) }),
  };
}

const sub = name => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${name}`, keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } });
const order = { paymentStatus: "paid", items: [{ quantity: 2 }], customer: { name: "Pat <b>Shopper</b>", email: "pat@example.com" } };

function setup(data, { fail = {} } = {}) {
  const db = fakeDb(data);
  const push = {
    generateVAPIDKeys: vi.fn(() => ({ publicKey: "public", privateKey: "private" })),
    sendNotification: vi.fn(async (s) => { const code = fail[s.endpoint.split("/").pop()]; if (code) throw Object.assign(new Error("gone"), { statusCode: code }); }),
  };
  const desk = phoneAlertActions({ db, push, requireAdmin: async () => ({ email: "owner@example.com" }), ownerEmail: () => "owner@example.com", siteLink: path => `https://shop.example${path}`, money: () => "$63.00" });
  const call = async body => {
    const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
    await desk.handlePhoneAlerts({ body }, res);
    return res;
  };
  return { db, push, desk, call };
}

describe("order alerts on the owner's phone", () => {
  it("signs a device up, keeps one set of keys and never hands out the private one", async () => {
    const { db, push, call } = setup();
    const added = await call({ step: "add", subscription: sub("one"), label: "iPhone, Safari" });
    expect(added.body.publicKey).toBe("public");
    expect(added.body.devices).toEqual([expect.objectContaining({ label: "iPhone, Safari", email: "owner@example.com" })]);
    expect(JSON.stringify(added.body)).not.toContain("private");
    await call({ step: "status" });
    expect(push.generateVAPIDKeys).toHaveBeenCalledTimes(1);
    await call({ step: "remove", id: added.body.devices[0].id });
    expect(db.data["phone-alert-devices"]).toEqual({});
  });

  it("only posts to the browsers' own push services", () => {
    expect(readSubscription(sub("x"))).toBeTruthy();
    for (const endpoint of ["https://evil.example/x", "http://fcm.googleapis.com/x", "https://fcm.googleapis.com.evil.example/x", "https://169.254.169.254/x"]) {
      expect(readSubscription({ ...sub("x"), endpoint })).toBeNull();
    }
  });

  it("alerts the team, and forgets dead devices and people who have left", async () => {
    const { db, push, desk } = setup({
      "phone-alert-devices": {
        owner: { ...sub("owner"), email: "owner@example.com" },
        staff: { ...sub("staff"), email: "staff@example.com" },
        left: { ...sub("left"), email: "left@example.com" },
        dead: { ...sub("dead"), email: "owner@example.com" },
      },
      members: { "staff@example.com": { role: "staff" } },
    }, { fail: { dead: 410 } });
    expect(await desk.orderAlert("A-1", order)).toBe(2);
    expect(push.sendNotification).toHaveBeenCalledTimes(3);
    expect(Object.keys(db.data["phone-alert-devices"])).toEqual(["owner", "staff"]);
    expect(JSON.parse(push.sendNotification.mock.calls[0][1])).toMatchObject({ title: "New order", url: "https://shop.example/admin#orders/A-1" });
  });

  it("says what came in, without an address or email", () => {
    const words = orderAlertWords("A-1", order, () => "$63.00");
    expect(words.body).toBe("$63.00 · 2 items · Pat  b Shopper /b");
    expect(words.body).not.toContain("@");
    expect(orderAlertWords("A-1", { ...order, practiceOrder: true }, () => "$1").title).toBe("Test: New order");
    expect(orderAlertWords("A-1", { ...order, paymentStatus: "pending" }, () => "$1").title).toBe("New order, waiting for payment");
  });
});

describe("choosing what buzzes a device", () => {
  const { requestAlertWords, paymentFailedWords, bookingAlertWords } = require("./phoneAlerts");

  it("sends each kind only to the devices that want it, and keeps the choice", async () => {
    const { push, desk, call } = setup();
    await call({ step: "add", subscription: sub("one") });
    const two = await call({ step: "add", subscription: sub("two") });
    expect(two.body.devices[0].kinds).toContain("stock");
    const id = two.body.devices[0].id;
    const chosen = await call({ step: "choose", id, kinds: ["orders", "nonsense"] });
    expect(chosen.body.devices.find(d => d.id === id).kinds).toEqual(["orders"]);
    await desk.alert("messages", { title: "New message", body: "", path: "/admin#messages", tag: "m" });
    expect(push.sendNotification).toHaveBeenCalledTimes(1);
    await desk.orderAlert("A1", order);
    expect(push.sendNotification).toHaveBeenCalledTimes(3);
  });

  it("speaks up once for a new request, failed payment or booking, and never for a move", () => {
    const asked = { customerRequest: { type: "return", status: "open", createdAt: "2026-12-22" }, customer: { name: "Pat" } };
    expect(requestAlertWords("A1", {}, asked).title).toBe("Return asked for");
    expect(requestAlertWords("A1", asked, asked)).toBeNull();
    expect(paymentFailedWords("A1", { paymentStatus: "pending" }, { paymentStatus: "failed" }).title).toContain("didn't go through");
    expect(paymentFailedWords("A1", { paymentStatus: "failed" }, { paymentStatus: "failed" })).toBeNull();
    const when = () => "Tue 3 PM";
    const booked = { status: "confirmed", serviceName: "Portrait", customer: { name: "Pat" } };
    expect(bookingAlertWords("b", { status: "held" }, booked, when).body).toBe("Portrait · Pat · Tue 3 PM");
    expect(bookingAlertWords("b", booked, { ...booked, start: "later" }, when)).toBeNull();
    expect(bookingAlertWords("b", null, { ...booked, source: "admin" }, when)).toBeNull();
    expect(bookingAlertWords("b", { status: "requested" }, booked, when)).toBeNull();
  });
});
