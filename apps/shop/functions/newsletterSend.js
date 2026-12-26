// Marketing › Newsletter: the owner writes a newsletter and the shop sends it to everyone on the mailing list who
// confirmed (newsletter.js `mayMail`) and hasn't unsubscribed (`marketing-optout`). Admin only.
//
//   newsletterIssues/{id}            subject, body, buttonText, buttonUrl, status, audience, sent, skipped, failed,
//                                    cursor, leaseUntil, failedRuns, lastError, createdAt, createdBy, finishedAt,
//                                    items (up to 3 products: id, title, url, photo), sendAt, tracked, results,
//                                    to ("list" | "buyers" | "everyone" | "group" | "launch" | "unopened": newsletterMissed.js), group (newsletterGroups.js; for a
//                                    launch, { id: the product, name }: who joined its list and hasn't bought, launches.js)
//   newsletterIssues/{id}/sent/{h}   one per address it went to (h = optOutId, a hash, never the address), created
//                                    before sending, so a re-run or a second sweep never mails anyone twice
//
// Status: (scheduled ->) queued -> sending -> sent; cancelled by the owner; paused after repeated failures or when the platform
// paused this shop's newsletters (too many spam reports or bounces). A paused issue resumes from where it stopped.
// A scheduled one waits for `sendAt`; the sweep queues it once that has passed, so it starts within 15 minutes of it.
// What people did with it is in newsletterResults.js.
//
// Sending happens in the 15-minute sweep (runNewsletterIssues), a page at a time under a lease, never in the
// browser's request, so a list of thousands can't time out and two sweeps can't send the same issue at once.
// Newsletters skip the press's own Gmail (bulk: its daily cap is low and bulk mail from a personal account risks it)
// and go through the platform's newsletter stream (or the shop's own Resend key), with an unsubscribe link.

const { isAlreadyExists } = require("./webhookClaim");
const { mayMail } = require("./newsletter");
const { LINK } = require("./newsletterResults");
const { risoPalette } = require("./emailTheme");
const { keptGroup } = require("./newsletterGroups");
const { missedGroup } = require("./newsletterMissed");

const MAX_SUBJECT = 150;
const MAX_BODY = 20000;
const MAX_BUTTON_TEXT = 40;
const PAGE = 100;
const MAX_SENDS_PER_RUN = 250;
const LEASE_MS = 10 * 60 * 1000;
const MAX_FAILED_RUNS = 5;
const ACTIVE = ["queued", "sending"];
const MAX_ITEMS = 3;
const MAX_AHEAD_MS = 366 * 86_400_000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const clean = (value, max) => String(value ?? "").replace(/\r\n?/g, "\n").trim().slice(0, max);

/** The newsletter as the owner wrote it, trimmed to size. Pure. */
function newsletterDraft(input = {}) {
  return {
    subject: clean(input.subject, MAX_SUBJECT).replace(/\s+/g, " "),
    body: clean(input.body, MAX_BODY),
    buttonText: clean(input.buttonText, MAX_BUTTON_TEXT).replace(/\s+/g, " "),
    buttonUrl: clean(input.buttonUrl, 2000),
  };
}

/** The products the owner picked, by id, once each. Pure. */
const itemIdsOf = (value) => [...new Set((Array.isArray(value) ? value : []).map(String).filter((id) => /^[A-Za-z0-9_-]{1,128}$/.test(id)))].slice(0, MAX_ITEMS);

/** When a newsletter waits to go: "" for now, an ISO time, or null when it can't be that time. Pure. */
function sendAtOf(value, nowMs) {
  if (value == null || value === "") return "";
  const at = Date.parse(String(value));
  return Number.isFinite(at) && at > nowMs && at - nowMs <= MAX_AHEAD_MS ? new Date(at).toISOString() : null;
}

/** The products' photos in a row, each opening its page. The subject is the headline (emailTheme.js risoLayout). */
function newsletterTop(draft, { escapeHtml: esc, theme, link }) {
  const p = risoPalette(theme);
  const items = (draft.items || []).filter((i) => i.photo && i.url).slice(0, MAX_ITEMS);
  const width = [0, 220, 180, 150][items.length];
  const cells = items.map((i, n) => `<td align="center" valign="bottom" width="${Math.floor(100 / items.length)}%" style="padding:0 6px;"><a href="${esc(link(i.url, `p${n}`))}" style="color:${p.text};text-decoration:none;font-size:13px;line-height:1.4;">`
    + `<img src="${esc(i.photo)}" alt="${esc(i.title)}" width="${width}" style="display:block;width:100%;max-width:${width}px;height:auto;margin:0 auto 8px;border:0;border-radius:6px;" />${esc(i.title)}</a></td>`).join("");
  return cells ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;"><tr>${cells}</tr></table>` : "";
}

/** Why this draft can't be sent, in the owner's words, or "". Pure. */
function newsletterDraftProblem(draft) {
  if (!draft.subject) return "Give the newsletter a subject line.";
  if (!draft.body) return "Write something in the newsletter before sending it.";
  if (draft.buttonText && !draft.buttonUrl) return "Add the web address the button opens, or clear the button words.";
  if (draft.buttonUrl && !/^https:\/\/[^\s<>"']+$/i.test(draft.buttonUrl)) return "The button's web address must start with https://.";
  return "";
}

/**
 * The email for one person. The owner's words are escaped (they are text, not HTML) and placed in the shop's
 * usual email frame by compileEmailTemplate; {{shop_name}} still works because braces survive escaping.
 */
function newsletterEmail(draft, { compileEmailTemplate, notificationSettings = {}, escapeHtml, unsubscribeUrl, buyer = false, waited = "", track = null }) {
  const link = (url, key) => (track ? track.url(url, key) : url);
  // Web addresses typed in the message open when tapped.
  const text = draft.body.replace(/\{\{\s*items_table\s*\}\}/g, "");
  let words = "", from = 0;
  [...text.matchAll(LINK)].forEach((m, n) => {
    words += `${escapeHtml(text.slice(from, m.index))}<a href="${escapeHtml(link(m[0], `m${n}`))}">${escapeHtml(m[0])}</a>`;
    from = m.index + m[0].length;
  });
  words += escapeHtml(text.slice(from));
  const settings = {
    ...notificationSettings,
    newsletter: {
      subject: draft.subject,
      body: `{{items_table}}${words}`,
      buttonText: draft.buttonUrl ? escapeHtml(draft.buttonText || "Read more") : "",
      signoff: "{{shop_name}}",
    },
  };
  // A past buyer never signed up: the reason given must be the true one.
  const why = waited ? `You're getting this because you asked us to tell you about ${escapeHtml(waited)}.` : buyer ? "You're getting this because you bought from {{shop_name}} in the last two years." : "You're getting this because you signed up for news from {{shop_name}}.";
  const footer = `<p style="margin-top:28px;font-size:11px;color:#888;">${why} `
    + `<a href="${escapeHtml(unsubscribeUrl)}">Unsubscribe</a> at any time.</p>`
    + (track ? `<img src="${escapeHtml(track.pixel)}" alt="" width="1" height="1" style="display:block;width:1px;height:1px;border:0;" />` : "");
  const compiled = compileEmailTemplate("newsletter", settings, {
    button_url: draft.buttonUrl ? link(draft.buttonUrl, "b") : "",
    items_table: newsletterTop(draft, { escapeHtml, theme: notificationSettings.brand?.emailTheme, link }),
  }, footer);
  const shopName = escapeHtml(String(settings.shopName || "").trim());
  return { subject: compiled.subject, html: compiled.html.replace(/\{\{\s*shop_name\s*\}\}/g, shopName || "us") };
}

/** True when the platform refused because this shop's newsletters are paused (services/email/reputation.js). */
const isPausedRefusal = err => /newsletter is paused|newsletter-paused/i.test(String(err?.message || err || ""));

/** Who may be mailed: a confirmed address that hasn't unsubscribed. */
function mailable(record, optedOut, optOutId) {
  const email = String(record?.email || "").trim().toLowerCase();
  return mayMail(record) && EMAIL.test(email) && !optedOut.has(optOutId(email)) ? email : "";
}

/** The launch these people asked to hear about, for the line that says why they get it: this one's, or the one they missed. Pure. */
const waitedFor = (to, group) => (to === "launch" ? group?.name : to === "unopened" && group?.of?.to === "launch" ? group.of.group?.name : "") || "";

/** Queues every newsletter whose time has come, counting the list again: people join and leave while it waits. */
async function queueDue({ db, now, countAudience }) {
  const waiting = await db.collection("newsletterIssues").where("status", "==", "scheduled").limit(50).get();
  let queued = 0;
  for (const doc of waiting.docs) {
    if (!(Date.parse(doc.data().sendAt || "") <= now)) continue;
    // A count that can't be made keeps the last one: it must not hold up the other newsletters, and sending checks again.
    const audience = countAudience ? await countAudience(audienceOf(doc.data().to), doc.data().group).catch(() => doc.data().audience) : doc.data().audience;
    queued += await db.runTransaction(async tx => {
      const fresh = await tx.get(doc.ref);
      // Moved, edited or stopped in the meantime: the owner's change wins.
      if (!fresh.exists || fresh.data().status !== "scheduled" || !(Date.parse(fresh.data().sendAt || "") <= now)) return 0;
      tx.update(doc.ref, { status: "queued", audience, updatedAt: new Date(now).toISOString() });
      return 1;
    });
  }
  return queued;
}

/**
 * Sends a page or more of one active issue. Called by the 15-minute sweep.
 * deps: { db, now, listSubscribers(afterId, limit) -> [{ id, data }], optedOutIds() -> Set, optOutId(email),
 *         sendEmail({ to, subject, html, bulk, kind }) (never `queue`: this run retries itself, the outbox must not), compileEmailTemplate, notificationSettings, escapeHtml,
 *         unsubscribeUrl(email), missed?(issueId, emails) -> Set, countAudience?(to, group), groupEmails(group) -> Set, track?(issueId, hash) -> { url(raw, key), pixel }, budgetMs }
 */
async function runNewsletterIssues(deps) {
  const { db } = deps;
  const now = deps.now ? deps.now() : Date.now();
  const started = Date.now();
  const budgetMs = deps.budgetMs ?? 60000;
  await queueDue({ db, now, countAudience: deps.countAudience });
  const snap = await db.collection("newsletterIssues").where("status", "in", ACTIVE).limit(10).get();
  const docs = snap.docs.slice().sort((a, b) => String(a.data().createdAt || "").localeCompare(String(b.data().createdAt || "")));
  if (!docs.length) return { issue: null, sent: 0 };
  const ref = docs[0].ref;

  // Lease: only one sweep works on an issue at a time.
  const issue = await db.runTransaction(async tx => {
    const fresh = await tx.get(ref);
    const data = fresh.exists ? fresh.data() : null;
    if (!data || !ACTIVE.includes(data.status)) return null;
    if (data.leaseUntil && Date.parse(data.leaseUntil) > now) return null;
    tx.update(ref, { status: "sending", leaseUntil: new Date(now + LEASE_MS).toISOString(), ...(data.startedAt ? {} : { startedAt: new Date(now).toISOString() }) });
    return data;
  });
  if (!issue) return { issue: ref.id, sent: 0, skipped: "busy" };

  const draft = { ...newsletterDraft(issue), items: issue.items || [] };
  const optedOut = await deps.optedOutIds();
  const to = audienceOf(issue.to);
  // A group is part of the mailing list: the list is walked as usual and everyone outside the group is passed over.
  let members = null;
  let cursor = String(issue.cursor || "");
  let sent = 0, skipped = 0, failed = 0, done = false, stop = "";
  const finish = {};
  const willRetry = err => `The last try failed (${String(err?.message || err).slice(0, 200)}). It will try again in about 15 minutes.`;
  // Never the whole list because the group couldn't be worked out.
  if (to === "group") try { members = await deps.groupEmails(issue.group); } catch (err) { stop = "failed"; finish.lastError = willRetry(err); }

  outer: while (!stop && sent < MAX_SENDS_PER_RUN && Date.now() - started < budgetMs) {
    const page = await deps.listSubscribers(cursor, PAGE, to === "group" ? "list" : to, issue.group);
    // Asked again for every page: someone may have opened the first one since.
    if (to === "unopened") try { members = await deps.missed(issue.group.id, page.map(row => mailable(row.data, optedOut, deps.optOutId))); } catch (err) { stop = "failed"; finish.lastError = willRetry(err); break; }
    for (const row of page) {
      if (sent >= MAX_SENDS_PER_RUN || Date.now() - started >= budgetMs) break outer;
      const email = mailable(row.data, optedOut, deps.optOutId);
      if (members && !members.has(email)) { cursor = row.id; continue; }
      if (!email) { cursor = row.id; skipped += 1; continue; }
      const claim = ref.collection("sent").doc(deps.optOutId(email));
      try {
        await claim.create({ at: new Date().toISOString() });
      } catch (err) {
        if (!isAlreadyExists(err)) { stop = "failed"; finish.lastError = willRetry(err); break outer; } // the claim couldn't be saved: tried again, never passed over
        cursor = row.id; // already sent by an earlier run
        continue;
      }
      try {
        const message = newsletterEmail(draft, { ...deps, unsubscribeUrl: deps.unsubscribeUrl(email), buyer: row.data?.status === "buyer", waited: waitedFor(to, issue.group), track: deps.track && issue.tracked ? deps.track(ref.id, deps.optOutId(email)) : null });
        await deps.sendEmail({ to: email, subject: message.subject, html: message.html, bulk: true, kind: "newsletter" });
        sent += 1;
        cursor = row.id;
      } catch (err) {
        if (err?.permanent && !isPausedRefusal(err)) {
          // A bad address: no retry can fix it. Keep the claim so it isn't tried again.
          failed += 1;
          cursor = row.id;
          continue;
        }
        await claim.delete().catch(() => {});
        stop = isPausedRefusal(err) ? "paused" : "failed";
        finish.lastError = isPausedRefusal(err)
          ? "Sending paused: too many people marked your newsletters as spam, or too many addresses bounced. Support will check your list with you, then sending can resume."
          : willRetry(err);
        break outer;
      }
    }
    if (page.length < PAGE) { done = true; break; }
  }

  const counts = {
    sent: (Number(issue.sent) || 0) + sent,
    skipped: (Number(issue.skipped) || 0) + skipped,
    failed: (Number(issue.failed) || 0) + failed,
  };
  const at = new Date().toISOString();
  let status = "sending";
  if (done && !stop) {
    Object.assign(finish, { finishedAt: at, failedRuns: 0, lastError: "" });
    status = "sent";
  } else if (stop === "paused") status = "paused";
  else if (stop === "failed") {
    finish.failedRuns = (Number(issue.failedRuns) || 0) + 1;
    if (finish.failedRuns >= MAX_FAILED_RUNS) {
      status = "paused";
      finish.lastError = `Sending stopped after ${MAX_FAILED_RUNS} failed tries in a row. Check Settings › Email sender, then press Resume.`;
    }
  } else finish.failedRuns = 0;

  // Re-read the status: the owner may have cancelled while this run was sending.
  await db.runTransaction(async tx => {
    const fresh = await tx.get(ref);
    const current = fresh.exists ? fresh.data().status : "";
    tx.update(ref, { ...counts, cursor, leaseUntil: null, updatedAt: at, ...finish, status: current === "cancelled" ? "cancelled" : status });
  });
  return { issue: ref.id, sent, skipped, failed, status };
}

/**
 * The admin action `newsletterAdmin` on createStripeCheckoutSession: op "audience" | "audiences" | "test" | "send" | "cancel" | "resume" | "results".
 * "send" takes `sendAt` to wait for a time, and `id` to change one that is still waiting (its words, its time, or to go now).
 * deps: { db, requireAdmin, readBody?, countAudience(to, group?) -> number, savedGroups() -> [group],
 *         groupsNow([group]) -> [{ id, name, audience, leftOut, names }], audiences() -> { counts, groups }, sendEmail, compileEmailTemplate, loadNotificationSettings,
 *         loadItems(ids) -> [{ id, title, url, photo }], results({ id }), escapeHtml, unsubscribeLink() -> Promise<(email) => url>, recordAudit?(text), now? }
 */
function newsletterAdminActions(deps) {
  const { db } = deps;
  const nowIso = () => new Date(deps.now ? deps.now() : Date.now()).toISOString();

  /** The saved group asked for; one deleted since still stands for the newsletter that was waiting with it. */
  async function groupFor(body) {
    const id = String(body.group || "");
    if (audienceOf(body.to) === "unopened") return missedGroup(db, id);
    if (audienceOf(body.to) === "launch") {
      const launch = id && deps.launchList ? await deps.launchList(id) : null;
      return launch ? { id, name: launch.name } : null;
    }
    const found = (await deps.savedGroups()).find(g => g.id === id);
    if (found) return keptGroup(found);
    const issue = String(body.id || "");
    if (!id || !/^[A-Za-z0-9_-]{1,64}$/.test(issue)) return null;
    const had = await db.collection("newsletterIssues").doc(issue).get();
    return had.exists && had.data().group?.id === id ? keptGroup(had.data().group) : null;
  }

  async function handleNewsletterAdmin(req, res) {
    const who = await deps.requireAdmin(req, res);
    if (!who) return;
    const body = req.body || {};
    const op = String(body.op || "");
    try {
      if (op === "audience") {
        const to = audienceOf(body.to);
        if (to === "launch") {
          const group = await groupFor(body);
          if (!group) { res.status(404).json({ error: NO_LAUNCH }); return; }
          res.status(200).json({ audience: await deps.countAudience(to, group), name: group.name });
          return;
        }
        if (to === "unopened") {
          const group = await groupFor(body);
          if (!group) { res.status(404).json({ error: NO_ISSUE }); return; }
          res.status(200).json({ audience: await deps.countAudience(to, group), name: group.name });
          return;
        }
        if (to !== "group") { res.status(200).json({ audience: await deps.countAudience(to) }); return; }
        const group = await groupFor(body);
        if (!group) { res.status(404).json({ error: NO_GROUP }); return; }
        const [about] = await deps.groupsNow([group]);
        res.status(200).json({ audience: about.audience, leftOut: about.leftOut, names: about.names });
        return;
      }
      // Everyone it could go to with how many that is, for the list under Send to.
      if (op === "audiences") {
        res.status(200).json(await deps.audiences());
        return;
      }
      if (op === "results") {
        const id = String(body.id || "");
        res.status(200).json({ results: await deps.results({ id: /^[A-Za-z0-9_-]{1,64}$/.test(id) ? id : "" }) });
        return;
      }
      if (op === "test" || op === "send") {
        const draft = newsletterDraft(body);
        const problem = newsletterDraftProblem(draft);
        if (problem) { res.status(400).json({ error: problem }); return; }
        const ids = itemIdsOf(body.itemIds);
        draft.items = ids.length ? await deps.loadItems(ids) : [];
        if (op === "test") {
          const to = String(who.email || "").trim().toLowerCase();
          if (!EMAIL.test(to)) { res.status(400).json({ error: "Your sign-in has no email address to send the test to." }); return; }
          const message = newsletterEmail(draft, { ...deps, notificationSettings: await deps.loadNotificationSettings(), unsubscribeUrl: (await deps.unsubscribeLink())(to) });
          await deps.sendEmail({ to, subject: `[Test] ${message.subject}`, html: message.html, bulk: true });
          res.status(200).json({ ok: true, to });
          return;
        }
        const nowMs = deps.now ? deps.now() : Date.now();
        const sendAt = sendAtOf(body.sendAt, nowMs);
        if (sendAt === null) { res.status(400).json({ error: "Choose a time that is still ahead, within the next year." }); return; }
        const changing = String(body.id || "");
        if (changing && !/^[A-Za-z0-9_-]{1,64}$/.test(changing)) { res.status(400).json({ error: "Which newsletter?" }); return; }
        const busy = "A newsletter is still sending. Wait for it to finish, or stop it, before sending another.";
        const activeQuery = db.collection("newsletterIssues").where("status", "in", ACTIVE).limit(1);
        if (!sendAt && !(await activeQuery.get()).empty) { res.status(409).json({ error: busy }); return; }
        const to = audienceOf(body.to);
        const group = WITH_GROUP.includes(to) ? await groupFor(body) : null;
        if (to === "unopened" && !group) { res.status(404).json({ error: NO_ISSUE }); return; }
        if (to === "launch" && !group) { res.status(404).json({ error: NO_LAUNCH }); return; }
        if (to === "group" && !group) { res.status(404).json({ error: NO_GROUP }); return; }
        const audience = await deps.countAudience(to, group);
        if (!audience) { res.status(400).json({ error: to === "unopened" ? "Everyone who got it has opened it, or doesn't want email any more, so there is no one to send to." : to === "launch" ? "Everyone on that list has bought it or doesn't want email, so there is no one to send to." : group ? "Nobody in this group is on your mailing list yet, so there is no one to send to." : to === "list" ? "Nobody on your mailing list has confirmed yet, so there is no one to send to." : "There is no one to send to yet." }); return; }
        // Checked again and saved in one transaction: two Send presses at once (two tabs, a retried request) would
        // otherwise both find nothing sending and queue two issues, and everyone would get the newsletter twice.
        const doc = changing ? db.collection("newsletterIssues").doc(changing) : db.collection("newsletterIssues").doc();
        const refusal = await db.runTransaction(async tx => {
          if (!sendAt && !(await tx.get(activeQuery)).empty) return busy;
          const words = { ...draft, to, group, audience, status: sendAt ? "scheduled" : "queued", sendAt, tracked: true };
          if (changing) {
            const had = await tx.get(doc);
            if (!had.exists || had.data().status !== "scheduled") return "That newsletter has already gone or was stopped, so it can't be changed.";
            tx.update(doc, { ...words, updatedAt: nowIso() });
            return "";
          }
          tx.create(doc, {
            ...words, sent: 0, skipped: 0, failed: 0, cursor: "", failedRuns: 0, lastError: "",
            leaseUntil: null, createdAt: nowIso(), createdBy: String(who.email || who.uid || ""),
          });
          return "";
        });
        if (refusal) { res.status(409).json({ error: refusal }); return; }
        if (deps.recordAudit) await deps.recordAudit(`${sendAt ? "Scheduled" : "Queued"} newsletter "${draft.subject}" for ${audience} subscriber${audience === 1 ? "" : "s"}`).catch(() => {});
        res.status(200).json({ ok: true, id: doc.id, audience, sendAt });
        return;
      }
      if (op === "cancel" || op === "resume") {
        const id = String(body.id || "");
        if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) { res.status(400).json({ error: "Which newsletter?" }); return; }
        const ref = db.collection("newsletterIssues").doc(id);
        const answer = await db.runTransaction(async tx => {
          const snap = await tx.get(ref);
          if (!snap.exists) return { status: 404, error: "That newsletter no longer exists." };
          const status = snap.data().status;
          if (op === "cancel") {
            if (![...ACTIVE, "paused", "scheduled"].includes(status)) return { status: 409, error: "That newsletter has already finished." };
            tx.update(ref, { status: "cancelled", cancelledAt: nowIso(), updatedAt: nowIso() });
          } else {
            if (status !== "paused") return { status: 409, error: "Only a paused newsletter can be resumed." };
            tx.update(ref, { status: "queued", failedRuns: 0, lastError: "", leaseUntil: null, updatedAt: nowIso() });
          }
          return { status: 200 };
        });
        if (answer.status !== 200) { res.status(answer.status).json({ error: answer.error }); return; }
        if (deps.recordAudit) await deps.recordAudit(`${op === "cancel" ? "Cancelled" : "Resumed"} newsletter ${id}`).catch(() => {});
        res.status(200).json({ ok: true });
        return;
      }
      res.status(400).json({ error: "Unknown newsletter action." });
    } catch (err) {
      console.error("newsletterAdmin failed:", err);
      res.status(500).json({ error: `The newsletter could not be ${op === "test" ? "sent as a test" : "saved"}: ${String(err?.message || err).slice(0, 200)}` });
    }
  }

  return { handleNewsletterAdmin };
}

/** Who a newsletter goes to: the mailing list, people who bought in the last two years, both, a saved group of customers,
 * the people still waiting for something that has gone on sale, or the people who didn't open an earlier one. */
const AUDIENCES = ["list", "buyers", "everyone", "group", "launch", "unopened"];
const WITH_GROUP = ["group", "launch", "unopened"];
const NO_ISSUE = "That newsletter can't be sent again to the people who missed it. Choose who it goes to again.";
const NO_LAUNCH = "That launch isn't there any more. Choose who it goes to again.";
const NO_GROUP = "That group isn't there any more. Choose who it goes to again.";
const audienceOf = (value) => (AUDIENCES.includes(value) ? value : "list");
// Canada's anti-spam law lets a shop write to someone who bought from it in the last two years (implied consent).
const BUYER_WINDOW_MS = 2 * 365 * 86_400_000;
const millis = (v) => (v && typeof v.toMillis === "function" ? v.toMillis() : typeof v === "number" ? v : Date.parse(String(v || "")) || 0);

/** Every address that paid for an order in the last two years, lower case, sorted, once each. Pure. */
function pastBuyerEmails(orders, nowMs) {
  const out = new Set();
  for (const o of orders || []) {
    if (!o || o.isTest || o.sandboxPayment || o.practiceOrder) continue;
    if (!["paid", "refunded", "partially_refunded"].includes(String(o.paymentStatus || ""))) continue;
    const at = millis(o.paidAt) || millis(o.createdAt);
    if (!at || nowMs - at > BUYER_WINDOW_MS) continue;
    const email = String(o.customer?.email || o.email || "").trim().toLowerCase();
    if (EMAIL.test(email)) out.add(email);
  }
  return [...out].sort();
}

/** The rows a newsletter walks, by address: list rows as they are, buyers as plain addresses. Pure. */
function recipientRows(listRows, buyerEmails, to) {
  const rows = new Map();
  if (to !== "buyers") for (const r of listRows || []) rows.set(String(r.id), r);
  if (to !== "list") for (const email of buyerEmails || []) {
    const listed = rows.get(email);
    // A buyer still waiting to confirm the list is a buyer all the same.
    if (!listed || !mayMail(listed.data)) rows.set(email, { id: email, data: { email, status: "buyer" } });
  }
  return [...rows.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** How many people a newsletter would reach now. */
function audienceCount(records, optedOut, optOutId) {
  const seen = new Set();
  for (const record of records) {
    const email = mailable(record, optedOut, optOutId);
    if (email) seen.add(email);
  }
  return seen.size;
}

module.exports = {
  newsletterDraft, newsletterDraftProblem, newsletterEmail, runNewsletterIssues, newsletterAdminActions, audienceCount, isPausedRefusal, pastBuyerEmails, recipientRows, audienceOf, mailable, sendAtOf, itemIdsOf,
  MAX_SENDS_PER_RUN, MAX_FAILED_RUNS, PAGE,
};
