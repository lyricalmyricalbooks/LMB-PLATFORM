// Emails outside the order flow: the contact form message to the shop, the welcome email for a new customer account,
// and the admin email endpoint (sendTestEmail: the test send, Messages › Reply, the waiting-to-send queue, the weekly
// summary send-now and the Gmail check). Moved out of index.js as is (functions/CLAUDE.md › Cloud Functions › Action
// table): index.js passes in its own Firebase wrappers, db, email module (functions/email) and email helpers, so the vm-based handler
// tests' fakes still apply, and keeps each `exports.<name> =` line.

const { risoLine, risoLines, risoTotal } = require("./emailTheme");
const { withPlatformKey } = require("./platformKey");
const { sellsBooks } = require("./shared/shopSells");
const { shopCountry, shopSign } = require("./shopMoney");
const { DEFAULT_NOTIFICATIONS_FR, sayer, shopLanguage } = require("./emailFrench");
const { awayReplyNow, awayTemplate } = require("./awayReply");
const { shopTimeZone } = require("./shared/shopTimeZone");
function shopEmails({
  onBrowserRequest, onDocumentCreated, admin, db, mailer, applyCors, requireAdmin, ADMIN_TO,
  DEFAULT_NOTIFICATIONS, RESEND_API_KEY, claimEmailSend, cleanRecipients, compileEmailTemplate,
  loadNotificationSettings, logEmailAttempt, publicOutboxEntry, sendEmail, sendQueuedEmail,
  sendWeeklySummary, sendFairDaySummary, sendMonthlySearch, siteLink, zone = shopTimeZone, now = () => Date.now(), onNewMessage = async () => {},
}) {
  // Studio › Style › Customer accounts. On unless the published design turns it off.
  async function customerAccountsEnabled() {
    try {
      const design = (await db.collection("settings").doc("website").get()).data()?.design || {};
      return (design.storefront?.customerAccounts ?? design.customerAccounts) !== false;
    } catch (err) {
      console.warn("Could not read customer-accounts setting:", err);
      return true;
    }
  }

  // ──────────────────────────────────────────────────────────────
  // 11. Customer Welcome Trigger
  // ──────────────────────────────────────────────────────────────
  // Storefront contact form (ContactFormSection) → email the shop.
  const escContact = (v) => String(v == null ? "" : v)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  // A Studio form's answers (FormSection): each question and its answer, blank ones left out. When the person wrote no
  // message of their own the message already is these lines, so they show once. (The form's name arrives as the subject.)
  const contactAnswersHtml = (m, esc) => {
    const rows = (Array.isArray(m.answers) ? m.answers : []).slice(0, 30)
      .filter(a => a && String(a.value ?? "").trim())
      .map(a => `<tr><td style="padding:4px 12px 4px 0;vertical-align:top;color:#555;">${esc(String(a.label ?? "").slice(0, 120))}</td><td style="padding:4px 0;white-space:pre-wrap;">${esc(String(a.value).slice(0, 2000))}</td></tr>`);
    if (!rows.length) return "";
    return `<table style="border-collapse:collapse;margin:8px 0 16px;">${rows.join("")}</table>`;
  };

  const onlyAnswers = (m) => Array.isArray(m.answers) && m.answers.length > 0
    && m.message === m.answers.filter(a => a && a.value).map(a => `${a.label}: ${a.value}`).join("\n");

  const onContactMessage = onDocumentCreated(
    { document: "contactMessages/{messageId}", secrets: withPlatformKey([RESEND_API_KEY]) },
    async event => {
      const m = event.data?.data() || {};
      if (!m.email || !m.message) return;
      // Anyone can write this document: a "from" that isn't one plain address (a list, a name in
      // angle brackets, a header break) is never mailed to or counted against the budget.
      const senderOk = !!cleanRecipients(m.email) && cleanRecipients(m.email).length === 1;
      const html = `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;">
          <h4>New message from your website</h4><h2>${escContact(m.subject || m.name || "New message")}</h2>
          <p><strong>From:</strong> ${escContact(m.name)} &lt;<a href="mailto:${escContact(m.email)}">${escContact(m.email)}</a>&gt;${m.phone ? ` · ${escContact(m.phone)}` : ""}</p>
          ${contactAnswersHtml(m, escContact)}
          ${onlyAnswers(m) ? "" : `<p style="white-space:pre-wrap;border-left:3px solid #ccc;padding-left:12px;">${escContact(m.message)}</p>`}
          ${m.page ? `<p style="color:#888;font-size:12px;">Sent from ${escContact(m.page)}</p>` : ""}
        </div>`;
      // A flood from one sender can't burn the shop's sending quota: past the hourly cap the
      // message still waits in Messages (status stays "new"), it just isn't emailed.
      // The shop-wide hourly/daily budget (claimEmailSend) also applies, so rotating fake sender
      // addresses can't drain the Gmail quota either.
      const notifyOwner = await claimEmailSend(db, "ownerNotify", senderOk ? m.email : "invalid-sender", { failOpen: true });
      if (!notifyOwner) console.warn("Contact message not emailed to the shop: sender or shop-wide email limit reached");
      // The same hourly cap keeps a flood from buzzing the phone.
      if (notifyOwner) await onNewMessage(event.data.ref?.id, m);
      if (notifyOwner) try {
        await sendEmail({
          queue: "contactNotify",
          to: (typeof ADMIN_TO === "function" ? ADMIN_TO() : ADMIN_TO),
          subject: `[CONTACT] ${String(m.subject || m.name || "New message").slice(0, 120)}`,
          html,
          secret: RESEND_API_KEY.value(),
        });
        // Don't undo an admin who already opened/archived it in Messages.
        await db.runTransaction(async (tx) => {
          const cur = await tx.get(event.data.ref);
          if (cur.exists && cur.get("status") === "new") tx.update(event.data.ref, { status: "emailed" });
        });
      } catch (err) {
        console.error("Contact message email failed", err);
      }

      // Confirmation to the visitor (Settings › Notifications › Contact form › Message received), or, while the shop is
      // closed and Bookings › Hours & rules › Away reply is on, the away reply in its place (plan 4, 3.7; awayReply.js).
      const notificationSettings = await loadNotificationSettings();
      const language = await shopLanguage(db);
      const away = senderOk
        ? await awayReplyNow({ db, engineOn: require("./bookings").engineOn, zone: zone(), nowMs: now(), language }).catch((err) => {
          console.warn("Away reply check failed", err);
          return null;
        })
        : null;
      if (!away && notificationSettings.contact_reply?.enabled === false) return;
      // Anyone can type any address into the form, so this email must not be a relay: at most
      // one per address per day, and none of the visitor's own text (subject/message) is echoed
      // back; only the name, escaped and shortened. Older saved templates that still use
      // {{subject}}/{{message}} get blanks.
      if (!senderOk || !(await claimEmailSend(db, "visitorReply", m.email))) return;
      // compileEmailTemplate escapes and keeps "$" literal itself.
      const safe = (v) => String(v == null ? "" : v);
      const there = language === "fr" && away ? "à vous" : "there";
      const values = {
        customer_name: safe(m.name || there).replace(/\s+/g, " ").trim().slice(0, 60) || there,
        email: safe(m.email),
        subject: "",
        message: "",
      };
      // The away words are already in the shop's language, so the compiler gets them as they are ("en" = no swap).
      const compiled = away
        ? compileEmailTemplate("contact_reply", { ...notificationSettings, contact_reply: awayTemplate(language, !!away.back) }, { ...values, away_words: away.words, back: away.back }, undefined, { language: "en" })
        : compileEmailTemplate("contact_reply", notificationSettings, values, undefined, { language });
      try {
        await sendEmail({
          to: m.email, kind: away ? "away-reply" : "contact-reply",
          subject: compiled.subject.replace(/&lt;|&gt;|&amp;|&quot;/g, (x) => ({ "&lt;": "<", "&gt;": ">", "&amp;": "&", "&quot;": '"' }[x])),
          html: compiled.html,
          secret: RESEND_API_KEY.value(),
        });
      } catch (err) {
        console.error("Contact confirmation email failed", err);
      }
    }
  );

  const onCustomerCreated = onDocumentCreated(
    { document: "customers/{customerId}", secrets: withPlatformKey([RESEND_API_KEY]) },
    async event => {
      const customer = event.data?.data() || {};
      if (!customer.email) return;
      // Only welcome the signed-in account's own, verified address: a profile doc names any
      // email it likes, so the address must match the Auth user behind the uid (email-link
      // sign-in verifies it). Anything else would let anyone mail a stranger.
      let authUser = null;
      try {
        authUser = await admin.auth().getUser(event.params?.customerId);
      } catch (err) {
        console.warn("Welcome email skipped: no matching account", err?.code || "");
        return;
      }
      const authEmail = String(authUser?.email || "").trim().toLowerCase();
      if (!authUser?.emailVerified || !authEmail || authEmail !== String(customer.email).trim().toLowerCase()) {
        console.warn("Welcome email skipped: profile email is not the account's verified email");
        return;
      }

      const notificationSettings = await loadNotificationSettings();
      if (notificationSettings.customer_welcome?.enabled === false) {
        return;
      }
      if (!(await customerAccountsEnabled())) return;

      const compiled = compileEmailTemplate("customer_welcome", notificationSettings, {
        customer_name: customer.name || "there",
        email: customer.email,
        button_url: siteLink("/account"),
      }, undefined, { language: await shopLanguage(db) });

      try {
        await sendEmail({
          queue: "welcome",
          to: customer.email,
          subject: compiled.subject,
          html: compiled.html,
          secret: RESEND_API_KEY.value(),
        });
        console.log("Welcome email sent to a new customer");
      } catch (err) {
        console.error("Welcome email failed", err);
      }
    }
  );

  // ──────────────────────────────────────────────────────────────
  // 11. HTTP Endpoint: Send Test Email (Admin Secure)
  // ──────────────────────────────────────────────────────────────
  const sendTestEmail = onBrowserRequest(
    { secrets: withPlatformKey([RESEND_API_KEY]) },
    async (req, res) => {
      if (applyCors(req, res)) return;
      if (req.method !== "POST") {
        res.status(405).send("Method Not Allowed");
        return;
      }

      const adminUser = await requireAdmin(req, res);
      if (!adminUser) return;

      const body = req.body || {};
      // Admin › Messages › Reply: answer a contact message (functions/messageReply.js).
      if (body.action === "replyToMessage") {
        try {
          const out = await require("./messageReply").handleMessageReply(body, {
            db, sendEmail, secret: RESEND_API_KEY.value(), adminEmail: adminUser.email || "",
            setupName: require("./shopConfig").shopConfig.senderName,
          });
          res.status(out.status).json(out.json);
        } catch (err) {
          console.error("message reply failed:", err);
          res.status(500).json({ error: "The reply could not be sent. Try again in a moment." });
        }
        return;
      }
      // Admin › Stockists › Mark paid › Email a receipt (functions/stockistReceipt.js), only on the owner's press.
      if (body.action === "stockistReceipt") {
        try {
          const out = await require("./stockistReceipt").handleStockistReceipt(body, {
            db, sendEmail, secret: RESEND_API_KEY.value(), setupName: require("./shopConfig").shopConfig.senderName,
          });
          res.status(out.status).json(out.json);
        } catch (err) {
          console.error("stockist receipt failed:", err);
          res.status(500).json({ error: "The receipt could not be sent. Try again in a moment." });
        }
        return;
      }
      // Admin › Stockists › Invoices › Remind (functions/stockistReceipt.js), only on the owner's press.
      if (body.action === "stockistNote") {
        try {
          const out = await require("./stockistReceipt").handleStockistNote(body, { db, sendEmail, secret: RESEND_API_KEY.value(), setupName: require("./shopConfig").shopConfig.senderName, siteUrl: require("./shopConfig").shopConfig.siteUrl });
          res.status(out.status).json(out.json);
        } catch (err) {
          console.error("stockist note failed:", err);
          res.status(500).json({ error: "The email could not be sent. Try again in a moment." });
        }
        return;
      }
      // Admin › Stock › Reorder › Order more › Email the order (functions/supplierOrder.js), only on the owner's press.
      if (body.action === "supplierOrder") {
        try {
          const out = await require("./supplierOrder").handleSupplierOrder(body, { sendEmail, secret: RESEND_API_KEY.value(), setupName: require("./shopConfig").shopConfig.senderName });
          res.status(out.status).json(out.json);
        } catch (err) {
          console.error("supplier order failed:", err);
          res.status(500).json({ error: "The order could not be sent. Try again in a moment." });
        }
        return;
      }
      // Settings › Notifications › Waiting to send: the retry queue (never its HTML, which can
      // hold gift-card codes and download links), Retry now and Stop retrying.
      if (body.action === "emailQueue" || body.action === "retryEmail" || body.action === "cancelEmail") {
        try {
          if (body.action === "emailQueue") {
            const snap = await db.collection("emailOutbox").orderBy("createdAt", "desc").limit(50).get();
            res.status(200).json({ entries: snap.docs.filter(d => d.data().status !== "sent").map(d => publicOutboxEntry(d.id, d.data())) });
            return;
          }
          const id = String(body.id || "");
          if (!/^[a-f0-9]{24}$/.test(id)) { res.status(400).json({ error: "Unknown queued email." }); return; }
          if (body.action === "cancelEmail") {
            const ref = db.collection("emailOutbox").doc(id);
            // Never claim "stopped" while a sweep is sending it right now (it holds the lease).
            const outcome = await db.runTransaction(async tx => {
              const snap = await tx.get(ref);
              if (!snap.exists || snap.data().status === "sent") return { gone: true };
              const lease = Date.parse(snap.data().leaseUntil || "");
              if (Number.isFinite(lease) && lease > Date.now()) return { busy: true };
              tx.delete(ref);
              return { entry: snap.data() };
            });
            if (outcome.gone) { res.status(404).json({ error: "That email is no longer waiting — it was sent or already removed." }); return; }
            if (outcome.busy) { res.status(409).json({ error: "That email is being sent right now. Refresh in a minute to see whether it went." }); return; }
            const entry = outcome.entry;
            await logEmailAttempt({ to: Array.isArray(entry.to) ? entry.to.join(", ") : String(entry.to || ""), subject: entry.subject, kind: entry.kind || "", outboxId: id,
              status: "cancelled", error: `Stopped by ${adminUser.email || "the shop"} after ${Number(entry.attempts) || 1} tries. It will not be sent.` });
            res.status(200).json({ status: "cancelled" });
            return;
          }
          const result = await sendQueuedEmail(id, { force: true });
          if (result.status === "skipped") { res.status(409).json({ error: "That email is already being sent, or is no longer waiting. Refresh the list." }); return; }
          res.status(200).json(result);
        } catch (err) {
          console.error("email queue action failed:", err);
          res.status(500).json({ error: "The email queue could not be read. Try again in a moment." });
        }
        return;
      }

      // Settings › Email sender › Shop alerts › Send me last week's summary now.
      if (body.action === "weeklySummaryNow") {
        try {
          const { subject } = await sendWeeklySummary();
          res.status(200).json({ ok: true, subject });
        } catch (err) {
          console.error("weeklySummaryNow failed:", err);
          res.status(500).json({ error: "The summary couldn't be sent just now. Check Recent deliveries below and try again in a minute." });
        }
        return;
      }

      // Emails › Shop alerts › Send me last month's now (what Google brought in).
      if (body.action === "monthlySearchNow") {
        try {
          res.status(200).json({ ok: true, ...await sendMonthlySearch() });
        } catch (err) {
          console.error("monthlySearchNow failed:", err);
          res.status(500).json({ error: "That email couldn't be sent just now. Try again in a minute." });
        }
        return;
      }

      // Settings › Email sender › Shop alerts › Send me today's fair summary now.
      if (body.action === "fairDaySummaryNow") {
        try {
          const result = await sendFairDaySummary(Date.now(), { force: true });
          if (!result.sent) {
            res.status(200).json({ ok: true, sent: false, reason: result.reason });
            return;
          }
          res.status(200).json({ ok: true, sent: true, subject: result.subject });
        } catch (err) {
          console.error("fairDaySummaryNow failed:", err);
          res.status(500).json({ error: "The fair summary couldn't be sent just now. Check Recent deliveries below and try again in a minute." });
        }
        return;
      }

      // Settings › Notifications › Gmail sending › Check connection: signs in to Gmail without
      // sending anything, so a revoked or mistyped app password shows up before an order does.
      if (body.action === "verifyGmail") {
        res.status(200).json(await mailer.checkGmail());
        return;
      }

      // Settings › Email sender › Gmail sending: the address Gmail sends from and the backup without it.
      if (body.action === "senderStatus") {
        res.status(200).json(await mailer.senderStatus());
        return;
      }

      const { templateId, email } = body;
      if (!templateId || !email) {
        res.status(400).json({ error: "Missing templateId or email" });
        return;
      }
      if (!Object.prototype.hasOwnProperty.call(DEFAULT_NOTIFICATIONS, templateId) || templateId === "brand") {
        res.status(400).json({ error: "Unknown email template." });
        return;
      }
      if (!cleanRecipients(email)) {
        res.status(400).json({ error: "Enter one valid email address for the test." });
        return;
      }

      try {
        const notificationSettings = await loadNotificationSettings();
        // Send test uses what the admin sees in the editor, saved or not (bounded, admin-only).
        // The French tab's test (code plan 25.9): only for an email that has French words.
        const french = body.language === "fr" && !!DEFAULT_NOTIFICATIONS_FR[templateId];
        const say = sayer(french ? "fr" : "en");
        const draft = body.template && typeof body.template === "object" ? body.template : null;
        if (draft) {
          const field = (value, max) => (typeof value === "string" ? value.slice(0, max) : undefined);
          const fields = { subject: field(draft.subject, 300), body: field(draft.body, 10000), buttonText: field(draft.buttonText, 80), signoff: field(draft.signoff, 500) };
          const given = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined));
          // A French draft is the template's French words (`<template>.fr`), so the test is what a French shopper gets.
          notificationSettings[templateId] = french
            ? { ...notificationSettings[templateId], fr: { ...(notificationSettings[templateId]?.fr || {}), ...given } }
            : { ...notificationSettings[templateId], ...given };
        }
        const draftBrand = body.brand && typeof body.brand === "object" ? body.brand : null;
        if (draftBrand) {
          const brand = { ...notificationSettings.brand };
          if (typeof draftBrand.logoUrl === "string" && (draftBrand.logoUrl === "" || /^https:\/\/[^\s"'<>]{1,500}$/.test(draftBrand.logoUrl))) brand.logoUrl = draftBrand.logoUrl;
          if (typeof draftBrand.brandColor === "string" && /^#[0-9a-f]{3,8}$/i.test(draftBrand.brandColor)) brand.brandColor = draftBrand.brandColor;
          if (["light", "dark", "market", "index"].includes(draftBrand.emailTheme)) brand.emailTheme = draftBrand.emailTheme;
          notificationSettings.brand = brand;
        }

        const stillThinking = templateId === "still_thinking"
          ? await require("./stillThinking").sampleValues(db, { notificationSettings, siteLink, sign: shopSign, escapeHtml: escContact, french }) : null;
        const priceDrop = templateId === "price_drop"
          ? await require("./priceDrop").sampleValues(db, { notificationSettings, siteLink, sign: shopSign, escapeHtml: escContact, french }) : null;
        const launch = ["launch_joined", "launch_early", "launch_out"].includes(templateId)
          ? await require("./launches").sampleValues(db, { notificationSettings, siteLink, escapeHtml: escContact, zone: require("./shared/shopTimeZone").shopTimeZone, french }) : null;
        const bringsBack = templateId === "first_hello" || templateId === "missed_you";
        const bringBack = bringsBack
          ? await require("./bringBack").sampleValues(db, templateId, { notificationSettings, siteLink, sign: shopSign, escapeHtml: escContact, french }) : null;
        const { isCartReminder, cartOffer } = require("./shared/cartReminders");
        // The page's own offer, saved or not yet, so the test shows what is on screen.
        if (templateId === "abandoned_cart_step3" && "offer" in body) notificationSettings[templateId] = { ...notificationSettings[templateId], offer: cartOffer({ offer: body.offer }) };
        const cart = isCartReminder(templateId)
          ? await require("./cartReminderJobs").sampleValues(db, templateId, { notificationSettings, siteLink, sign: shopSign, escapeHtml: escContact, french }) : null;
        const welcome = templateId === "welcome_offer"
          ? require("./welcomeOfferJobs").sampleValues("offer" in body ? { offer: body.offer, days: body.days } : notificationSettings.welcome_offer, { siteLink, sign: shopSign, french }) : null;
        const birthday = templateId === "birthday_treat"
          ? require("./birthdayTreatJobs").sampleValues("value" in body ? { value: body.value, days: body.days } : notificationSettings.birthday_treat, { siteLink, sign: shopSign, french }) : null;
        const books = sellsBooks(notificationSettings.sells);
        const us = shopCountry() === "US";
        const mockVars = {
          customer_name: "Maya Chen",
          order_id: "A1042",
          tracking_carrier: us ? "USPS" : "Canada Post",
          tracking_number: "123456789012",
          total_price: `${shopSign()}45.00`,
          payment_method: us ? "Bank transfer" : "Interac e-Transfer",
          shipping_method: us ? "USPS Ground Advantage" : "Canada Post Expedited Parcel",
          delivery_estimate: "2-4 business days after dispatch",
          order_url: siteLink("/track"),
          email: "maya@example.com",
          status: "out for delivery",
          // A shop that doesn't sell books (plan 10.23) gets a sample message in its own words.
          subject: books ? "Stocking your books" : "Stocking your work",
          message: books ? "Hello! Do you sell wholesale to independent bookshops?" : "Hello! Do you sell wholesale to independent shops?",
          tracking_url: us ? "https://tools.usps.com/go/TrackConfirmAction" : "https://www.canadapost-postescanada.ca/track-reperage/en",
          cart_url: siteLink("/checkout"),
          button_url: siteLink("/track"),
          // Gift card email (gift_card)
          recipient_name: "Sam",
          sender_name: "Maya",
          amount: `${shopSign()}50.00`,
          code: "ABCD-EFGH-JKMN-PQRS",
          expires: "",
          // Payment link reminder (payment_link_reminder)
          expires_on: "November 5, 2026",
          // Payment link (payment_link)
          note: french ? "Merci pour votre commande de 40 exemplaires." : "Thanks for ordering 40 copies.",
          shop_url: siteLink("/"),
          items_table: risoLines(
            risoLine({ words: `Canvas tote bag<div style="color:#888;font-size:13px;font-weight:400;">×1</div>`, amount: `${shopSign()}35.00` }),
            risoTotal(say("Subtotal"), `${shopSign()}35.00`) + risoTotal(say("Shipping"), `${shopSign()}10.00`) + risoTotal(say("Total"), `${shopSign()}45.00`, { sum: true }),
          ),
        };

        let sampleDownloadSection = "";
        if (templateId === "order_confirmation") {
          sampleDownloadSection = `
            <div style="margin-top:28px;padding:24px;background:#f8f6ff;border-radius:16px;border:1px solid #7c3aed20;">
              <h3 style="margin-top:0;font-size:13px;letter-spacing:.15em;text-transform:uppercase;color:#7c3aed;">${say("Digital Library Access")} ${french ? "(exemple)" : "(Sample)"}</h3>
              <p style="font-size:11px;color:#666;margin-bottom:16px;line-height:1.5;">${french ? `Cliquez sur les liens ci-dessous pour télécharger vos ${books ? "livres" : "fichiers"} numériques. Par sécurité, ces liens restent actifs 24 heures.` : `Click the links below to download your digital ${books ? "books" : "files"}. For security, these download links are active for 24 hours.`}</p>
              <table style="width:100%;font-size:12px;border-collapse:collapse;">
                <tr>
                  <td style="padding:8px 0;border-bottom:1px solid #7c3aed10;"><strong>Sample download</strong></td>
                  <td style="padding:8px 0;text-align:right;border-bottom:1px solid #7c3aed10;">
                    <a href="#" style="display:inline-block;background:#7C3AED;color:#fff;text-decoration:none;padding:6px 12px;border-radius:6px;font-size:10px;font-weight:bold;letter-spacing:.05em;text-transform:uppercase;">${say("Download File")}</a>
                  </td>
                </tr>
              </table>
            </div>
          `;
        }

        const compiled = compileEmailTemplate(templateId, notificationSettings, { ...mockVars, ...(french ? { expires_on: "5 novembre 2026" } : {}), ...(stillThinking || {}), ...(priceDrop || {}), ...(launch || {}), ...(bringBack || {}), ...(cart || {}), ...(welcome || {}), ...(birthday || {}) }, sampleDownloadSection, { language: french ? "fr" : "en" });

        await sendEmail({
          to: email,
          subject: `[TEST] ${compiled.subject}`,
          html: compiled.html,
          secret: RESEND_API_KEY.value(),
        });

        res.status(200).json({ success: true, subject: `[TEST] ${compiled.subject}` });
      } catch (err) {
        console.error("sendTestEmail failed:", err);
        res.status(500).json({ error: err.message });
      }
    }
  );

  return { onContactMessage, onCustomerCreated, sendTestEmail };
}

module.exports = { shopEmails };
