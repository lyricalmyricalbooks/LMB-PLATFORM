// Scheduled jobs: the daily "orders needing you" email, the weekly summary, abandoned bag reminders (and old bag
// cleanup), the stale product photo sweep and the back-in-stock catch-up sweep. Moved out of index.js as is
// (functions/CLAUDE.md › Cloud Functions › Action table): index.js passes in its own Firebase wrappers, db and email
// helpers, so the vm-based handler tests' fakes still apply, and keeps each `exports.<name> =` line.

const { shopHas } = require("./featureGate");
const { withPlatformKey } = require("./platformKey");
const { shopTimeZone } = require("./shared/shopTimeZone");
const { SHOP_ZONE } = require("./tick");
const { lowStockLine, lowStockRows, newlyLow, lowStockLabel, lowStockEmailEnabled } = require("./lowStockAlert");
const { sayer, shopLanguage } = require("./emailFrench");
const { nextRecoveryStep, anyReminderOn } = require("./cartRecoveryCadence");
const { claimReminder, orderedSince, cartProducts, personalCode, dropOldCodes } = require("./cartReminderJobs");
const { cartOffer, offerWords, cartLinesTable, CART_CODE_DAYS } = require("./shared/cartReminders");
const { bookPhotos } = require("./socialLink");
const { flipReleasedPreorders } = require("./preorderReleaseFlip");
const { earlyAccessOf, earlyAccessOpen, launchArrived, stillComingSoon } = require("./shared/launchDay");
const { launchEmailValues } = require("./launches");
const { passFor } = require("./earlyAccess");
const { watchesPermits, newPermitStates, permitSection, permitWatchSince, permitEmailEnabled, isWatchDay } = require("./permitAlert");
const { taxDateEmailEnabled, sendTaxDateReminders } = require("./taxDateAlert");
const { sendDueGiftCards } = require("./giftCardSend");
const { shopCountry, shopSign } = require("./shopMoney");
const { cleanOwnerRules } = require("./shared/ownerRules");

// Of the sweep's five minutes; the rest are for launch day and back in stock.
const EARLY_BUDGET_MS = 60000;

function scheduledJobs({
  onSchedule, admin, db, ADMIN_TO, RESEND_API_KEY, DIGEST_ORDER_LIMIT, RESTOCK_BUDGET_MS, TRANSIT_DAYS,
  buildOrderDigest, catalogUnitPrice, claimEmailSend, compileEmailTemplate, dailyDigestEnabled,
  digestNeedsOperations, digestSince, escapeHtml, footerAddress, loadNotificationSettings,
  marketingUnsubscribeKey, moneyFmt, nextDailyCount, normMarketingEmail, optOutId, pruneOldCarts,
  reminderFirstName, runInBatches, sendEmail, sendRestockAlerts, sendWeeklySummary, siteLink,
  stockOf, unsubscribeToken, weeklySummaryEnabled, sendFairDaySummary, fairDayEmailEnabled, launchDesk, emailGiftCard,
}) {
  const ownerRules = async () => { const snap = await db.collection("ruleBook").doc("main").get(); return cleanOwnerRules(snap.exists ? snap.data() : null); };
  // ──────────────────────────────────────────────────────────────
  // 7. Abandoned cart sweep: every hour, recover carts older than 1h
  // ──────────────────────────────────────────────────────────────
  // Daily 8am (the shop's own time, tick.js SHOP_ZONE) email to the publisher listing paid parcels not shipped after
  // 3 days, parcels in transit 14+ days and label purchases that need checking in
  // Shippo. Nothing is sent on days with nothing to report.
  const dailyOrderDigest = onSchedule(
    { schedule: "every day 08:00", name: "dailyOrderDigest", timeZone: SHOP_ZONE, secrets: withPlatformKey([RESEND_API_KEY]) },
    async () => {
      try {
        await flipReleasedPreorders(db);
      } catch (err) {
        console.error("Pre-order release flip failed", err);
      }
      try {
        await sendDueGiftCards({ db, emailGiftCard });
      } catch (err) {
        console.error("Gift cards due today failed", err);
      }
      // Settings › Notifications › Shop alerts › Daily "orders needing you" email, and Running low (plan 24.3).
      const notificationDoc = await db.collection("settings").doc("notifications").get().catch(() => null);
      const notificationSettings = notificationDoc?.data?.() || {};
      const ordersOn = dailyDigestEnabled(notificationSettings);
      const lowOn = lowStockEmailEnabled(notificationSettings);
      // Settings › Rules "not packed after … days": sets how long the email waits, and sends that part alone when the
      // daily email is off. Never a second email.
      const late = await ownerRules().then(rules => rules.late).catch(() => ({ on: false }));
      const nowMs = Date.now();
      const permitOn = permitEmailEnabled(notificationSettings) && isWatchDay(nowMs, shopTimeZone());
      // Tax dates (Tax & Bookkeeping round two): an email of its own, a week before and the day before.
      if (taxDateEmailEnabled(notificationSettings)) {
        try {
          await sendTaxDateReminders({
            db, readTaxCenter: require("./inventoryLinkStore").readTaxCenter, country: shopCountry(), now: nowMs, link: siteLink, escapeHtml,
            stamp: () => admin.firestore.FieldValue.serverTimestamp(),
            send: ({ subject, html }) => sendEmail({ to: (typeof ADMIN_TO === "function" ? ADMIN_TO() : ADMIN_TO), kind: "tax-dates", subject, html, secret: RESEND_API_KEY.value() }),
          });
        } catch (err) {
          console.error("Tax date reminders failed", err);
        }
      }
      if (!ordersOn && !lowOn && !permitOn && !late.on) return;
      let digest = { total: 0, unshipped: [], stuck: [], labelChecks: [] };
      // Reuse the existing bounded scans. No customer data, product IDs or alert delivery marks.
      const morning = { asOf: new Date(nowMs).toISOString(), stock: null, shipping: null };
      if (ordersOn || late.on) {
        // Bounded: paid orders of the last DIGEST_WINDOW_DAYS (newest first, at most DIGEST_ORDER_LIMIT), and the private
        // record only for orders that are still open, so reads no longer grow with every order the shop has ever taken.
        const paidSnap = await db.collection("orders").where("paymentStatus", "==", "paid")
          .where("createdAt", ">=", digestSince()).orderBy("createdAt", "desc").limit(DIGEST_ORDER_LIMIT).get();
        const orders = paidSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        const ops = new Map();
        const openIds = orders.filter(digestNeedsOperations).map(o => o.id);
        for (let i = 0; i < openIds.length; i += 300) {
          const refs = openIds.slice(i, i + 300).map(id => db.collection("order-operations").doc(id));
          for (const snap of await db.getAll(...refs)) if (snap.exists) ops.set(snap.id, snap.data());
        }
        digest = buildOrderDigest(orders, ops, nowMs, late.on ? late.days : undefined);
        if (!ordersOn) digest = { total: digest.unshipped.length, unshipped: digest.unshipped, stuck: [], labelChecks: [] };
        const real = orders.filter(o => !o.isTest && !o.sandboxPayment && !o.practice && !o.practiceOrder && o.source !== "import");
        const work = buildOrderDigest(real, ops);
        if (ordersOn) morning.shipping = {
          unshipped: work.unshipped.length, delayed: work.stuck.length, labels: work.labelChecks.length,
          limited: orders.length >= DIGEST_ORDER_LIMIT,
        };
      }
      // Running low: each product (or edition) once when it reaches the low-stock line, again if it sells out.
      let low = { fresh: [], marks: null };
      const lowRef = db.collection("systemStatus").doc("lowStockAlerts");
      if (lowOn) {
        try {
          const [booksSnap, websiteSnap, marksSnap] = await Promise.all([
            db.collection("books").get(), db.collection("settings").doc("website").get(), lowRef.get(),
          ]);
          const books = booksSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          const rows = lowStockRows(books, lowStockLine(websiteSnap.exists ? websiteSnap.data() : {}));
          const out = rows.filter(row => row.state === "out").length;
          morning.stock = { low: rows.length - out, out };
          low = newlyLow(rows, marksSnap.exists ? marksSnap.data()?.items || {} : {});
        } catch (err) {
          console.error("Running-low check failed", err);
        }
      }
      if (ordersOn || lowOn) {
        try {
          await db.collection("systemStatus").doc("ownerMorning").set(morning);
        } catch (err) {
          console.error("Could not save morning counts", err);
        }
      }
      // Sales tax permit (plan step 8): a US shop is told once a year per state when it passes that state's line.
      let permits = { fresh: [], marks: null };
      const permitRef = db.collection("systemStatus").doc("permitAlerts");
      if (permitOn) {
        try {
          const websiteSnap = await db.collection("settings").doc("website").get();
          const website = websiteSnap.exists ? websiteSnap.data() : {};
          if (watchesPermits(website, shopCountry())) {
            const [ordersSnap, marksSnap] = await Promise.all([
              db.collection("orders").where("paymentStatus", "==", "paid").where("createdAt", ">=", permitWatchSince(nowMs)).orderBy("createdAt", "desc")
                .select("paymentStatus", "paidAt", "createdAt", "subtotal", "discount", "customer.address.country", "customer.address.state", "isTest", "sandboxPayment", "practice", "practiceOrder").get(),
              permitRef.get(),
            ]);
            const orders = ordersSnap.docs.map(doc => doc.data());
            permits = newPermitStates(orders, website, nowMs, marksSnap.exists ? marksSnap.data()?.states || {} : {});
          }
        } catch (err) {
          console.error("Sales tax permit check failed", err);
        }
      }
      if (!digest.total && !low.fresh.length && !permits.fresh.length) {
        // Nothing to send, but a restocked item still loses its mark so its next dip is reported.
        if (low.marks) await lowRef.set({ items: low.marks, updatedAt: admin.firestore.FieldValue.serverTimestamp() }).catch(() => {});
        return;
      }
      const permitHtml = permitSection(permits.fresh, { money: (cents) => `${shopSign()}${Math.round(cents / 100).toLocaleString("en-US")}`, link: siteLink, escapeHtml });
      const link = id => siteLink(`/admin#orders/${encodeURIComponent(id)}`);
      const rows = (items, describe) => items.map(item => `<li style="margin:6px 0;"><a href="${link(item.id)}">${escapeHtml(item.label)}</a> — ${escapeHtml(describe(item))}</li>`).join("");
      const section = (title, items, describe) => items.length ? `<h3 style="margin:24px 0 8px;">${title} (${items.length})</h3><ul style="padding-left:18px;">${rows(items, describe)}</ul>` : "";
      const lowItems = low.fresh.map(row => { const { name, detail } = lowStockLabel(row); return `<li style="margin:6px 0;">${escapeHtml(name)} — ${escapeHtml(detail)}</li>`; }).join("");
      const lowSection = low.fresh.length
        ? `<h3 style="margin:24px 0 8px;">Running low (${low.fresh.length})</h3><ul style="padding-left:18px;">${lowItems}</ul><p><a href="${siteLink("/admin#inventory")}">Open Inventory &rarr;</a></p>`
        : "";
      const html = `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;">
          <h2 style="margin-top:0;">${digest.total ? "Orders needing you today" : low.fresh.length ? "Running low today" : "Sales tax to look at"}</h2>
          ${section("Paid, not shipped yet", digest.unshipped, o => `${o.days} days since payment${o.customer ? ` · ${o.customer}` : ""}`)}
          ${section(`In transit ${TRANSIT_DAYS}+ days`, digest.stuck, o => `${o.days} days · ${[o.carrier, o.tracking].filter(Boolean).join(" ")} — check tracking or open a claim`)}
          ${section("Label purchase to check in Shippo", digest.labelChecks, () => "a label purchase didn't finish; check Shippo before buying again")}
          ${digest.total ? `<p style="margin-top:24px;"><a href="${siteLink("/admin#orders")}">Open Orders &rarr;</a></p>` : ""}
          ${lowSection}
          ${permitHtml}
        </div>`;
      const subject = digest.total
        ? `[TO DO] ${digest.total} order${digest.total === 1 ? "" : "s"} need attention${low.fresh.length ? ` · ${low.fresh.length} running low` : ""}`
        : low.fresh.length ? `[STOCK] ${low.fresh.length} item${low.fresh.length === 1 ? "" : "s"} running low`
        : `[TAX] You may need a sales tax permit in ${permits.fresh.length === 1 ? permits.fresh[0].name : `${permits.fresh.length} states`}`;
      try {
        await sendEmail({ to: (typeof ADMIN_TO === "function" ? ADMIN_TO() : ADMIN_TO), kind: digest.total ? "daily-orders" : low.fresh.length ? "inventory-alert" : "tax-permit", subject, html, secret: RESEND_API_KEY.value() });
        // Marks are saved only once the email went out, so a failed send reports the same items tomorrow.
        if (low.marks) await lowRef.set({ items: low.marks, updatedAt: admin.firestore.FieldValue.serverTimestamp() }).catch(() => {});
        if (permits.marks) await permitRef.set({ states: permits.marks, updatedAt: admin.firestore.FieldValue.serverTimestamp() }).catch(() => {});
      } catch (err) {
        console.error("Daily order digest failed", err);
      }
    }
  );

  // The Monday summary email: last week's sales and visits against the week before (functions/weeklySummary.js).
  // Reads every paid order once a week (only the fields it needs) so "new customers" means first-ever orders.
  const weeklySummary = onSchedule(
    { schedule: "every monday 08:00", name: "weeklySummary", timeZone: SHOP_ZONE, timeoutSeconds: 120, secrets: withPlatformKey([RESEND_API_KEY]) },
    async () => {
      const notificationDoc = await db.collection("settings").doc("notifications").get().catch(() => null);
      if (!weeklySummaryEnabled(notificationDoc?.data?.() || {})) return;
      await sendWeeklySummary();
    }
  );

  // The fair day email: on an evening after the Fair till sold something, the day's takings (functions/fairDayEmail.js).
  // Silent on other days and in a shop without the stockroom.
  const fairDaySummary = onSchedule(
    { schedule: "every day 21:00", name: "fairDaySummary", timeZone: SHOP_ZONE, timeoutSeconds: 120, secrets: withPlatformKey([RESEND_API_KEY]) },
    async () => {
      const notificationDoc = await db.collection("settings").doc("notifications").get().catch(() => null);
      if (!fairDayEmailEnabled(notificationDoc?.data?.() || {})) return;
      try {
        await sendFairDaySummary();
      } catch (err) {
        console.error("Fair day email failed", err);
      }
    }
  );

  const ABANDONED_CART_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

  const ABANDONED_CART_MAX_ITEMS = 20;

  const ABANDONED_CART_BATCH = 500;

  const abandonedCartSweep = onSchedule(
    { schedule: "every 60 minutes", name: "abandonedCartSweep", timeoutSeconds: 300, secrets: withPlatformKey([RESEND_API_KEY]) },
    async () => {
      const sweepDeadline = Date.now() + 240 * 1000;
      // Carts nobody can still be reminded about are deleted, so this collection (and every later sweep)
      // stays small however many carts visitors have written. Own try/catch: never blocks the reminders.
      try { await pruneOldCarts(db); } catch (err) { console.warn("abandonedCartSweep: cart cleanup failed:", err.message); }
      try { await dropOldCodes(db, "cart"); await dropOldCodes(db, "welcome"); } catch (err) { console.warn("abandonedCartSweep: old codes not cleared:", err.message); }
      // Plan 13.8: admin history older than two years goes too (retention.js). Orders are never touched.
      try { await require("./retention").pruneOldAuditLog(db); } catch (err) { console.warn("abandonedCartSweep: history cleanup failed:", err.message); }
      const cutoff = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      // Only the 7-day window a reminder can still be sent in, newest first, at most ABANDONED_CART_BATCH per run
      // (the same index as before: recovered + updatedAt). Older carts are not read at all.
      const oldestUpdated = new Date(Date.now() - ABANDONED_CART_MAX_AGE_MS).toISOString();
      const snap = await db
        .collection("abandoned-carts")
        .where("recovered", "==", false)
        .where("updatedAt", ">=", oldestUpdated)
        .where("updatedAt", "<", cutoff)
        .orderBy("updatedAt", "desc")
        .limit(ABANDONED_CART_BATCH)
        .get();

      // Cart docs are written by anonymous browsers, so nothing in them is trusted
      // for the email: items/prices are rebuilt from the catalog, text is escaped,
      // stale or forged timestamps are skipped and each address is throttled.
      const oldest = new Date(Date.now() - ABANDONED_CART_MAX_AGE_MS).toISOString();
      const notificationSettings = await loadNotificationSettings();
      // Marketing › Bring people back › Left in the cart, or Settings › Emails, switches each of the three on or off.
      if (!anyReminderOn(notificationSettings)) return;
      const pending = snap.docs.filter(doc => {
        const c = doc.data();
        if (String(c.updatedAt || "") < oldest) return false;
        return Boolean(nextRecoveryStep(c, notificationSettings, Date.now()));
        // First reminders before later ones, so the daily limit never costs someone their first.
      }).sort((a, b) => (Number(a.data().recoveryStepSent) || 0) - (Number(b.data().recoveryStepSent) || 0));
      // Settings are read only when a cart is waiting (most hourly runs find none).
      if (!pending.length) return;
      // Marketing email must carry the shop's postal address (Settings › General › Location);
      // without one the footer would leave it out, so no reminders go until it is saved.
      const websiteForAddress = (await db.collection("settings").doc("website").get().catch(() => null))?.data?.() || {};
      if (!footerAddress(websiteForAddress.location)) {
        console.warn("Abandoned-cart reminders skipped: no postal address saved in Settings › General › Location");
        return;
      }
      const unsubscribeKey = await marketingUnsubscribeKey();
      const bookCache = new Map();
      const loadBook = async id => {
        if (!bookCache.has(id)) bookCache.set(id, db.collection("books").doc(id).get().then(d => (d.exists ? d.data() : null)).catch(() => null));
        return bookCache.get(id);
      };
      const emailedThisRun = new Set();

      await runInBatches(pending, 10, async (doc) => {
        const c = doc.data();
        const due = nextRecoveryStep(c, notificationSettings, Date.now());
        const email = String(c.email || "").trim().toLowerCase();
        if (!due || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
        // Someone who unsubscribed never gets another reminder.
        if ((await db.collection("marketing-optout").doc(optOutId(email)).get()).exists) return;
        // Guests who only typed their email at checkout are reminded too (owner's choice, 14 October 2026).
        // A cart naming a stranger is still bounded: one set of reminders per address ever, the 25-a-day cap, the
        // shop-wide email budget, no visitor text in the email and an unsubscribe link.

        const lines = [];
        for (const item of (Array.isArray(c.items) ? c.items : []).slice(0, ABANDONED_CART_MAX_ITEMS)) {
          if (!item || typeof item.id !== "string" || !item.id || item.id.includes("/")) continue;
          const book = await loadBook(item.id);
          if (!book) continue;
          const variant = item.variantId ? (book.variants || []).find(v => v.id === item.variantId) : null;
          if (item.variantId && !variant) continue;
          const price = catalogUnitPrice(book, variant);
          if (!Number.isFinite(price) || price < 0) continue;
          const qty = Math.max(1, Math.min(99, Math.floor(Number(item.qty || item.quantity) || 1)));
          lines.push({ title: `${book.title || ""}${variant?.name ? ` (${variant.name})` : ""}`, qty, price, photo: bookPhotos(book)[0] || "" });
        }
        if (!lines.length || emailedThisRun.has(email)) return;
        emailedThisRun.add(email);

        // They bought in the meantime, here or on another device: nothing more about this cart.
        if (due.step > 1 && await orderedSince(db, email, c)) {
          await doc.ref.update({ recovered: true, recoveredAt: new Date().toISOString() }).catch(() => {});
          return;
        }

        // One set of reminders per address, ever (owner's request, 14 October 2026), however many carts it leaves
        // (cartReminderJobs.js keeps the record).
        const claim = await claimReminder(db, { email, cart: c, cartId: doc.id, step: due.step });
        if (!claim) {
          await doc.ref.update({ notified: true, notifiedAt: new Date().toISOString(), notifySkipped: "throttled" }).catch(() => {});
          return;
        }
        // Shop-wide daily cap: forged carts can't make the shop a bulk sender. Over the cap, this
        // cart stays un-notified (and the address unthrottled) so tomorrow's sweep can still send it.
        const day = new Intl.DateTimeFormat("en-CA", { timeZone: shopTimeZone(), year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
        const dailyRef = db.collection("abandoned-cart-throttle").doc("_daily");
        const underCap = await db.runTransaction(async tx => {
          const d = await tx.get(dailyRef);
          const next = nextDailyCount(d.exists ? d.data() : null, day);
          if (!next) return false;
          tx.set(dailyRef, next);
          return true;
        }).catch(() => false);
        // The shop-wide hourly/daily budget for anonymous-triggered email also applies.
        if (!underCap || !(await claimEmailSend(db, "abandonedCart", "", { failOpen: false }))) {
          await claim.release();
          return;
        }

        const language = await shopLanguage(db);
        const say = sayer(language);
        // The last reminder's offer: a code only this person can use, once, for three days.
        const offer = due.step === 3 ? cartOffer(notificationSettings.abandoned_cart_step3) : null;
        let gift = null;
        if (offer) {
          try {
            const expiry = new Intl.DateTimeFormat("en-CA", { timeZone: shopTimeZone(), year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(Date.now() + CART_CODE_DAYS * 86400000));
            gift = await personalCode(db, { email, offer, prefix: "BACK", madeFor: "cart", expiry });
          } catch (err) {
            await claim.release();
            console.error("The last reminder's code couldn't be made", err);
            return;
          }
        }
        const cartUrl = siteLink(`/checkout?cartId=${doc.id}${gift ? `&discount=${gift.code}` : ""}`);
        const itemsTable = due.step === 1
          ? cartLinesTable(lines.map(line => ({ title: line.title, qty: line.qty, amount: moneyFmt(line.price * line.qty) })), moneyFmt(lines.reduce((sum, line) => sum + line.price * line.qty, 0)), say("Total"))
          : cartProducts(lines.map(line => ({ ...line, amount: `${shopSign()}${line.price.toFixed(2)}` })), { url: cartUrl, theme: notificationSettings.brand?.emailTheme, escapeHtml });
        const unsubscribeUrl = siteLink(`/track?unsubscribe=1&e=${encodeURIComponent(normMarketingEmail(email))}&t=${unsubscribeToken(email, unsubscribeKey)}`);
        const compiled = compileEmailTemplate(due.template, notificationSettings, {
          // Only a plain first name from the (visitor-written) cart; never their free text.
          customer_name: reminderFirstName(c.customer?.name || c.name),
          cart_url: cartUrl,
          button_url: cartUrl,
          items_table: itemsTable,
          code: gift ? gift.code : "",
          offer: offer ? offerWords(offer, shopSign(), language === "fr") : "",
        }, `<p style="margin-top:28px;font-size:11px;color:#888;">${language === "fr" ? "Vous ne voulez plus recevoir ces rappels?" : "Don't want reminders like this?"} <a href="${escapeHtml(unsubscribeUrl)}">${language === "fr" ? "Se désabonner" : "Unsubscribe"}</a>.</p>`, { language });

        try {
          await sendEmail({
            to: email, kind: due.step === 3 ? "abandoned-cart-last" : due.step === 2 ? "abandoned-cart-second" : "abandoned-cart",
            subject: compiled.subject,
            html: compiled.html,
            secret: RESEND_API_KEY.value(),
          });
        } catch (err) {
          // Release the claim so a failed send doesn't block this address's reminder.
          await claim.release();
          if (gift) await gift.remove();
          console.error("Abandoned cart email failed", err);
          return;
        }
        // Outside the try: the email has gone, so a failed write here must not hand its claim back.
        await doc.ref.update({ notified: true, notifiedAt: new Date().toISOString(), recoveryStepSent: due.step })
          .catch(err => console.error("Could not note a cart reminder", err));
      }, { deadline: sweepDeadline });
    },
  );

  // Storage bandwidth (October 2026): book photos still served only as their original get resized WebP copies
  // (srcset), and pictures/videos get a year-long Cache-Control header (functions/imageCopies.js). Additive:
  // no file is deleted or overwritten. Once everything is done a run reads the status doc and recent books only.
  // Hourly: runs in its own 1 GiB Cloud Run job (`exports.storageImageSweep`), separate from the lightweight 256 MiB tick.
  const storageImageSweep = async () => {
      const { runImageCopies, runCacheControl } = require("./imageCopies");
      const sharp = require("sharp");
      sharp.cache(false);
      sharp.concurrency(1);
      const projectId = process.env.GCLOUD_PROJECT || admin.app().options.projectId;
      const bucket = admin.storage().bucket(admin.app().options.storageBucket || `${projectId}.firebasestorage.app`);
      const start = Date.now();
      // Plan 3.1b: photos still on an old shop's address come into this bucket first, so the copies below pick them
      // up (functions/photoImport.js). Safe to re-run; logged in audit-log when anything was copied.
      try {
        const { runPhotoImport, pinnedFetch } = require("./photoImport");
        // pinnedFetch connects to the address the import checked, never a second lookup of the name (plan 5.7).
        // Plan 13.4: past its budget the shop imports fewer books each hour, and far past it none (spendingGate.js).
        const importPace = await require("./spendingGate").paceOf(db, "import");
        const imported = importPace.run ? await runPhotoImport({ db, bucket, fetch: pinnedFetch, deadline: start + 90_000, limit: importPace.perHour }) : { found: 0, held: true };
        if (imported.found) console.log("storageImageSweep: imported photos", imported);
      } catch (err) { console.error("storageImageSweep: imported photos failed:", err.message); }
      try {
        const copyPace = await require("./spendingGate").paceOf(db, "photo-copies");
        const copies = copyPace.run ? await runImageCopies({ db, bucket, sharp, deadline: start + 200_000, limit: copyPace.perHour }) : { found: 0, held: true };
        if (copies.found) console.log("storageImageSweep: photo copies", copies);
      } catch (err) { console.error("storageImageSweep: photo copies failed:", err.message); }
      try {
        const cache = await runCacheControl({ db, bucket, deadline: Math.max(Date.now() + 20_000, start + 260_000) });
        if (cache.updated) console.log("storageImageSweep: cache headers", cache);
      } catch (err) { console.error("storageImageSweep: cache headers failed:", err.message); }
    };

  // Early access (earlyAccess.js): settles who is in just before it opens, then sends each of them their own link.
  const earlyAccessRun = async deadline => {
    if (!(await shopHas(db, "launches"))) return;
    const coming = (await db.collection("books").where("comingSoon", "==", true).limit(300).get()).docs.filter(d => earlyAccessOf(d.data()));
    if (!coming.length) return;
    await launchDesk.open(coming);
    if (!coming.some(d => earlyAccessOpen(d.data()))) return;
    const [notificationSettings, key, language] = [await loadNotificationSettings(), await marketingUnsubscribeKey(), await shopLanguage(db)];
    const french = language === "fr";
    await launchDesk.invite(coming, {
      deadline, enabled: notificationSettings.launch_early?.enabled !== false,
      claim: () => claimEmailSend(db, "launchEarly", "", { failOpen: false }),
      send: async (guest, book, bookId, round) => {
        const values = launchEmailValues(book, bookId, { notificationSettings, siteLink, escapeHtml, zone: shopTimeZone, french, pass: passFor(key, bookId, round, optOutId(guest.email)) });
        const stop = siteLink(`/track?unsubscribe=1&e=${encodeURIComponent(normMarketingEmail(guest.email))}&t=${unsubscribeToken(guest.email, key)}`);
        const compiled = compileEmailTemplate("launch_early", notificationSettings, { ...values, customer_name: reminderFirstName(guest.name) },
          `<p style="margin-top:28px;font-size:11px;color:#888;">${french ? "Vous ne voulez plus recevoir nos nouvelles?" : "Don't want to hear from us?"} <a href="${escapeHtml(stop)}">${french ? "Se désabonner" : "Unsubscribe"}</a>.</p>`, { language: french ? "fr" : "en" });
        await sendEmail({ queue: "launchEarly", to: guest.email, subject: compiled.subject, html: compiled.html, secret: RESEND_API_KEY.value() });
      },
    });
  };

  const backInStockSweep = onSchedule(
    { schedule: "every 15 minutes", name: "backInStockSweep", timeoutSeconds: 300, secrets: withPlatformKey([RESEND_API_KEY]) },
    async () => {
      // Launch day (products round two, step 13): a Coming soon product whose launch time has come goes on sale here,
      // which fires onBookRestocked and its "Out now" emails. Checkout already sells it from that moment (launchDay.js).
      await launchDueBooks(db).catch(err => console.error("launchDueBooks:", err.message));
      const deadline = Date.now() + RESTOCK_BUDGET_MS;
      await earlyAccessRun(Date.now() + EARLY_BUDGET_MS).catch(err => console.error("earlyAccess:", err.message));
      const snap = await db.collection("stockAlerts").where("restockPending", "==", true).limit(300).get();
      if (snap.empty) return;
      const byBook = new Map();
      for (const doc of snap.docs) {
        const bookId = String(doc.data().bookId || "");
        if (!byBook.has(bookId)) byBook.set(bookId, []);
        byBook.get(bookId).push(doc);
      }
      const clear = doc => doc.ref.update({ restockPending: false, releasePending: false }).catch(() => {});
      for (const [bookId, alerts] of byBook) {
        if (Date.now() >= deadline) break;
        const bookSnap = bookId && !bookId.includes("/") ? await db.collection("books").doc(bookId).get().catch(() => null) : null;
        const book = bookSnap?.exists ? bookSnap.data() : null;
        // Back to "Coming soon" before the sweep ran: wait for its next release.
        if (!book || book.isTest === true || (book.status && book.status !== "published") || stillComingSoon(book)) { await Promise.all(alerts.map(clear)); continue; }
        const available = new Set();
        if (stockOf(book, 1) > 0) available.add("");
        // A release signup is for the whole book: any edition in stock will do.
        if (alerts.some(doc => doc.data().releasePending === true) && (Array.isArray(book.variants) ? book.variants : []).some(v => stockOf(v, 1) > 0)) available.add("");
        for (const v of Array.isArray(book.variants) ? book.variants : []) if (stockOf(v, 1) > 0) available.add(String(v.id));
        const due = alerts.filter(doc => available.has(String(doc.data().variantId || "")));
        await Promise.all(alerts.filter(doc => !due.includes(doc)).map(clear));
        if (due.length) await sendRestockAlerts({ bookId, book, docs: due, deadline }).catch(err => console.error("backInStockSweep:", err.message));
      }
    },
  );

  return { dailyOrderDigest, weeklySummary, fairDaySummary, abandonedCartSweep, storageImageSweep, backInStockSweep };
}

/** Turns Coming soon off on every product whose launch time has come; returns how many. Safe to run twice. */
async function launchDueBooks(db, now = Date.now()) {
  const snap = await db.collection("books").where("comingSoon", "==", true).limit(300).get();
  const due = snap.docs.filter(doc => launchArrived(doc.data(), now));
  await Promise.all(due.map(doc => doc.ref.update({ comingSoon: false, launchedAt: new Date(now).toISOString() })));
  return due.length;
}

module.exports = { scheduledJobs, launchDueBooks };
