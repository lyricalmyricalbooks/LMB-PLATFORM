// Marketing (control room, 24 December 2026): how people find Colophon and what each new shop costs, campaigns with their
// own link and page, shops that said yes to being shown, and the people to reach. The pages are ui/marketingPage.js; the
// arithmetic they share with this file is marketingWords.js; the page a campaign's link opens is campaignPage.js.
//
//   GET  /api/control/marketing                 everything the section shows (growth.js is part of it)
//   POST /api/control/campaigns/save | spend | state | remove
//   POST /api/control/stories/ask | site     POST /api/control/reach/save | remove
//
// Open to anybody: GET /go/<name> (a campaign's page), GET and POST /n/story (an owner says yes or no, in their own
// words), GET /api/stories (the ones on the website). No name, address or device of a visitor is ever kept: a press on a
// campaign's link is one more on that day. An ad account is never connected; the owner types in what was spent.
//
// Stored in the platform project, which no browser can read (letters' store, clients/platformStores.js):
//   campaigns/<name>     { id, title, place, placeOther, audience, starter, style, headline, line, opens: website | pricing, until, limitCents,
//                          spent: [{ id, cents, on, daily? }], perDayCents, perDaySince, state: running | stopped,
//                          days: { [day]: presses }, toldAt, createdAt, by }
//   shopStories/<shopId> { id, key, state: asked | yes | no, askedAt, words, person, place, answeredAt, onSite }
//   peopleToReach/<id>   { id, kind, kindOther, name, note, step, remindOn, campaign, savedAt }
import { randomBytes } from "node:crypto";
import { activityEntry } from "./activity.js";
import { drawCampaignPage } from "./campaignPage.js";
import { ControlError, adminOf } from "./controlRoom.js";
import { DEFAULT_LINE, FALLBACK, FOR, REACH_KINDS, REACH_STEPS, RUNS_ON, TRIALS, dayOf, withDays, trialAt, isRunning, linkName, settled, spentCents } from "./marketingWords.js";
import { shopEnded } from "./closure.js";
import { storyIsTheirs } from "./storyOwner.js";
import { reachable } from "./messages.js";
import { STARTERS, STARTERS_RECORD, starterRows } from "./starterSites.js";
import { GO_NAME } from "../waitlist/cameBy.js";
import { shopMailLanguage } from "../services/email/templatesFr.js";

const DAY = 86_400_000;
const COST_DAYS = 90;
const NOT_A_PERSON = /bot|crawl|spider|slurp|headless|preview|monitor|lighthouse|facebookexternalhit|whatsapp|curl|wget|python/i;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (value) => ISO_DAY.test(value ?? "") && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
const oneLine = (value, most) => String(value ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, most);
const cents = (value, most = 10_000_000) => (Number.isInteger(value) && value >= 0 && value <= most ? value : null);
const HTTPS = /^https:\/\/[^\s<>"']+$/;

const escape = (text) => String(text ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const FIELD = "display:block;width:100%;box-sizing:border-box;margin:6px 0 18px;padding:13px 15px;border:1px solid #8b867b;border-radius:14px;background:#fff;color:#1f1e1b;font:inherit;font-weight:400";
const page = (title, inner) => ({ status: 200, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }, html: `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(title)}</title>
<body style="margin:0;background:#efede8;color:#1f1e1b;font:17px/1.5 Archivo,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif"><main style="max-width:520px;margin:7vh auto;padding:32px;background:#fff;border-radius:28px;box-sizing:border-box"><h1 style="margin:0 0 12px;font-size:32px;line-height:1.08;letter-spacing:-.035em">${escape(title)}</h1>${inner}</main></body></html>` });
const pressable = (name, words, dark) => `<button name="answer" value="${name}" style="font:inherit;font-weight:600;min-height:50px;padding:0 24px;border:0;border-radius:999px;background:${dark ? "#1f1e1b" : "#efede8"};color:${dark ? "#fff" : "#1f1e1b"};cursor:pointer">${escape(words)}</button>`;

/** Orders a shop has had in all, from its row (sales.js). */
const ordersOf = (row) => [row.sales?.days, row.sales?.fair].flatMap((list) => Object.values(list ?? {})).reduce((n, day) => n + (day.orders ?? 0), Number.isInteger(row.sales?.earlier) ? row.sales.earlier : 0);

export function createMarketing({ admins, campaigns, stories, reach, growth, registry, visits, signups = null, state = null, auditLog = null, activity = null, email = null, settings, usualTrial = async () => settings.trialDays, now = () => new Date(), random = randomBytes, log = console.error }) {
  const nowMs = () => now().getTime();
  const at = () => now().toISOString();
  const site = String(settings.platformUrl ?? "").replace(/\/+$/, "");
  const quietly = (read, otherwise = null) => Promise.resolve().then(read).catch(() => otherwise);
  const record = (by, what, detail) => (activity ? activity.record(activityEntry({ at: at(), by, what, detail })) : null);
  /** The free trial everybody gets, as Money › Prices has it now. */
  const usualDays = async () => { const days = await quietly(usualTrial); return Number.isInteger(days) && days >= 0 ? days : settings.trialDays ?? 0; };
  /** One whose last day has passed, with its daily spend up to that day written down: the days it was over cost nothing. */
  const pastSettled = (row) => (row.perDayCents && row.until && row.until < dayOf(nowMs()) ? { ...settled(row, Date.parse(`${row.until}T12:00:00Z`), newId()), perDaySince: dayOf(nowMs()) } : row);
  /** Running once more: a last day that has passed is gone. */
  const startedAgain = (was) => { const row = pastSettled(was), until = row.until && row.until < dayOf(nowMs()) ? null : row.until; return { ...row, state: "running", until, trialLog: logged(row, row.trialDays ?? 0, until ?? null) }; };
  /** What a campaign's longer trial was, and from when: someone keeps what was promised the day they came (`trialAt`). */
  const logged = (row, days, until) => {
    const log = row?.trialLog ?? [], last = log.at(-1);
    return (last?.days ?? 0) === days && (!days || (last?.until ?? null) === until) ? log : [...log, { at: at(), days, until }].slice(-60);
  };
  const newId = () => random(6).toString("hex");
  const campaignOf = async (id) => (GO_NAME.test(String(id ?? "")) ? campaigns.get(id) : null);
  const find = async (id) => { const found = await campaignOf(id); if (!found) throw new ControlError(404, "That campaign isn’t here any more."); return found; };
  const linkOf = (id) => `${site}/go/${id}`;
  const starterOf = (id) => STARTERS.find((s) => s.id === id);

  /** The starter websites shops can pick now, the only ones a campaign's page may open on. */
  const starters = async () => starterRows(await quietly(() => state?.get(STARTERS_RECORD))).filter((s) => s.state === "shown").map((s) => ({ id: s.id, name: s.name, styles: s.styles.filter((x) => x.shown).map(({ id, name }) => ({ id, name })) }));
  function websiteFor(asked, was, shown) {
    const starter = shown.find((s) => s.id === asked.starter) ?? shown.find((s) => s.id === was?.starter) ?? shown[0];
    const style = [asked.style, was?.style].find((id) => starter?.styles.some((x) => x.id === id)) ?? starter?.styles[0]?.id ?? "";
    return { starter: starter?.id ?? "", style };
  }

  const shown = (campaign, people, opened) => {
    const mine = people.filter((p) => p.go === campaign.id);
    const shopIds = mine.flatMap((p) => p.shopIds);
    const { days = {}, trialLog: _log, ...rest } = campaign;
    return { ...rest, link: linkOf(campaign.id), running: isRunning(campaign, nowMs()), pressed: Object.values(days).reduce((a, b) => a + b, 0), days, asked: mine.length, shops: shopIds.length, opened: shopIds.filter((id) => opened.has(id)).length, waiting: shopIds.filter((id) => !opened.has(id)), spentCents: spentCents(campaign, nowMs()) };
  };

  /** The shops doing well that haven't been asked yet, the ones with the most orders first. */
  function worthAsking(rows, asked, owners) {
    return rows.filter((row) => reachable(row) && !shopEnded(row) && !row.testShop && row.status === "live" && row.ownerEmail && !asked.has(row.shopId))
      .map((row) => ({ shopId: row.shopId, name: row.pressName ?? row.shopId, website: row.website ?? null, owner: owners.get(row.shopId) ?? null, orders: ordersOf(row), first: row.sales?.firstOrderOn ?? null }))
      .filter((shop) => shop.orders > 0).sort((a, b) => b.orders - a.orders).slice(0, 12);
  }
  const storyFor = (row, story) => ({
    shopId: story.id, name: row?.pressName ?? story.id, website: row?.website ?? null, picture: row?.sitePictures?.id ? `/n/site?s=${story.id}&p=${row.sitePictures.id}` : null,
    state: story.state, words: story.words ?? "", person: story.person ?? "", place: story.place ?? "", askedAt: story.askedAt, answeredAt: story.answeredAt ?? null, onSite: story.onSite === true,
  });

  /** What an owner's own link says about them: their shop's row and what they answered, or nulls. */
  async function byKey(query) {
    const shopId = /^[a-z0-9-]{1,64}$/.test(String(query?.s ?? "")) ? query.s : null;
    const story = shopId ? await stories.get(shopId) : null;
    if (!story || !/^[0-9a-f]{32}$/.test(String(query?.k ?? "")) || story.key !== query.k) return {};
    return { story, row: await registry.getShop(shopId) };
  }
  async function tell(shopId, what, detail = {}) {
    const entry = { id: `story-${at()}-${what}`, source: "owner", at: at(), what, ...detail };
    await quietly(() => registry.recordEvent(shopId, entry));
    if (auditLog && await quietly(() => auditLog.ready(shopId), false)) await quietly(() => auditLog.write(shopId, entry.id, entry));
  }
  /** The page behind an owner's link: what would be shown, their words, and yes or no. The yes can be taken back here. */
  function storyPage(query, story, row, problem = "") {
    const name = row.pressName ?? story.id;
    const here = `/n/story?s=${story.id}&k=${story.key}`;
    const picture = row.sitePictures?.id ? `<img src="/n/site?s=${story.id}&p=${row.sitePictures.id}" alt="The website of ${escape(name)}" style="display:block;width:100%;height:220px;object-fit:cover;object-position:50% 0;margin:20px 0;border-radius:18px">` : "";
    const answer = story.state === "yes"
      ? page("Thank you", `<p style="margin:0">Colophon can show ${escape(name)} on its website and in its posts, with your words:</p><p style="margin:16px 0 0;font-size:22px;line-height:1.3;font-weight:600;letter-spacing:-.02em">“${escape(story.words)}”</p>${picture}<p style="margin:16px 0 18px;color:#55524b">Changed your mind? Your shop comes down the moment you press this.</p><form method="post" action="${here}">${pressable("no", "Take it back")}</form>`)
      : page(`Can we show ${name} to people?`, `<p style="margin:0">On Colophon’s website and in its posts, with a picture of your website and a few words from you. Nothing is shown unless you say yes, and you can take it back here any time.</p>${picture}${problem ? `<p role="alert" style="margin:16px 0;padding:12px 16px;border-radius:14px;background:#ffcca2">${escape(problem)}</p>` : ""}
<form method="post" action="${here}" style="margin:20px 0 0"><label style="font-weight:600">How has it gone so far?<textarea name="words" rows="3" maxlength="220" placeholder="I opened on a Sunday and sold my first hoodie on the Tuesday." style="${FIELD}">${escape(story.words)}</textarea></label>
<label style="font-weight:600">Your first name<input name="person" maxlength="40" autocomplete="given-name" value="${escape(story.person)}" style="${FIELD}"></label><label style="font-weight:600">Your town, if you like<input name="place" maxlength="60" value="${escape(story.place)}" style="${FIELD}"></label>
<div style="display:flex;flex-wrap:wrap;gap:8px">${pressable("yes", "Yes, show my shop", true)}${pressable("no", "No, thank you")}</div></form>${story.state === "no" ? '<p style="margin:16px 0 0;color:#55524b">You said no, so nothing is shown.</p>' : ""}`);
    // Its own picture may load here; nothing else can.
    return { ...answer, headers: { ...answer.headers, "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" } };
  }
  const goneLink = () => page("This link has run out", "<p style=\"margin:0\">Reply to any of our emails and we’ll help.</p>");

  return {
    async read(claims) {
      adminOf(claims, admins, nowMs());
      const [{ answer, people, opened, rows }, runs, told, contacts, shownStarters, asked] = await Promise.all([growth.gather(claims), campaigns.list(), stories.list(), reach.list(), starters(), quietly(() => signups?.list?.() ?? [], [])]);
      const byId = new Map(rows.map((row) => [row.shopId, row]));
      const owners = new Map(asked.filter((s) => s.shopId && s.ownerName).map((s) => [s.shopId, String(s.ownerName).trim().split(/\s+/)[0]]));
      const since = nowMs() - COST_DAYS * DAY;
      return {
        growth: answer, site,
        campaigns: runs.map((c) => shown(c, people, opened)).sort((a, b) => Number(b.running) - Number(a.running) || String(b.createdAt).localeCompare(String(a.createdAt))),
        spentLately: runs.reduce((sum, c) => sum + spentCents(c, nowMs(), since), 0),
        starters: shownStarters, trialDays: await usualDays(),
        stories: told.map((story) => storyFor(byId.get(story.id), story)).sort((a, b) => String(b.answeredAt ?? b.askedAt).localeCompare(String(a.answeredAt ?? a.askedAt))),
        worthAsking: worthAsking(rows, new Set(told.map((s) => s.id)), owners),
        people: contacts.sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt))),
        canEmail: Boolean(email),
      };
    },

    /** Makes one, or changes one. Its link is fixed once made: flyers may already carry it. */
    async saveCampaign(claims, asked = {}) {
      const by = adminOf(claims, admins, nowMs());
      const was = asked.id ? await find(asked.id) : null;
      const title = oneLine(asked.title ?? was?.title, 60);
      if (!title) throw new ControlError(400, "Give it a name, so you know which one it is.");
      const shownNow = await starters();
      const audience = FOR.find((one) => one.id === (asked.audience ?? was?.audience)) ?? FALLBACK;
      const website = websiteFor(asked.starter === undefined && !was ? { starter: audience.starter, style: audience.style } : asked, was, shownNow);
      const until = asked.until === undefined ? was?.until ?? null : asked.until || null;
      if (until && !isDay(until)) throw new ControlError(400, "Choose the last day again.");
      if (until && until !== was?.until && until < dayOf(nowMs())) throw new ControlError(400, "The last day has already passed.");
      const limitCents = asked.limitCents === undefined ? was?.limitCents ?? 0 : cents(asked.limitCents);
      if (limitCents === null) throw new ControlError(400, "Write the limit as an amount, like 150.");
      const fields = {
        title, audience: audience.id, ...website, until, limitCents,
        place: RUNS_ON.some((p) => p.id === asked.place) ? asked.place : was?.place ?? "other", placeOther: oneLine(asked.placeOther ?? was?.placeOther, 40),
        trialDays: TRIALS.some(([days]) => days === asked.trialDays) ? asked.trialDays : was?.trialDays ?? 0,
        opens: (asked.opens ?? was?.opens) === "pricing" ? "pricing" : "website",
        headline: oneLine(asked.headline ?? was?.headline, 70) || audience.headline, line: oneLine(asked.line ?? was?.line, 160) || DEFAULT_LINE,
      };
      if (was) {
        const next = await campaigns.update(was.id, (row) => (row ? { ...(until === row.until ? row : pastSettled(row)), ...fields, toldAt: limitCents > spentCents(row, nowMs()) ? null : row.toldAt ?? null, trialLog: logged(row, row.state === "stopped" ? 0 : fields.trialDays, until) } : null));
        await record(by, "campaign-changed", { id: was.id, title });
        return { id: next.id };
      }
      const wish = linkName(asked.link || title) || "hello";
      for (let n = 1; n < 40; n += 1) {
        const id = n === 1 ? wish : `${wish}-${n}`;
        if (await campaigns.create(id, { id, ...fields, spent: [], perDayCents: 0, perDaySince: null, state: "running", days: {}, toldAt: null, trialLog: logged(null, fields.trialDays, until), createdAt: at(), by })) {
          await record(by, "campaign-made", { id, title });
          return { id };
        }
      }
      throw new ControlError(409, "That link is taken. Try another name.");
    },

    /** Adds what was spent, takes a wrong amount out, or sets what goes out each day. */
    async spend(claims, { id, cents: amount, on, take, perDayCents } = {}) {
      const by = adminOf(claims, admins, nowMs());
      await find(id);
      if (take === undefined && perDayCents === undefined && !(cents(amount) > 0)) throw new ControlError(400, "Write what you spent as an amount, like 25.");
      if (perDayCents !== undefined && cents(perDayCents, 1_000_000) === null) throw new ControlError(400, "Write what you spend a day as an amount, like 5.");
      const day = isDay(on) && on <= dayOf(nowMs()) ? on : dayOf(nowMs());
      const next = await campaigns.update(id, (row) => {
        if (!row) return null;
        if (take !== undefined) return { ...row, spent: row.spent.filter((one) => one.id !== take) };
        if (perDayCents !== undefined) {
          // Put right on the day it was set: nothing has gone out at the old amount yet.
          if (row.perDaySince >= dayOf(nowMs())) return { ...row, perDayCents, perDaySince: perDayCents ? row.perDaySince : null };
          const kept = settled(row, nowMs(), newId());
          const wrote = kept.spent.length > row.spent.length;
          return { ...kept, perDayCents, perDaySince: perDayCents ? dayOf(nowMs() + (wrote ? DAY : 0)) : null };
        }
        return { ...row, spent: [...row.spent, { id: newId(), cents: amount, on: day }].slice(-400) };
      });
      await record(by, "campaign-spend", { id, ...(amount ? { cents: amount } : {}), ...(perDayCents !== undefined ? { perDayCents } : {}) });
      // Raised or taken out again: the note about the limit may go once more.
      if (next.toldAt && spentCents(next, nowMs()) < next.limitCents) await campaigns.update(id, (row) => ({ ...row, toldAt: null }));
      return { spentCents: spentCents(next, nowMs()) };
    },

    /** Stopped, it takes no more spend; its link keeps opening the page, because a flyer can't be called back. */
    async setState(claims, { id, state: wanted } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const was = await find(id);
      if (!["running", "stopped"].includes(wanted)) throw new ControlError(400, "Stop it or start it.");
      await campaigns.update(id, (row) => (wanted === "stopped" ? { ...settled(row, nowMs(), newId()), perDayCents: 0, perDaySince: null, state: "stopped", trialLog: logged(row, 0, null) } : startedAgain(row)));
      if (was.state !== wanted) await record(by, wanted === "stopped" ? "campaign-stopped" : "campaign-started", { id, title: was.title });
      return { id };
    },

    async removeCampaign(claims, { id } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const was = await find(id);
      if (Object.keys(was.days ?? {}).length || was.spent.length) throw new ControlError(409, "People have opened this one, or you spent on it. Stop it instead, so its numbers stay.");
      await campaigns.remove(id);
      await record(by, "campaign-removed", { id, title: was.title });
      return { gone: true };
    },

    /** The page behind a campaign's link, counted unless it is a machine or the owner's own look at it. */
    async open({ name, look } = {}, headers = {}) {
      const campaign = await campaignOf(String(name ?? "").toLowerCase());
      if (!campaign) return { status: 302, headers: { Location: "/", "Cache-Control": "no-store" }, html: "" };
      const reader = String(headers["user-agent"] ?? "");
      if (!look && reader && !NOT_A_PERSON.test(reader)) {
        const day = dayOf(nowMs());
        await quietly(() => campaigns.update(campaign.id, (row) => (row ? { ...row, days: { ...row.days, [day]: (row.days?.[day] ?? 0) + 1 } } : null)));
        // The pricing page counts its own visit when it opens. The website's own days are kept in UTC (signup/visits.js).
        if (campaign.opens !== "pricing") await quietly(() => visits?.add(new Date(nowMs()).toISOString().slice(0, 10), "campaign"));
      }
      if (campaign.opens === "pricing") return { status: 302, headers: { Location: look ? "/pricing" : `/pricing?go=${campaign.id}`, "Cache-Control": "no-store" }, html: "" };
      const shownNow = await starters();
      const starter = shownNow.find((s) => s.id === campaign.starter) ?? shownNow[0] ?? starterOf(campaign.starter);
      const style = starter.styles.some((x) => x.id === campaign.style) ? campaign.style : starter.styles[0].id;
      // The days this page promises are the ones sign-up gives today, also after the campaign's longer trial is over.
      const longer = isRunning(campaign, nowMs()) ? campaign.trialDays ?? 0 : 0;
      const days = Math.max(longer, await usualDays());
      return drawCampaignPage({ campaign: { ...campaign, headline: withDays(campaign.headline, days), line: withDays(campaign.line, days), trialDays: longer ? days : 0 }, starter, style, site });
    },

    /** The longer free trial this campaign gives somebody who came at `when` (now), in days, or 0 (signup/, waitlist/invites.js). */
    async trialOf(name, when = null) {
      const campaign = await campaignOf(name);
      const ms = Math.min(when ? Date.parse(when) : nowMs(), nowMs());
      return campaign && Number.isFinite(ms) ? trialAt(campaign, ms) : 0;
    },

    /** Emails the owner once when a campaign reaches the limit they set. Safe to run as often as you like. */
    async checkLimits() {
      let sent = 0;
      if (!email) return { sent };
      for (const campaign of await campaigns.list()) {
        const spent = spentCents(campaign, nowMs());
        if (!campaign.limitCents || campaign.toldAt || spent < campaign.limitCents || !isRunning(campaign, nowMs())) continue;
        try {
          await email.sendPlatform({ kind: "campaign-limit", to: campaign.by, idempotencyKey: `campaign-limit/${campaign.id}/${campaign.limitCents}/${spent}`, data: { title: campaign.title, place: campaign.place === "other" ? campaign.placeOther || null : RUNS_ON.find((p) => p.id === campaign.place)?.words, spent, limit: campaign.limitCents, currency: settings.currency ?? "CAD", link: `${site}/control/#campaigns/${campaign.id}` } });
          await campaigns.update(campaign.id, (row) => (row ? { ...row, toldAt: at() } : null));
          sent += 1;
        } catch (failure) { log(`the limit of ${campaign.id} wasn't told: ${failure?.message ?? failure}`); }
      }
      return { sent };
    },

    // Shop stories.
    async askShop(claims, { shopId } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const row = /^[a-z0-9-]{1,64}$/.test(String(shopId ?? "")) ? await registry.getShop(shopId) : null;
      if (!row || !reachable(row) || shopEnded(row) || !row.ownerEmail) throw new ControlError(404, "That shop can’t be emailed.");
      if (!email) throw new ControlError(503, "Emails can’t be sent from here.");
      const was = await stories.get(shopId);
      if (was?.state === "yes") throw new ControlError(409, "They already said yes.");
      if (was && nowMs() - Date.parse(was.askedAt) < 30 * DAY) throw new ControlError(409, "You asked them less than a month ago.");
      const next = { ...(was ?? { id: shopId, key: random(16).toString("hex"), words: "", person: "", place: "" }), state: "asked", askedAt: at(), askedTo: row.ownerEmail, answeredAt: null, onSite: false };
      if (!was) await stories.create(shopId, next);
      const ask = email.sendPlatform({ kind: "story-ask", to: row.ownerEmail, shopId, language: shopMailLanguage(row), idempotencyKey: `story-ask/${shopId}/${next.askedAt.slice(0, 10)}`, data: { pressName: row.pressName ?? shopId, orders: ordersOf(row), link: `${site}/n/story?s=${shopId}&k=${next.key}` } });
      // Not sent is not asked: they can be asked again straight away.
      await Promise.resolve(ask).catch(async (failure) => { if (!was) await quietly(() => stories.remove(shopId)); throw failure; });
      if (was) await stories.update(shopId, (now) => ({ ...now, ...next }));
      await record(by, "story-asked", { shopId, name: row.pressName ?? shopId });
      return { shopId };
    },
    /** On the website, or off it. Only a yes can go on. */
    async storyOnSite(claims, { shopId, on } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const next = await stories.update(String(shopId ?? ""), (story) => (story && (!on || story.state === "yes") ? { ...story, onSite: on === true } : null));
      if (!next) throw new ControlError(409, "They haven’t said yes.");
      await record(by, next.onSite ? "story-on-site" : "story-off-site", { shopId });
      return { shopId, onSite: next.onSite };
    },
    async storyPage(query) {
      const { story, row } = await byKey(query);
      return row ? storyPage(query, story, row) : goneLink();
    },
    async answerStory(query, form) {
      const { story, row } = await byKey(query);
      if (!row) return goneLink();
      const answer = form.get("answer");
      const typed = { words: oneLine(form.get("words") ?? story.words, 220).replace(/^[“"]+|[”"]+$/g, ""), person: oneLine(form.get("person") ?? story.person, 40), place: oneLine(form.get("place") ?? story.place, 60) };
      if (answer === "yes" && !typed.words) return storyPage(query, { ...story, ...typed }, row, "Write a few words first. One sentence is plenty.");
      if (answer !== "yes" && answer !== "no") return storyPage(query, story, row);
      // A yes waits for the control room to put it on the website; a no takes it off at once.
      const next = await stories.update(story.id, (now) => ({ ...now, ...(answer === "yes" ? typed : {}), state: answer, answeredAt: at(), onSite: false }));
      await tell(story.id, answer === "yes" ? "story-yes" : "story-no");
      return storyPage(query, next, row);
    },
    /** The stories on Colophon's website: only a yes, only while the shop is open and still belongs to who said it. */
    async onWebsite() {
      const all = (await stories.list()).filter((story) => story.state === "yes" && story.onSite === true && story.words);
      const out = [];
      for (const story of all.sort((a, b) => String(b.answeredAt).localeCompare(String(a.answeredAt))).slice(0, 6)) {
        const row = await quietly(() => registry.getShop(story.id));
        if (!row || shopEnded(row) || row.status !== "live" || !storyIsTheirs(story, row)) continue;
        const url = String((await quietly(() => registry.getProfile(story.id)))?.siteUrl ?? "").replace(/\/+$/, "");
        const { picture, name } = storyFor(row, story);
        out.push({ name, words: story.words, person: story.person, place: story.place, picture: picture ?? (row.website?.starter && starterOf(row.website.starter) ? `/control/pictures/${row.website.starter}-${row.website.style ?? starterOf(row.website.starter).styles[0].id}.webp` : null), ...(HTTPS.test(url) ? { url } : {}) });
      }
      return { stories: out };
    },

    // People to reach.
    async savePerson(claims, asked = {}) {
      const by = adminOf(claims, admins, nowMs());
      const was = asked.id ? await reach.get(String(asked.id)) : null;
      if (asked.id && !was) throw new ControlError(404, "They aren’t on the list any more.");
      const name = oneLine(asked.name ?? was?.name, 80);
      if (!name) throw new ControlError(400, "Write who it is.");
      const remindOn = asked.remindOn === undefined ? was?.remindOn ?? null : asked.remindOn || null;
      if (remindOn && !isDay(remindOn)) throw new ControlError(400, "Choose the day again.");
      const campaign = asked.campaign === undefined ? was?.campaign ?? null : (await campaignOf(asked.campaign))?.id ?? null;
      const row = {
        id: was?.id ?? newId(), name, note: oneLine(asked.note ?? was?.note, 240), remindOn, campaign,
        kind: REACH_KINDS.some(([id]) => id === asked.kind) ? asked.kind : was?.kind ?? "other", kindOther: oneLine(asked.kindOther ?? was?.kindOther, 40),
        step: REACH_STEPS.some((s) => s.id === asked.step) ? asked.step : was?.step ?? "write", savedAt: at(), by,
      };
      if (was) await reach.update(row.id, () => row); else await reach.create(row.id, row);
      return { person: row };
    },
    async removePerson(claims, { id } = {}) {
      adminOf(claims, admins, nowMs());
      await reach.remove(String(id ?? ""));
      return { gone: true };
    },
    /** Everyone on the list, for Coming up (ahead.js). */
    people: () => reach.list(),
    /** For Today's to-do list: whoever it is time to write to again, from the start of that day where the owner is. */
    async due() {
      return (await reach.list()).filter((p) => p.remindOn && Date.parse(`${p.remindOn}T04:00:00Z`) <= nowMs()).map(({ id, name, note, step, remindOn }) => ({ id, name, note, step, remindOn }));
    },
  };
}

const bodyOf = (request) => (request.body && typeof request.body === "object" ? request.body : {});
export function marketingRoutes(marketing) {
  const post = (path, name) => [`POST /api/control/${path}`, (claims, request) => marketing[name](claims, bodyOf(request))];
  return {
    "GET /api/control/marketing": (claims) => marketing.read(claims),
    ...Object.fromEntries([
      post("campaigns/save", "saveCampaign"), post("campaigns/spend", "spend"), post("campaigns/state", "setState"), post("campaigns/remove", "removeCampaign"),
      post("stories/ask", "askShop"), post("stories/site", "storyOnSite"), post("reach/save", "savePerson"), post("reach/remove", "removePerson"),
    ]),
  };
}

/** What anybody can open. `/go/<name>` comes in as "/go" with the name in its query (goPath). */
export function marketingPublicRoutes(marketing) {
  return {
    "GET /go": async (request) => ({ page: await marketing.open(request.query ?? {}, request.headers) }),
    "GET /n/story": async (request) => ({ page: await marketing.storyPage(request.query ?? {}) }),
    "POST /n/story": async (request) => ({ page: await marketing.answerStory(request.query ?? {}, new URLSearchParams(request.rawBody ?? "")) }),
    "GET /api/stories": () => marketing.onWebsite(),
  };
}
/** The request for a campaign's page as the one route that answers it. A link preview asks with HEAD. */
export function goPath(request, path) {
  const look = new URLSearchParams(String(request.path ?? "").split("?")[1] ?? "").get("look") ?? request.query?.look;
  return { ...request, method: request.method === "HEAD" ? "GET" : request.method, path: "/go", query: { name: path.replace(/^\/go\/?/, "").replace(/\/$/, ""), ...(look ? { look } : {}) } };
}
