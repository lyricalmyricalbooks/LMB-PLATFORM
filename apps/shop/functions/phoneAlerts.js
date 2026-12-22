// Alerts on the owner's phone when an order comes in: standard web push, so it costs nothing and needs no app store.
// The admin asks to be alerted per device (Settings › Emails › Shop alerts). The shop makes its own signing
// keys the first time; they and the device list sit in collections no browser can read (no rule matches them).
// A device is only alerted while the person who added it can still open the admin. Tested in phoneAlerts.test.js.
const nodeCrypto = require("crypto");
const { supportOf, ADMIN_ROLES } = require("./roles");

const MAX_DEVICES = 20;
// Only the browsers' own push services: the server never posts to an address a caller made up.
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];

const clean = (value, max) => String(value ?? "").replace(/[\r\n<>]/g, " ").trim().slice(0, max);
const deviceId = endpoint => nodeCrypto.createHash("sha256").update(endpoint).digest("hex").slice(0, 40);

/** The browser's subscription, checked: { endpoint, keys: { p256dh, auth } }, or null. */
function readSubscription(value) {
  const endpoint = String(value?.endpoint ?? "");
  const p256dh = String(value?.keys?.p256dh ?? "");
  const auth = String(value?.keys?.auth ?? "");
  let url;
  try { url = new URL(endpoint); } catch { return null; }
  if (url.protocol !== "https:" || url.port || endpoint.length > 1000 || !PUSH_HOSTS.some(host => host.test(url.hostname))) return null;
  if (!/^[A-Za-z0-9_-]{40,200}=*$/.test(p256dh) || !/^[A-Za-z0-9_-]{10,100}=*$/.test(auth)) return null;
  return { endpoint, keys: { p256dh, auth } };
}

/** The words of a new-order alert. No address or email: it shows on a locked screen. */
function orderAlertWords(orderId, order, money) {
  const count = (order.items || []).reduce((sum, item) => sum + (Math.floor(Number(item?.quantity) || 0)), 0);
  const test = order.isTest === true || order.sandboxPayment === true || order.practiceOrder === true;
  const unpaid = order.paymentStatus !== "paid";
  const parts = [money(order), `${count} ${count === 1 ? "item" : "items"}`, clean(order.customer?.name, 60)].filter(Boolean);
  return {
    title: `${test ? "Test: " : ""}${unpaid ? "New order, waiting for payment" : "New order"}`,
    body: parts.join(" · "),
    path: `/admin#orders/${encodeURIComponent(orderId)}`,
    tag: `order-${orderId}`,
  };
}

/**
 * @param {object} deps
 * @param {object} deps.db Firestore (the shop's)
 * @param {(req, res) => Promise<object|null>} deps.requireAdmin
 * @param {() => string} deps.ownerEmail
 * @param {(path: string) => string} deps.siteLink
 * @param {(order) => string} deps.money the order's total in its own currency
 * @param {object} [deps.push] web-push, or a stand-in in tests
 */
function phoneAlertActions({ db, requireAdmin, ownerEmail, siteLink, money, push = null, now = () => new Date() }) {
  const webPush = () => push || require("web-push");
  const devices = () => db.collection("phone-alert-devices");

  async function keys() {
    const ref = db.collection("phone-alert-keys").doc("current");
    const snap = await ref.get();
    if (snap.exists) return snap.data();
    const made = webPush().generateVAPIDKeys();
    return db.runTransaction(async transaction => {
      const again = await transaction.get(ref);
      if (again.exists) return again.data();
      transaction.set(ref, { publicKey: made.publicKey, privateKey: made.privateKey, createdAt: now().toISOString() });
      return made;
    });
  }

  async function stillAdmin(email) {
    if (email === String(ownerEmail() || "").trim().toLowerCase()) return true;
    const snap = await db.collection("members").doc(email).get();
    const member = snap.exists ? snap.data() || {} : null;
    const until = Date.parse(member?.until || "");
    return !!member && ADMIN_ROLES.includes(member.role) && !(until <= now().getTime());
  }

  async function sendTo(docs, words) {
    if (!docs.length) return 0;
    const { publicKey, privateKey } = await keys();
    const options = { vapidDetails: { subject: `mailto:${ownerEmail()}`, publicKey, privateKey }, TTL: 24 * 60 * 60, urgency: "high", timeout: 5000 };
    const payload = JSON.stringify({ title: words.title, body: words.body, url: siteLink(words.path), tag: words.tag });
    const sent = await Promise.all(docs.map(async doc => {
      const device = doc.data() || {};
      try {
        if (!await stillAdmin(device.email)) { await doc.ref.delete(); return 0; }
        await webPush().sendNotification({ endpoint: device.endpoint, keys: device.keys }, payload, options);
        return 1;
      } catch (err) {
        // The browser dropped the subscription (app removed, permission taken back): forget the device.
        if (err?.statusCode === 404 || err?.statusCode === 410) await doc.ref.delete().catch(() => {});
        else console.warn("Phone alert not sent:", err?.statusCode || err?.message || err);
        return 0;
      }
    }));
    return sent.reduce((a, b) => a + b, 0);
  }

  /** Never throws: an alert must not get in the way of the order's emails. */
  async function orderAlert(orderId, order) {
    try {
      const all = await devices().limit(MAX_DEVICES).get();
      return await sendTo(all.docs, orderAlertWords(orderId, order, money));
    } catch (err) {
      console.warn("Phone alert failed:", err?.message || err);
      return 0;
    }
  }

  // Action "phoneAlerts": step "status" | "add" | "remove" | "test". Owner and staff only.
  async function handlePhoneAlerts(req, res) {
    const token = await requireAdmin(req, res);
    if (!token) return;
    const email = String(token.email || "").trim().toLowerCase();
    const step = req.body?.step;
    try {
      // A support visit from the platform looks, but never signs a device of theirs up to a shop's orders.
      if (supportOf(token)) return res.status(403).json({ error: "Only the shop's own people can set up alerts." });
      if (step === "add") {
        const subscription = readSubscription(req.body.subscription);
        if (!subscription) return res.status(400).json({ error: "This browser's alerts can't be used. Try another browser." });
        const all = await devices().limit(MAX_DEVICES).get();
        const id = deviceId(subscription.endpoint);
        if (all.docs.length >= MAX_DEVICES && !all.docs.some(doc => doc.id === id)) return res.status(409).json({ error: "That's 20 devices already. Remove one first." });
        await devices().doc(id).set({ ...subscription, email, label: clean(req.body.label, 60) || "A device", addedAt: now().toISOString() });
      } else if (step === "remove") {
        const id = String(req.body.id || "");
        if (/^[a-f0-9]{40}$/.test(id)) await devices().doc(id).delete();
      } else if (step === "test") {
        const snap = await devices().doc(String(req.body.id || "none").slice(0, 40)).get();
        const sent = snap.exists ? await sendTo([snap], { title: "Test alert", body: "New orders will show up like this.", path: "/admin#orders", tag: "test" }) : 0;
        if (!sent) return res.status(502).json({ error: "The test alert didn't send. Turn alerts off and on again." });
      }
      const list = await devices().limit(MAX_DEVICES).get();
      res.json({
        publicKey: (await keys()).publicKey,
        devices: list.docs.map(doc => ({ id: doc.id, label: doc.data().label, email: doc.data().email, addedAt: doc.data().addedAt })),
      });
    } catch (err) {
      console.error("Phone alerts failed:", err);
      res.status(500).json({ error: "Alerts couldn't be changed. Try again in a moment." });
    }
  }

  return { handlePhoneAlerts, orderAlert };
}

module.exports = { phoneAlertActions, orderAlertWords, readSubscription };
