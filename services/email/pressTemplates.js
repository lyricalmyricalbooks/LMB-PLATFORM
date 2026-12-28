// Emails to a press from the control room (code plan 19.14, 19.16), sent to the shop's owner. Kept in their own file
// and spread into TEMPLATES (templates.js), which hands in its own layout helpers, like closingTemplates.js.

/** When Stripe pays, in a few words (the admin's Settings › Payments line says the same): "every Friday". */
export function whenPaid(s) {
  if (!s || typeof s !== "object") return null;
  if (s.interval === "manual") return "only when a payout is started by hand";
  if (s.interval === "daily") return `every day${s.delayDays ? `, about ${s.delayDays} ${s.delayDays === 1 ? "day" : "days"} after each sale` : ""}`;
  if (s.interval === "weekly" && s.weeklyAnchor) return `every ${s.weeklyAnchor[0].toUpperCase()}${s.weeklyAnchor.slice(1)}`;
  if (s.interval === "monthly" && s.monthlyAnchor) return `on day ${s.monthlyAnchor} of each month`;
  return null;
}

/** When planned work happens, in the shop's own time: "Tuesday, December 29, 6:00 a.m. to 7:00 a.m. (Eastern Standard Time)". */
export function workWhen({ startsAt, endsAt, zone }, lang = "en") {
  const locale = lang === "fr" ? "fr-CA" : "en-CA";
  const [from, to] = [new Date(startsAt), new Date(endsAt)];
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) throw new Error("the planned work has no time");
  const say = (date, how) => new Intl.DateTimeFormat(locale, { timeZone: zone, ...how }).format(date);
  const clock = { hour: "numeric", minute: "2-digit" };
  const named = new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: "long" }).formatToParts(from).find((p) => p.type === "timeZoneName")?.value ?? "";
  return `${say(from, { weekday: "long", month: "long", day: "numeric" })}, ${say(from, clock)} ${lang === "fr" ? "à" : "to"} ${say(to, clock)}${named ? ` (${named})` : ""}`;
}

export function pressTemplates({ layout, safeLink, signOff }) {
  return {
    /**
     * Stripe changed when it pays the press (services/payments: account.updated). `data`: { pressName, before, after
     * (payout schedules: { interval, delayDays, weeklyAnchor, monthlyAnchor }), link (Settings › Payments) }.
     */
    "payout-schedule-changed": ({ before, after, link }, { settings }) => {
      const now = whenPaid(after);
      if (!now) throw new Error("the new payout timing has no words");
      const was = whenPaid(before);
      return layout({
        subject: "Stripe changed when it pays you",
        greeting: "Hello,",
        paragraphs: [
          `Stripe now sends your card sales to your bank ${now}${was ? `, instead of ${was}` : ""}.`,
          "Nothing else changes: your sales and refunds work as before.",
        ],
        buttons: link ? [["Open Payments", safeLink(link)]] : [],
        footer: signOff(settings),
      });
    },

    /**
     * Stripe finished checking the owner's details and the shop can take cards (services/payments: account.updated). Sent
     * once, only to an owner who had to wait. `data`: { pressName, provider, link (the shop's Home) }.
     */
    "cards-work": ({ provider = "Stripe", link }, { settings, pressName }) => layout({
      subject: `${pressName} can take cards now`,
      greeting: "Hello,",
      paragraphs: [
        `${provider} has finished checking your details. Cards, Apple Pay and Google Pay work in ${pressName}, and your sales go straight to your own bank.`,
        "There's nothing else to do for payments. Home shows what's left before you open.",
      ],
      buttons: link ? [["Open Home", safeLink(link)]] : [],
      footer: signOff(settings),
    }),

    /**
     * A problem on the platform touches this shop (control-room/incidents.js, legal plan part 6), and then it's fixed.
     * `data`: { pressName, title (the team's own words), note (the latest note, may be empty), link (the status page) }.
     */
    "problem-started": ({ title, note, link }, { settings, pressName }) => {
      if (typeof title !== "string" || !title.trim()) throw new Error("the problem has no title");
      return layout({
        subject: `We're fixing a problem: ${title.trim()}`,
        greeting: "Hello,",
        paragraphs: [
          `Something on ${settings.platformName} isn't working as it should, and it may touch ${pressName}. We're on it now.`,
          `What we know: ${title.trim()}.${note ? ` ${note}` : ""}`,
          "You don't need to do anything. We'll email you again when it's fixed, and the status page shows the latest.",
        ],
        buttons: [["See the status page", safeLink(link)]],
        footer: signOff(settings),
      });
    },

    /**
     * Work planned ahead (control-room/plannedWork.js), and when it is called off. `data`: { words, wordsFr, note,
     * startsAt, endsAt, zone (the shop's own), link (the status page) }.
     */
    "work-planned": ({ words, note, link, ...time }, { settings, pressName }) => {
      if (typeof words !== "string" || !words.trim()) throw new Error("the planned work has no words");
      return layout({
        subject: `Planned work on ${workWhen(time).split(",").slice(0, 2).join(",")}`,
        greeting: "Hello,",
        paragraphs: [
          `We're doing some planned work on ${settings.platformName}, and it may touch ${pressName}.`,
          `When: ${workWhen(time)}.`,
          `What you may notice: ${words.trim()}${note ? ` ${note}` : ""}`,
          "You don't need to do anything. The status page shows when it's over.",
        ],
        buttons: [["See the status page", safeLink(link)]],
        footer: signOff(settings),
      });
    },

    "work-off": ({ link, ...time }, { settings }) => layout({
      subject: "The planned work isn't happening",
      greeting: "Hello,",
      paragraphs: [`The work we wrote to you about, on ${workWhen(time)}, is called off. Everything keeps working as usual.`, "If we plan it again, we'll write to you first."],
      buttons: [["See the status page", safeLink(link)]],
      footer: signOff(settings),
    }),

    "problem-fixed": ({ title, note, link }, { settings, pressName }) => {
      if (typeof title !== "string" || !title.trim()) throw new Error("the problem has no title");
      return layout({
        subject: `Fixed: ${title.trim()}`,
        greeting: "Hello,",
        paragraphs: [
          `The problem we wrote to you about is fixed, and ${pressName} is working as usual.`,
          ...(note ? [`What happened: ${note}`] : []),
          "Sorry for the trouble. If anything still looks wrong in your shop, reply to this email and a person will look.",
        ],
        buttons: [["See the status page", safeLink(link)]],
        footer: signOff(settings),
      });
    },

    /**
     * An important message to presses (control-room/messages.js), sent once per message and shop. `data`: { pressName,
     * words (the message, plain text), endsOn (the day it leaves the admin, in words), link (the shop's admin, or null
     * for a press with no shop admin) }.
     */
    /**
     * A congratulations card the platform's owner sent from the control room (control-room/week.js). `data`: { moment
     * ("first", "orders", "year", "best", "opened" or "address"), n (how many), domain, line (a line from the owner),
     * picture (the shop's website, an https address, or null), link (the shop's admin, or null) }.
     */
    "shop-card": ({ moment, n, domain, line, picture, link }, { settings, pressName }) => {
      const [subject, story] = {
        first: [`${pressName}'s first sale`, "Someone bought your very first order. That's the hardest one, and it's done."],
        orders: [`${n} orders at ${pressName}`, `Your shop has now had ${n} orders. Each one is somebody who chose you.`],
        year: n > 1 ? [`${pressName} is ${n} years old`, `Your shop has been open for ${n} years.`] : [`${pressName} is a year old`, "Your shop has been open for a whole year."],
        best: [`${pressName}'s best week so far`, `${n} orders in one week, more than any week before it.`],
        opened: [`${pressName} is open`, "Your shop is open for everyone. Well done getting here."],
        address: [`${pressName} has its own web address`, `Your shop now opens at ${domain}.`],
      }[moment] ?? [];
      if (!subject) throw new Error("the card is for nothing we know");
      return layout({
        subject, greeting: "Hello,",
        paragraphs: [...(line?.trim() ? line.trim().split(/\n{2,}/) : [story]), ...(link ? ["The card is on your shop's Home too, with a picture you can share."] : [])],
        photo: picture ? { src: picture, alt: `${pressName}'s website` } : null,
        buttons: link ? [["Open your shop's admin", safeLink(link)]] : [],
        footer: signOff(settings),
      });
    },

    /**
     * Asks a shop's owner if Colophon may show their shop (control-room/marketing.js). `data`: { pressName, orders (how
     * many so far), link (their own page to answer on) }.
     */
    "story-ask": ({ orders, link }, { settings, pressName }) => layout({
      subject: `Can we show ${pressName} to people?`,
      greeting: "Hello,",
      paragraphs: [
        orders > 1 ? `${pressName} has had ${orders} orders, and we'd love to tell people about it.` : `We'd love to tell people about ${pressName}.`,
        `If you say yes, your shop goes on ${settings.platformName}'s website and in our posts: a picture of your website, a few words from you, and a link to your shop. Nothing is shown unless you say yes, and you can take it back any time.`,
      ],
      buttons: [["Say yes or no", safeLink(link)]],
      footer: signOff(settings),
    }),

    "press-message": ({ title, words, endsOn, link }, { settings, pressName }) => {
      if (typeof words !== "string" || !words.trim()) throw new Error("the message has no words");
      return layout({
        subject: title || `A message from ${settings.platformName} for ${pressName}`,
        greeting: "Hello,",
        paragraphs: [
          ...words.trim().split(/\n{2,}/),
          link
            ? `You'll also see this at the top of your shop's admin${endsOn ? ` until ${endsOn}` : ""}.`
            : "We're sending it by email so you don't miss it.",
        ],
        buttons: link ? [["Open your shop's admin", safeLink(link)]] : [],
        footer: signOff(settings),
      });
    },

    /**
     * A press's data, ready to download (services/export, 19.16). `data`: { pressName, link (the download, works 7
     * days), until (the last day it works, in words), asked: "owner" | "platform", reason (why the platform made it) }.
     */
    "data-export-ready": ({ link, until, asked, reason }, { settings, pressName, w = (text) => text }) => layout({
      subject: `${pressName}'s data is ready to download`,
      greeting: "Hello,",
      paragraphs: [
        asked === "owner"
          ? `Here is the copy of ${pressName}'s data you asked for.`
          : `${settings.platformName} made a copy of ${pressName}'s data for you${reason ? `: ${reason}` : "."}`,
        w("It holds your books, orders, customers, discounts, reviews, pages, settings, newsletter list and stockroom records, one spreadsheet file for each, with a short note saying what is in them."),
        `The link works until ${until}. After that, ask for a new copy from your account page.`,
        "Keep the file somewhere safe: it has your customers' names and addresses in it.",
      ],
      buttons: [["Download your data", safeLink(link)]],
      footer: signOff(settings),
    }),

    /**
     * Colophon's Chit Chats app (control-room/chitChatsNote.js), once a day at most: the press's paid orders that passed
     * `days` days without a tracking number today, the orders Chit Chats refused today, and whether it started refusing
     * the press's details today. `data`: { pressName, late (order numbers), lateCount, problems [{ order, words }],
     * problemCount, refused (Chit Chats's words, or null), days, link (the shop's orders or apps page, or null) }.
     */
    "chitchats-waiting": ({ late = [], lateCount = late.length, problems = [], problemCount = problems.length, refused = null, days, link }, { settings }) => {
      if (!lateCount && !problemCount && !refused) throw new Error("nothing is waiting");
      const orders = (n) => `${n} order${n === 1 ? "" : "s"}`;
      const more = (shown, n) => (n > shown ? ` and ${n - shown} more` : "");
      return layout({
        subject: [refused ? "Chit Chats stopped taking your orders" : null, lateCount ? `${orders(lateCount)} still waiting to ship` : null, problemCount ? `${orders(problemCount)} Chit Chats couldn't take` : null].filter(Boolean).join(", "),
        greeting: "Hello,",
        paragraphs: [
          refused ? `Chit Chats stopped accepting your account details (${refused.replace(/\.$/, "")}). Until you enter them again in Settings › Apps › Chit Chats, new paid orders won't reach Chit Chats.` : null,
          lateCount ? `${lateCount === 1 ? "A paid order has" : `${lateCount} paid orders have`} waited ${days} days without a tracking number: ${late.join(", ")}${more(late.length, lateCount)}. ${lateCount === 1 ? "It's" : "They're"} in your Chit Chats account, ready for a label. Once a parcel is on its way, its order is marked sent and the customer gets the tracking.` : null,
          ...problems.map((p) => `Chit Chats couldn't take order ${p.order}${p.words ? `: ${p.words}` : "."}`),
          problemCount > problems.length ? `It couldn't take ${problemCount - problems.length} more as well.` : null,
          problemCount ? `Make ${problemCount === 1 ? "that parcel" : "those parcels"} in Chit Chats yourself, or send ${problemCount === 1 ? "it" : "them"} another way.` : null,
        ].filter(Boolean),
        buttons: link ? [[refused && !lateCount && !problemCount ? "Open Settings › Apps" : "See your orders", safeLink(link)]] : [],
        footer: `${signOff(settings)} To stop these emails, open Chit Chats in Settings › Apps.`,
      });
    },

    /**
     * A press's switch between Stripe and Square is finished (control-room/providerSwitch.js). `data`: { pressName,
     * from, to ("stripe" | "square"), link (Settings › Payments in the shop's admin, or null) }.
     */
    "payments-switched": ({ from, to, link }, { settings }) => {
      const name = (p) => ({ stripe: "Stripe", square: "Square" })[p];
      if (!name(from) || !name(to)) throw new Error("the switch names no card provider");
      return layout({
        subject: `Your card payments now go through ${name(to)}`,
        greeting: "Hello,",
        paragraphs: [
          `Your switch is done. New card sales now go to your ${name(to)} account, and ${name(to)} pays them out.`,
          `Refunds for orders taken before today still go through ${name(from)}, so keep that account open.`,
        ],
        buttons: link ? [["Open Payments", safeLink(link)]] : [],
        footer: signOff(settings),
      });
    },
  };
}
