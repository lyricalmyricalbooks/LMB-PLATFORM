// Newsletter double opt-in and privacy requests of createStripeCheckoutSession: signup and its confirmation link,
// a shopper's request for their data or its erasure, and the admin's export and erase. Moved out of index.js as is
// (functions/CLAUDE.md › Cloud Functions › Action table): index.js passes in its own db, admin SDK, email sender and
// guards, so the vm-based handler tests' fakes still apply.

const { shopHas } = require("./featureGate");
const crypto = require("crypto");
const { pressName } = require("./shared/shopIdentity");
const { shopConfig } = require("./shopConfig");
const { readerHistory } = require("./newsletterResults");
const { referralCodeFor } = require("./shared/referrals");
const { welcomeKey } = require("./welcomeOfferJobs");
const { deleteReviewPhotos } = require("./reviewPhotos");
const { bookingPaid, redactedBookingFields, redactedTicketOrderFields } = require("./privacyData");

function privacyActions({
  forgetWallet = async () => ({ ok: true }),
  db, admin, ADMIN_TO, GIFT_CARD_PERSONAL, LIMITS, RESEND_API_KEY, claimEmailSendDetailed, confirmationEmail,
  confirmedRecord, escapeHtml, findByEmailData, footerAddress, giftCardsFor, hitLimit, marketingUnsubscribeKey,
  neverPaid, normMarketingEmail, optOutId, pendingRecord, privacyRequestRecord, publicOutboxEntry,
  purposeToken, purposeTokenMatches, readAdminSecret, redactedOperationsFields, redactedOrderFields,
  requireAdmin, reviewErasure, sendEmail, siteLink, unsubscribeToken,
  sendWelcome = async () => false,
}) {
  // ──────────────────────────────────────────────────────────────
  // Newsletter double opt-in. Signup stores a PENDING record (+ consent text and time) and mails a signed
  // confirmation link; only the link makes the address a subscriber. Browsers never write `newsletter`
  // (firestore.rules), so a stranger cannot seed the list. Unsubscribe is the shared signed link
  // (`action: "unsubscribe"`), which deletes newsletter/<email> and records the opt-out.
  // ──────────────────────────────────────────────────────────────
  const newsletterLinks = async email => {
    const key = await marketingUnsubscribeKey();
    const e = encodeURIComponent(normMarketingEmail(email));
    return {
      confirmUrl: siteLink(`/track?newsletter_confirm=1&e=${e}&t=${purposeToken(email, key, "newsletter-confirm")}`),
      unsubscribeUrl: siteLink(`/track?unsubscribe=1&e=${e}&t=${unsubscribeToken(email, key)}`),
    };
  };

  async function handleNewsletterSignup(req, res) {
    if (!(await hitLimit(db, "track", req, LIMITS.track))) return res.status(429).json({ error: "too_many" });
    const email = normMarketingEmail(req.body?.email);
    if (!/^[^\s@/]+@[^\s@/]+\.[^\s@/]{2,}$/.test(email) || email.length > 254) return res.status(400).json({ error: "invalid" });
    if (!(await shopHas(db, "newsletter"))) return res.status(409).json({ error: "off" });
    try {
      const ref = db.collection("newsletter").doc(email);
      const existing = await ref.get();
      // Already confirmed (or a legacy subscriber): nothing to send, and the answer looks the same.
      if (existing.exists && existing.data()?.status !== "pending") return res.status(200).json({ ok: true });
      const claim = await claimEmailSendDetailed(db, "newsletterConfirm", email, { failOpen: false });
      if (!claim.allowed) {
        // A confirmation went to this address in the last day: stay quiet. Over the shop-wide budget: ask to retry.
        if (claim.reason === "address") return res.status(200).json({ ok: true });
        return res.status(429).json({ error: "busy" });
      }
      // The press's own name (Sender name, else Text & labels › Site name; plan 5.8) in the email and the consent.
      const website = (await db.collection("settings").doc("website").get()).data() || {};
      const shopName = String(website.communications?.fromName || "").trim() || pressName(website, shopConfig.senderName);
      await ref.set(pendingRecord(email, req.body?.source, new Date().toISOString(), shopName));
      const { confirmUrl, unsubscribeUrl } = await newsletterLinks(email);
      const mail = confirmationEmail({ shopName, confirmUrl, unsubscribeUrl, address: footerAddress(website.location) });
      await sendEmail({ queue: "newsletterConfirm", secret: RESEND_API_KEY.value(), to: email, subject: mail.subject, html: mail.html })
        .catch(err => console.warn("newsletter confirmation email failed:", err.message));
      return res.status(200).json({ ok: true });
    } catch (err) {
      console.error("Newsletter signup failed:", err);
      return res.status(500).json({ error: "failed" });
    }
  }

  async function handleNewsletterConfirm(req, res) {
    if (!(await hitLimit(db, "track", req, LIMITS.track))) return res.status(429).json({ error: "too_many" });
    const email = normMarketingEmail(req.body?.email);
    const key = (await readAdminSecret("marketing")).unsubscribeKey;
    if (!email || !purposeTokenMatches(email, String(req.body?.token || ""), key, "newsletter-confirm")) return res.status(400).json({ error: "invalid_link" });
    try {
      const ref = db.collection("newsletter").doc(email);
      const next = await db.runTransaction(async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists) return null;
        const record = snap.data();
        const confirmed = confirmedRecord(record, new Date().toISOString());
        if (confirmed !== record) {
          tx.set(ref, confirmed);
          // They signed up again after an earlier unsubscribe, which would otherwise keep every email from them. Only when
          // a pending signup is confirmed: opening an old link again never undoes a later unsubscribe.
          tx.delete(db.collection("marketing-optout").doc(optOutId(email)));
        }
        return confirmed;
      });
      // No record: it was removed (unsubscribed or erased) after the email went out, so the old link must not revive it.
      if (!next) return res.status(410).json({ error: "expired" });
      const { unsubscribeUrl } = await newsletterLinks(email);
      const welcome = await sendWelcome({ email, record: next, unsubscribeUrl });
      // The browser that opened the link has proven the address, so product pages may name it (stillThinking.js).
      return res.status(200).json({ confirmed: true, reader: purposeToken(email, key, "still-thinking"), ...(welcome ? { welcome: true } : {}) });
    } catch (err) {
      console.error("Newsletter confirm failed:", err);
      return res.status(500).json({ error: "failed" });
    }
  }

  // A privacy request (copy of my data / delete my data). Anyone can ask, so nothing is
  // sent or deleted automatically: the shop confirms the person owns the address (reply
  // from it), then uses Settings › Privacy requests to export or erase.
  const askedToday = async ({ email, type }) => (await db.collection("privacyRequests").where("email", "==", email).get()).docs
    .some(d => d.data()?.type === type && Date.parse(d.data()?.createdAt || "") > Date.now() - 24 * 60 * 60 * 1000);

  async function handlePrivacyRequest(req, res) {
    const { email, type, message } = req.body || {};
    if (!(await hitLimit(db, "track", req, LIMITS.track))) {
      res.status(429).json({ error: "too_many" });
      return;
    }
    const record = privacyRequestRecord(email, type, message);
    if (!record) {
      res.status(400).json({ error: "invalid" });
      return;
    }
    try {
      // Anyone can type any address: the same address asking for the same thing again within a day adds neither a second
      // record nor a second email. Asking for something else the same day (a copy, then deletion) is still recorded,
      // without another email. The shop-wide email budget caps the rest: over it, a request is recorded
      // (Settings › General › Privacy requests) but not mailed.
      const claim = await claimEmailSendDetailed(db, "privacyNotify", record.email, { failOpen: true });
      if (!claim.allowed && claim.reason === "address" && await askedToday(record)) {
        res.status(200).json({ ok: true });
        return;
      }
      await db.collection("privacyRequests").add(record);
      if (!claim.allowed) {
        res.status(200).json({ ok: true });
        return;
      }
      await sendEmail({
        queue: "privacyRequest",
        secret: RESEND_API_KEY.value(),
        to: (typeof ADMIN_TO === "function" ? ADMIN_TO() : ADMIN_TO),
        subject: `Privacy request (${record.type === "delete" ? "delete data" : "copy of data"}) · ${record.email}`,
        html: `<p><strong>${escapeHtml(record.email)}</strong> asked for ${record.type === "delete" ? "their personal data to be deleted" : "a copy of their personal data"}.</p>${record.message ? `<blockquote>${escapeHtml(record.message)}</blockquote>` : ""}<p>Confirm the request by email with that address first, then open Admin › Settings › General › Privacy requests.</p>`,
      }).catch(err => console.warn("privacy request email failed:", err.message));
      res.status(200).json({ ok: true });
    } catch (err) {
      console.error("Privacy request failed:", err);
      res.status(500).json({ error: "failed" });
    }
  }

  // Everything the shop holds about one email address (any capitalisation: see privacyData.js). `scan: false` (the
  // shopper's own copy) uses indexed lookups only, so a signed-in visitor can never make the shop read whole collections.
  async function personalDataFor(email, { scan = true } = {}) {
    const find = (collection, field, options = {}) => findByEmailData(db, collection, field, email, { ...options, scan });
    const [orders, alerts, carts, contacts, messages, newsletter, queuedEmails, emailRows, giftCards, bookings, waiting, packs, ticketOrders, forms, intro, visits, clientFiles, gifts, memberships, giftsBought, giftsReceived, rentals, launchLists, launchGuests, pledges, repeats] = await Promise.all([
      find("orders", "customer.email"), find("stockAlerts", "email"),
      find("abandoned-carts", "email"), find("reviewContacts", "email"),
      find("contactMessages", "email"), db.collection("newsletter").doc(email).get(),
      // Emails waiting in the retry queue to or about this person, and their delivery-log rows
      // (`to` can list several recipients, so it is matched as a list).
      db.collection("emailOutbox").where("toLower", "array-contains", email).get().then(s => s.docs),
      find("emailLog", "to", { contains: true }),
      giftCardsFor(db, email),
      // Times they booked and waiting lists they joined (bookings.js).
      find("bookings", "customer.email"),
      // Both waiting lists: a full day or class (bookingWaitlist) and "tell me if an earlier time opens" (bookingEarlier).
      Promise.all([find("bookingWaitlist", "email"), find("bookingEarlier", "email")]).then(([days, earlier]) => Object.assign([...days, ...earlier], { truncated: !!(days.truncated || earlier.truncated) })),
      // Packs of visits they bought (bookings.js).
      find("bookingPacks", "customer.email"),
      // Event tickets they bought (events.js).
      find("eventOrders", "customer.email"),
      // The form they signed before their first visit (bookings.js, health answers).
      find("bookingForms", "email"),
      // Their first-visit price claim (bookings.js), kept under a hash of the address.
      db.collection("bookingIntros").doc(crypto.createHash("sha256").update(email).digest("hex")).get(),
      // The team's visit notes and before/after photos (admin-only clientVisits). The owner's export and erase cover them;
      // the shopper's own copy leaves them out: they are the team's private notes, not something the shopper gave.
      scan ? find("clientVisits", "email") : Promise.resolve(Object.assign([], { truncated: false })),
      // Files the team kept with them on the client card (admin-only clientFiles, Bookings plan 4, 3.2): same as the notes.
      scan ? find("clientFiles", "email") : Promise.resolve(Object.assign([], { truncated: false })),
      // Gifts they gave from the Support page (giving.js).
      find("gifts", "customer.email"),
      // Their memberships (memberships.js).
      find("memberships", "customer.email"),
      // Gift memberships they bought, or were given (memberships.js, M5a).
      find("membershipGifts", "buyer.email"),
      find("membershipGifts", "to.email"),
      // Things they rented (rentals.js).
      find("rentals", "customer.email"),
      // Launches they joined the list for (launches.js).
      find("launchPeople", "email"),
      // Launches they could buy early (earlyAccess.js).
      find("launchGuests", "email"),
      // Gifts they give every month (giving.js): the arrangement itself; each month's gift is among `gifts`.
      find("givingPledges", "customer.email"),
      // Their repeat deliveries (repeatOrders.js).
      find("repeats", "customer.email"),
    ]);
    const memberGifts = Object.assign([...new Map([...giftsBought, ...giftsReceived].map((d) => [d.id, d])).values()], { truncated: !!(giftsBought.truncated || giftsReceived.truncated) });
    // The owner's private note on them, and what the shop helper recorded when it wrote one (shopDo/customers.js). Both are
    // the shop's own notes, so like the visit notes they are in the owner's export and erase, not the shopper's own copy.
    const customerNotes = scan ? await find("customerNotes", "email") : Object.assign([], { truncated: false });
    const notePath = `customerNotes/${crypto.createHash("sha256").update(email).digest("hex")}`;
    const helperNotes = scan ? (await db.collection("helperChanges").where("action", "==", "customer.note").get()).docs.filter(d => (d.data()?.lines || []).some(l => l?.path === notePath)) : [];
    // What they bought in person and paid for with credit, a gift card or a reward (tillTabs.js).
    const tillTabs = await find("tillTabs", "email");
    // Their loyalty points and what earned them (bookings.js), kept under a hash of the address.
    const emailHash = crypto.createHash("sha256").update(email).digest("hex");
    const loyalty = await db.collection("loyalty").doc(emailHash).get();
    const loyaltyEntries = loyalty.exists ? (await loyalty.ref.collection("entries").get()).docs : [];
    // Their shop card (customerCards.js): its code, when they got it and how often it was scanned.
    const shopCard = await db.collection("shopCards").doc(emailHash).get();
    // The team's booking rule and note about them ("ask for a card", "can't book online"): the shop's own, like the notes.
    const clientRule = scan ? await db.collection("bookingClients").doc(emailHash.slice(0, 32)).get() : null;
    // The product they last looked at, for the "Still on your mind?" email (stillThinking.js).
    const look = await db.collection("productLooks").doc(optOutId(email)).get();
    // The hello and "we've missed you" emails they had (bringBack.js).
    const returnEmails = await db.collection("returnEmails").doc(optOutId(email)).get();
    // The welcome code they were sent for joining the newsletter (welcomeOfferJobs.js).
    const welcomeOffer = await db.collection("welcomeOffers").doc(welcomeKey(email)).get();
    // Codes an email made for them alone (cartReminderJobs.js).
    const personalCodes = (await db.collection("discounts").where("allowedCustomerEmails", "==", email).get()).docs.filter(d => d.data()?.madeFor);
    // What they saved, for the "It's cheaper now" email (priceDrop.js).
    const savedList = await db.collection("savedProducts").doc(optOutId(email)).get();
    // Which newsletters they opened and clicked (newsletterResults.js).
    const newslettersRead = await readerHistory(db, optOutId(email));
    // Private fulfilment notes kept about the person's orders (admin-only order-operations).
    const operations = orders.length ? (await db.getAll(...orders.map(o => db.collection("order-operations").doc(o.id)))).filter(d => d.exists) : [];
    // Their trade account, or the note they wrote asking for one (tradeDesk.js), kept under the address itself.
    const tradeAccount = await db.collection("stockists").doc(email).get();
    let user = null;
    try { user = await admin.auth().getUserByEmail(email); } catch (err) {
      // Only "no such account" means there is none: any other answer must stop here, or an erase would say it finished
      // with the account still there.
      if (err?.code && !["auth/user-not-found", "auth/invalid-email"].includes(err.code)) throw err;
    }
    const profile = user ? await db.collection("customers").doc(user.uid).get() : null;
    // What they keep in their account: saved products and addresses (customerAccount.js).
    const accountLists = user ? await db.collection("customerLists").doc(user.uid).get() : null;
    const reviews = contacts.length
      ? (await Promise.all(contacts.map(c => db.collection("reviews").doc(c.id).get()))).filter(r => r.exists)
      : [];
    const incompleteScan = [["orders", orders], ["stockAlerts", alerts], ["abandoned-carts", carts], ["reviewContacts", contacts], ["contactMessages", messages], ["emailLog", emailRows], ["bookings", bookings], ["bookingWaitlist", waiting], ["bookingPacks", packs], ["eventOrders", ticketOrders], ["bookingForms", forms], ["clientVisits", visits], ["clientFiles", clientFiles], ["gifts", gifts], ["memberships", memberships], ["membershipGifts", memberGifts], ["rentals", rentals], ["launchPeople", launchLists], ["launchGuests", launchGuests], ["givingPledges", pledges], ["repeats", repeats], ["customerNotes", customerNotes], ["tillTabs", tillTabs]].filter(([, d]) => d.truncated).map(([n]) => n);
    // One to a line, so two features adding their own don't clash.
    return {
      orders,
      alerts,
      launchLists,
      launchGuests,
      carts,
      contacts,
      messages,
      newsletter,
      user,
      profile,
      reviews,
      queuedEmails,
      emailRows,
      giftCards,
      bookings,
      waiting,
      packs,
      ticketOrders,
      forms,
      intro,
      visits,
      clientFiles,
      gifts,
      memberships,
      memberGifts,
      rentals,
      pledges,
      repeats,
      tillTabs,
      loyalty,
      loyaltyEntries,
      shopCard,
      clientRule,
      customerNotes,
      helperNotes,
      operations,
      look,
      returnEmails,
      welcomeOffer,
      personalCodes,
      savedList,
      tradeAccount,
      accountLists,
      newslettersRead,
      incompleteScan,
    };
  }

  // The personal-data file for one person: what the admin downloads, and what a signed-in shopper downloads for themselves.
  function exportBody(data, email) {
    const rows = docs => docs.map(d => ({ id: d.id, ...d.data() }));
    const strip = o => { const { downloadToken, trackingKey, clientIp, ...rest } = o; return rest; };
    return {
      email,
      exportedAt: new Date().toISOString(),
      account: data.user ? { uid: data.user.uid, createdAt: data.user.metadata?.creationTime || null } : null,
      profile: data.profile?.exists ? data.profile.data() : null,
      newsletter: data.newsletter.exists ? data.newsletter.data() : null,
      orders: rows(data.orders).map(strip),
      orderNotesAndHistory: rows(data.operations),
      backInStockAlerts: rows(data.alerts),
      launchLists: rows(data.launchLists || []),
      earlyAccess: rows(data.launchGuests || []),
      savedCarts: rows(data.carts),
      reviews: data.reviews.map(r => ({ id: r.id, ...r.data() })),
      contactMessages: rows(data.messages),
      giftCards: rows(data.giftCards).map(({ code, holds, ...card }) => card),
      bookings: rows(data.bookings).map(({ manageKeyHash, pendingKey, sessions, paidSession, paymentIntent, ...booking }) => booking),
      bookingWaitingList: rows(data.waiting),
      bookingForms: rows(data.forms),
      bookingFirstVisitPrice: data.intro?.exists ? { bookingId: data.intro.data()?.bookingId || null, at: data.intro.data()?.at || null } : null,
      ...(data.visits.length ? { clientVisitNotes: rows(data.visits) } : {}),
      ...(data.customerNotes?.length ? { customerNotes: rows(data.customerNotes) } : {}),
      // The file names and sizes the team kept; the files themselves are in the shop's private storage.
      ...(data.clientFiles?.length ? { clientFiles: rows(data.clientFiles).map(({ path, ...file }) => file) } : {}),
      // A pack's code is the customer's key: never in the file (only its last four are kept anyway).
      bookingPacks: rows(data.packs).map(({ pendingCode, sessions, paidSession, paymentIntent, mode, ...pack }) => pack),
      // Event tickets: the codes are theirs; the link keys and payment ids stay out.
      eventTickets: rows(data.ticketOrders).map(({ keyHashes, pendingKey, sessions, paidSession, paymentIntent, ticketCodes, mode, ...order }) => order),
      // Gifts: the amounts and what they wrote; the link keys and payment ids stay out.
      gifts: rows(data.gifts || []).map(({ keyHashes, pendingKey, sessions, paidSession, paymentIntent, mode, ...gift }) => gift),
      // Monthly gifts: the amount, dates and what they wrote; the link keys, card pages and provider ids stay out.
      monthlyGifts: rows(data.pledges || []).map(({ keyHashes, manageKey, sessions, subscription, invoices, checkAfter, mode, ...p }) => p),
      inPerson: rows(data.tillTabs || []).map(({ parts, by, state, ...sale }) => ({ ...sale, paidWith: (parts || []).map(({ kind, minor, last4 }) => ({ kind, minor, ...(last4 ? { last4 } : {}) })) })),
      shopCard: data.shopCard?.exists ? data.shopCard.data() : null,
      loyaltyPoints: data.loyalty?.exists ? { ...data.loyalty.data(), history: rows(data.loyaltyEntries || []) } : null,
      ...(data.clientRule?.exists ? { bookingRule: data.clientRule.data() } : {}),
      // Memberships: the plan, its state and dates, and the card's last four; the card pages and provider ids stay out.
      memberships: rows(data.memberships || []).filter(m => !m.neverStarted).map(({ sessions, cardSessions, subscription, stripeCustomer, checkAfter, mode, ...m }) => m),
      // Repeat deliveries (repeatOrders.js): what is sent, how often and where; the card's keys and pages stay out.
      repeatDeliveries: rows(data.repeats || []).map(({ card, cardSessions, cardOpen, busyUntil, dueDay, noticeDay, mode, redo, lastChangeBy, ...r }) => ({ ...r, card: card ? { brand: card.brand || "", last4: card.last4 || "" } : null })),
      // Gift memberships: the plan, the months, who it was from or for and the message; the card page stays out.
      membershipGifts: rows(data.memberGifts || []).map(({ sessions, paymentIntent, checkAfter, mode, ...g }) => g),
      // Rentals: the item, times and money; the link keys, card ids and payment pages stay out (the card's last four stay).
      rentals: rows(data.rentals || []).map(({ keyHashes, pendingKey, sessions, paymentIntent, extraPages, feeCharging, mode, card, ...r }) => ({ ...r, ...(card ? { card: { brand: card.brand || "", last4: card.last4 || "" } } : {}) })),
      lastLookedAt: data.look?.exists ? { productId: data.look.data().bookId, at: data.look.data().at, emailedAbout: data.look.data().sent || [] } : null,
      bringBackEmails: data.returnEmails?.exists ? { helloAt: data.returnEmails.data().helloAt || null, missedYouAt: data.returnEmails.data().missedAt || null } : null,
      accountSaved: data.accountLists?.exists ? { productIds: data.accountLists.data().saved || [], addresses: data.accountLists.data().addresses || [], birthday: data.accountLists.data().birthday || null, updatedAt: data.accountLists.data().updatedAt || null } : null,
      welcomeOffer: data.welcomeOffer?.exists ? { sentAt: data.welcomeOffer.data().sentAt || null, usedAt: data.welcomeOffer.data().boughtAt || null } : null,
      personalCodes: (data.personalCodes || []).map(d => { const { code, type, value, expiryDate, usageCount } = d.data(); return { code, type, value, lastDay: expiryDate || null, used: Number(usageCount) > 0 }; }),
      ...(data.tradeAccount?.exists ? { tradeAccount: data.tradeAccount.data() } : {}),
      savedProducts: data.savedList?.exists ? { productIds: data.savedList.data().items || [], at: data.savedList.data().at || null, lastEmailedAt: data.savedList.data().lastToldAt || null } : null,
      newsletters: (data.newslettersRead || []).map(({ snap, subject }) => { const { at, openedAt, firstClickAt, clickedAt } = snap.data(); return { subject, sentAt: at || null, openedAt: openedAt || null, firstClickAt: firstClickAt || null, clickedAt: clickedAt || null }; }),
      emailDeliveryLog: rows(data.emailRows).map(({ toLower, ...row }) => row),
      emailsWaitingToSend: data.queuedEmails.map(d => publicOutboxEntry(d.id, d.data())),
      ...(data.incompleteScan.length ? { incompleteScan: data.incompleteScan } : {}),
    };
  }

  // "Your data" in the shopper's own account (plan 14.7). The shopper is signed in with a verified email, so there is no
  // doubt whose data it is: a copy downloads at once, and a deletion request goes to the owner marked as verified, who
  // approves it with one tap in Settings › General › Privacy requests. Nothing is erased until the owner approves.
  async function handleMyData(req, res) {
    if (!(await hitLimit(db, "track", req, LIMITS.track))) return res.status(429).json({ error: "too_many" });
    const match = (req.headers.authorization || "").match(/^Bearer (.+)$/);
    let decoded = null;
    try { decoded = match ? await admin.auth().verifyIdToken(match[1]) : null; } catch { decoded = null; }
    const email = String(decoded?.email || "").trim().toLowerCase();
    if (!decoded || !email || decoded.email_verified === false) return res.status(401).json({ error: "sign_in" });
    try {
      if (req.body?.action === "myDataExport") {
        // A few copies an hour per account, on top of the per-connection limit above.
        if (!(await hitLimit(db, "myDataExport", req, LIMITS.myDataExport, { key: `uid:${decoded.uid || email}` }))) return res.status(429).json({ error: "too_many" });
        return res.status(200).json(exportBody(await personalDataFor(email, { scan: false }), email));
      }
      const open = await db.collection("privacyRequests").where("email", "==", email).where("status", "==", "open").get();
      if (open.docs.some(d => d.data()?.verified === true && d.data()?.type === "delete")) return res.status(200).json({ ok: true, already: true });
      const record = privacyRequestRecord(email, "delete", "Asked from the shopper's signed-in account.");
      await db.collection("privacyRequests").add({ ...record, verified: true, source: "account", uid: decoded.uid });
      const claim = await claimEmailSendDetailed(db, "privacyNotify", email, { failOpen: true });
      if (claim.allowed) {
        await sendEmail({
          queue: "privacyRequest",
          secret: RESEND_API_KEY.value(),
          to: (typeof ADMIN_TO === "function" ? ADMIN_TO() : ADMIN_TO),
          subject: `Privacy request (delete data, signed in) · ${email}`,
          html: `<p><strong>${escapeHtml(email)}</strong> asked, from their signed-in account, for their personal data to be deleted. Their sign-in already proves the address is theirs.</p><p>Approve it with one tap in Admin › Settings › General › Privacy requests.</p>`,
        }).catch(err => console.warn("privacy request email failed:", err.message));
      }
      return res.status(200).json({ ok: true });
    } catch (err) {
      console.error("My data request failed:", err);
      return res.status(500).json({ error: "failed" });
    }
  }

  async function handlePrivacyAdmin(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!/^[^\s@/]+@[^\s@/]+\.[^\s@/]{2,}$/.test(email)) {
      res.status(400).json({ error: "Enter the customer's email address." });
      return;
    }
    const requestId = typeof req.body?.requestId === "string" ? req.body.requestId : "";
    try {
      const data = await personalDataFor(email);
      if (req.body.action === "privacyExport") {
        res.status(200).json(exportBody(data, email));
        if (requestId) await db.collection("privacyRequests").doc(requestId).set({ status: "exported", handledAt: new Date().toISOString(), handledBy: adminUser.email }, { merge: true });
        return;
      }
      // Erase: delete marketing, cart, alert, contact and account data. Orders that were never paid
      // lose the customer's details; paid orders stay (tax and accounting records) with their
      // private notes blanked. Gift cards keep their balance but lose names, emails and message.
      // Reviews lose the name, and (admin's choice) are unpublished or lose their text.
      // A membership still running would keep charging a person the shop can no longer name: end it first (Members).
      const running = (data.memberships || []).filter(d => ["trial", "active", "ending", "pastDue"].includes(d.data()?.state));
      if (running.length) {
        res.status(409).json({ error: "This customer still has a membership running. End it on the Members page first, then erase.", code: "membership_running", memberships: running.map(d => d.id) });
        return;
      }
      // Repeat deliveries still set up (running or paused) would charge them again: stop those first (Orders).
      const repeating = (data.repeats || []).filter(d => d.data()?.state !== "ended");
      if (repeating.length) {
        res.status(409).json({ error: "This customer still has a repeat delivery. Stop it in Orders, under Repeat deliveries, then erase.", code: "repeat_running", repeats: repeating.map(d => d.id) });
        return;
      }
      // A rental not yet settled (held, paid, out) still needs the customer: the owner may charge a fee on the kept card.
      const openRentals = (data.rentals || []).filter(d => ["held", "paid", "out"].includes(d.data()?.status));
      if (openRentals.length) {
        res.status(409).json({ error: "This customer has a rental that isn't back yet. Mark it returned or cancel it on the Rentals page first, then erase.", code: "rental_open", rentals: openRentals.map(d => d.id) });
        return;
      }
      // The same for a gift given every month, or one whose card page may still be open.
      const openPledges = (data.pledges || []).filter(d => ["held", "active"].includes(d.data()?.status));
      if (openPledges.length) {
        res.status(409).json({ error: "This customer still gives every month. End it first, then erase: they can stop it from the link in their thank-you email, or you can cancel it in your payment account. If they only just started one, try again in an hour.", code: "monthly_gift_running", monthlyGifts: openPledges.map(d => d.id) });
        return;
      }
      const reviewMode = ["unpublish", "remove-text"].includes(req.body?.reviewAction) ? req.body.reviewAction : "anonymize";
      const now = new Date().toISOString();
      const ops = [];
      // The visit photos named by the notes about to go (only paths inside the client-photos folder).
      const photoPaths = data.visits.flatMap(d => (d.data()?.photos || []).map(p => p?.path)).filter(p => typeof p === "string" && /^client-photos\/[0-9a-f]{64}\/[A-Za-z0-9._-]{1,120}$/.test(p));
      // And the files kept with them on the client card (only paths inside the client-files folder).
      const filePaths = (data.clientFiles || []).map(d => d.data()?.path).filter(p => typeof p === "string" && /^client-files\/[0-9a-f]{64}\/[A-Za-z0-9._-]{1,120}$/.test(p));
      // And the return labels on their orders, which carry their address (only paths inside the return-labels folder).
      for (const d of data.operations) {
        const path = d.data()?.returnCase?.label?.path;
        if (typeof path === "string" && path.startsWith(`return-labels/${d.id}/`) && /^return-labels\/[^/]{1,64}\/[A-Za-z0-9_-]{1,80}\.(pdf|png|jpe?g)$/.test(path)) filePaths.push(path);
      }
      for (const d of [...data.alerts, ...(data.launchLists || []), ...(data.launchGuests || []), ...data.carts, ...data.contacts, ...data.messages, ...data.queuedEmails, ...data.emailRows, ...data.waiting, ...data.forms, ...data.visits, ...(data.clientFiles || []), ...(data.customerNotes || []), ...(data.helperNotes || [])]) ops.push(b => b.delete(d.ref));
      // A pack never paid for is just a card page that was opened: it goes. A paid one is a payment record, kept like a
      // card-paid booking (its name and email; it holds nothing else about the person).
      const unpaidPacks = data.packs.filter(d => d.data()?.status === "held");
      for (const d of unpaidPacks) ops.push(b => b.delete(d.ref));
      if (data.newsletter.exists) ops.push(b => b.delete(data.newsletter.ref));
      // Their tell-a-friend link stops working (tellFriend.js).
      ops.push(b => b.delete(db.collection("referralCodes").doc(referralCodeFor(email))));
      if (data.look?.exists) ops.push(b => b.delete(data.look.ref));
      if (data.savedList?.exists) ops.push(b => b.delete(data.savedList.ref));
      if (data.tradeAccount?.exists) ops.push(b => b.delete(data.tradeAccount.ref));
      if (data.returnEmails?.exists) ops.push(b => b.delete(data.returnEmails.ref));
      if (data.welcomeOffer?.exists) ops.push(b => b.delete(data.welcomeOffer.ref));
      // The sale stays, for the gift card's own record; who it was goes.
      for (const d of data.tillTabs || []) ops.push(b => b.update(d.ref, { email: "", name: "" }));
      for (const d of data.loyaltyEntries || []) ops.push(b => b.delete(d.ref));
      if (data.loyalty?.exists) ops.push(b => b.delete(data.loyalty.ref));
      if (data.shopCard?.exists) ops.push(b => b.delete(data.shopCard.ref));
      if (data.clientRule?.exists) ops.push(b => b.delete(data.clientRule.ref));
      // A used code stays with its order, without the address.
      for (const d of data.personalCodes || []) ops.push(b => (Number(d.data()?.usageCount) > 0 ? b.update(d.ref, { allowedCustomerEmails: "", isActive: false }) : b.delete(d.ref)));
      if (data.intro?.exists) ops.push(b => b.delete(data.intro.ref));
      if (data.profile?.exists) ops.push(b => b.delete(data.profile.ref));
      if (data.accountLists?.exists) ops.push(b => b.delete(data.accountLists.ref));
      for (const r of data.reviews) ops.push(b => b.update(r.ref, reviewErasure(reviewMode)));
      const redactedOrders = data.orders.filter(d => neverPaid(d.data()));
      const keptOrders = data.orders.filter(d => !neverPaid(d.data()));
      const redactedIds = new Set(redactedOrders.map(d => d.id));
      for (const d of redactedOrders) {
        ops.push(b => b.update(d.ref, redactedOrderFields(now, d.data())));
        // The payment link's own copy of that note (paymentLinks.js, plan 21.1).
        if (d.data()?.paymentLink) ops.push(b => b.set(db.collection("paymentLinks").doc(d.id), { note: "" }, { merge: true }));
      }
      for (const d of data.operations) {
        if (redactedIds.has(d.id)) ops.push(b => b.delete(d.ref));
        else ops.push(b => b.set(d.ref, redactedOperationsFields(d.data(), now), { merge: true }));
      }
      for (const d of data.giftCards) ops.push(b => b.update(d.ref, { ...GIFT_CARD_PERSONAL, privacyRedactedAt: now }));
      // Bookings: card-paid ones stay as payment records without the note, answers and phone; the rest lose every detail.
      for (const d of data.bookings) ops.push(b => b.update(d.ref, redactedBookingFields(d.data(), now)));
      // Event tickets: an order paid by card stays a payment record with its name and email; a free or unpaid one loses
      // them. Either way the buyer's links stop working. The tickets themselves still work at the door.
      for (const d of data.ticketOrders) ops.push(b => b.update(d.ref, redactedTicketOrderFields(d.data(), now)));
      // Gifts: the same rule. A gift paid by card stays a payment record with its name and email; any other loses them.
      // The posting address for a reward and the gift's place on a fundraiser's wall go either way (G2b). A tax receipt (G3)
      // is kept as issued: a charity must keep a copy of every receipt it gave. The giver's own copy of the address goes.
      const walls = new Map();
      for (const d of data.gifts || []) {
        ops.push(b => b.update(d.ref, { ...redactedTicketOrderFields(d.data(), now), shipTo: null, wall: false, receiptAddress: null }));
        const fund = d.data()?.fundraiserId;
        if (fund && d.data()?.wall === true) walls.set(fund, [...(walls.get(fund) || []), d.id]);
      }
      for (const [fund, ids] of walls) {
        const ref = db.collection("fundraisers").doc(String(fund));
        const snap = await ref.get().catch(() => null);
        const entries = snap?.exists && Array.isArray(snap.data().wallEntries) ? snap.data().wallEntries : null;
        if (entries) ops.push(b => b.set(ref, { wallEntries: entries.filter((w) => !ids.includes(w?.gift)), updatedAt: now }, { merge: true }));
      }
      // Memberships (none running: refused above). An ended or never-started one loses the name and the card; its email
      // stays only when it started (a payment record).
      for (const d of data.memberships || []) {
        const m = d.data() || {};
        ops.push(b => b.update(d.ref, { "customer.name": "", "customer.uid": "", card: null, ...(m.startedAt ? {} : { "customer.email": "" }), privacyRedactedAt: now }));
      }
      // Repeat deliveries that have stopped hold nothing the paid orders don't: they go.
      for (const d of data.repeats || []) ops.push(b => b.delete(d.ref));
      // Monthly gifts (none running: refused above): the months paid stay payment records among the gifts, so the
      // arrangement itself keeps nothing about the person, and its link stops working.
      for (const d of data.pledges || []) {
        ops.push(b => b.update(d.ref, { customer: { name: "Details removed", email: "" }, honour: null, note: "", receiptAddress: null, keyHashes: [], manageKey: null, privacyRedactedAt: now, updatedAt: now }));
      }
      // Rentals: one paid by card stays a payment record with its name and email; any other loses them. The kept card and
      // the links go either way.
      for (const d of data.rentals || []) {
        const r = d.data() || {};
        const paid = r.chargedMinor > 0 && r.status !== "held";
        ops.push(b => b.update(d.ref, { keyHashes: [], pendingKey: null, card: null, extraPages: [], extraOpen: false, privacyRedactedAt: now, updatedAt: now, ...(paid ? {} : { customer: { name: "Details removed", email: "" } }) }));
      }
      // Gift memberships: the names and the message go; an email stays only on a paid gift (a payment record).
      for (const d of data.memberGifts || []) {
        const g = d.data() || {};
        const paid = g.state === "paid";
        const bought = String(g.buyer?.email || "").toLowerCase() === email;
        ops.push(b => b.update(d.ref, {
          message: "", "to.name": "", ...(bought ? { "buyer.name": "", "buyer.uid": "", ...(paid ? {} : { "buyer.email": "" }) } : (paid ? {} : { "to.email": "" })), privacyRedactedAt: now,
        }));
      }
      // What they did with each newsletter goes; that it was sent stays, under a code that isn't their address.
      for (const { snap } of data.newslettersRead || []) ops.push(b => b.set(snap.ref, { at: snap.data().at || now }));
      for (let i = 0; i < ops.length; i += 400) {
        const batch = db.batch();
        for (const op of ops.slice(i, i + 400)) op(batch);
        await batch.commit();
      }
      // The visit photos go with their notes. A file already gone counts as removed; one that won't delete is reported.
      const photosLeft = [];
      for (const path of photoPaths) {
        try { await admin.storage().bucket().file(path).delete({ ignoreNotFound: true }); } catch { photosLeft.push(path); }
      }
      const filesLeft = [];
      for (const path of filePaths) {
        try { await admin.storage().bucket().file(path).delete({ ignoreNotFound: true }); } catch { filesLeft.push(path); }
      }
      // The photos in their reviews.
      const reviewPhotosLeft = [];
      for (const r of data.reviews) if (r.data()?.heldPhotos?.length) reviewPhotosLeft.push(...await deleteReviewPhotos(admin.storage().bucket(), r.data()));
      // Their card in Google Wallet is emptied (walletCards.js). Google keeps no way to delete one.
      const walletLeft = Boolean(data.shopCard?.exists && data.shopCard.data().google) && (await forgetWallet(data.shopCard.id))?.ok !== true;
      if (data.user) await admin.auth().deleteUser(data.user.uid);
      await db.collection("marketing-optout").doc(optOutId(email)).set({ at: now, source: "privacy-erase" }).catch(() => {});
      const summary = {
        deleted: { backInStockAlerts: data.alerts.length, launchLists: (data.launchLists || []).length, earlyAccess: (data.launchGuests || []).length, savedCarts: data.carts.length, reviewContacts: data.contacts.length, contactMessages: data.messages.length, queuedEmails: data.queuedEmails.length, emailLogRows: data.emailRows.length, waitingList: data.waiting.length, bookingForms: data.forms.length, clientVisits: data.visits.length, customerNotes: (data.customerNotes || []).length, clientPhotos: photoPaths.length - photosLeft.length, clientFiles: (data.clientFiles || []).length, clientFileUploads: filePaths.length - filesLeft.length, unpaidPacks: unpaidPacks.length, newsletter: data.newsletter.exists ? 1 : 0, account: data.user ? 1 : 0 },
        anonymizedReviews: data.reviews.length,
        reviewAction: reviewMode,
        redactedUnpaidOrders: redactedOrders.map(d => d.id),
        redactedGiftCards: data.giftCards.length,
        keptOrders: keptOrders.map(d => d.id),
        keptBookings: data.bookings.filter(d => bookingPaid(d.data())).map(d => d.id),
        redactedBookings: data.bookings.filter(d => !bookingPaid(d.data())).map(d => d.id),
        ticketOrders: data.ticketOrders.length,
        gifts: (data.gifts || []).length,
        memberships: (data.memberships || []).length,
        membershipGifts: (data.memberGifts || []).length,
        rentals: (data.rentals || []).length,
        repeatDeliveries: (data.repeats || []).length,
        monthlyGifts: (data.pledges || []).length,
        ...(photosLeft.length || reviewPhotosLeft.length ? { photosNotDeleted: [...photosLeft, ...reviewPhotosLeft] } : {}),
        ...(filesLeft.length ? { filesNotDeleted: filesLeft } : {}),
        ...(walletLeft ? { walletCardNotEmptied: true } : {}),
        ...(data.incompleteScan.length ? { incompleteScan: data.incompleteScan } : {}),
      };
      if (requestId) await db.collection("privacyRequests").doc(requestId).set({ status: "erased", handledAt: now, handledBy: adminUser.email, summary }, { merge: true });
      res.status(200).json(summary);
    } catch (err) {
      console.error("Privacy action failed:", err);
      res.status(500).json({ error: "The privacy action failed. Try again; nothing is half-deleted that a retry won't finish." });
    }
  }

  return { handleNewsletterSignup, handleNewsletterConfirm, handlePrivacyRequest, handlePrivacyAdmin, handleMyData };
}

module.exports = { privacyActions };
