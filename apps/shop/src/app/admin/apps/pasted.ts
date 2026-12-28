// What an owner pastes on an app's page, forgivingly: the code is found inside a whole message, link or website snippet,
// and the usual wrong thing (the public code, an invite link) is named. The platform and the savers still check it.
import type { AppId } from "./appIds";
import { cleanClarityId } from "../clarityAdmin";
import { cleanTawkChat } from "../../lib/tawkChat";
import { cleanAdId } from "../../lib/adPixels";

export type Found = { value: string } | { wrong: string };
type Rule = {
  find: (text: string) => string | undefined;
  /** Something people often copy instead, and what to do about it. */
  mix?: Array<[RegExp, string]>;
  wrong: string;
};

const first = (text: string, ...patterns: RegExp[]) => { for (const p of patterns) { const m = p.exec(text); if (m) return m[1] ?? m[0]; } return undefined; };
const link = (text: string, pattern: RegExp) => first(text, pattern)?.replace(/[.,;)\]]+$/, "");

const RULES: Partial<Record<AppId, Rule>> = {
  klaviyo: {
    find: (t) => first(t, /pk_[A-Za-z0-9_]{20,200}/),
    mix: [[/^[A-Za-z0-9]{6}$/, "That's Klaviyo's short public code. You need the long one that starts with pk_."], [/^pk_/, "Part of the code is missing. Copy it again with Klaviyo's copy button."]],
    wrong: "That isn't a Klaviyo private code. It starts with pk_ and is long.",
  },
  mailerlite: {
    find: (t) => first(t, /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, /^[A-Za-z0-9._-]{100,4000}$/),
    mix: [[/^eyJ/, "Part of the token is missing. Copy it again with MailerLite's copy button."]],
    wrong: "That isn't a MailerLite token. It's very long and starts with eyJ.",
  },
  mailchimp: {
    find: (t) => first(t, /[0-9a-f]{32}-[a-z]{2,4}\d{1,3}/),
    mix: [[/^[0-9a-f]{20,}/, "Part of the code is missing. It ends in something like -us21."], [/^https?:/i, "That's a link to a page in Mailchimp. You need the code it makes for you there."], [/[•*]{4,}/, "Mailchimp hides most of an older code. Make a new one and copy it while it's showing."]],
    wrong: "That isn't a Mailchimp code. It's long and ends in something like -us21.",
  },
  slack: {
    find: (t) => first(t, /https:\/\/hooks\.slack\.com\/services\/T[A-Z0-9]{5,20}\/B[A-Z0-9]{5,20}\/[A-Za-z0-9]{16,80}/),
    mix: [[/^https:\/\/(?:app|[a-z0-9-]+)\.slack\.com\/(?:client|archives|apps)/, "That's a link to a page in Slack. You need the address Slack makes for your channel."], [/^xox[a-z]-/, "That's a different Slack code. You need the address that starts with https://hooks.slack.com/."]],
    wrong: "That isn't a Slack channel address. It starts with https://hooks.slack.com/services/.",
  },
  shippo: {
    find: (t) => first(t, /shippo_(?:live|test)_[A-Za-z0-9]{10,200}/),
    mix: [[/^shippo_/, "Part of the code is missing. Copy all of it."]],
    wrong: "That isn't a Shippo code. It starts with shippo_live_.",
  },
  zapier: {
    find: (t) => link(t, /https:\/\/hooks\.zapier\.com\/hooks\/(?:catch|standard)\/[^\s"'<>]+/),
    mix: [[/^https:\/\/(?:www\.)?zapier\.com/, "That's a link to a page in Zapier. You need the address it shows under Catch Hook."]],
    wrong: "That isn't a Zapier address. It starts with https://hooks.zapier.com/hooks/.",
  },
  discord: {
    find: (t) => first(t, /https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api(?:\/v\d+)?\/webhooks\/\d{5,25}\/[A-Za-z0-9_-]{20,200}/),
    mix: [[/discord\.gg\/|discord\.com\/invite\//i, "That's an invite to your server. You need the address from the channel's Integrations page."], [/discord\.com\/channels\//i, "That's a link to the channel itself. You need the address from its Integrations page."]],
    wrong: "That isn't a Discord channel address. Copy it from the channel's Integrations page.",
  },
  make: {
    find: (t) => link(t, /https:\/\/hook\.[^\s"'<>]+/),
    mix: [[/make\.com/i, "That's a page in Make. You need the address your scenario listens on, which starts with https://hook."]],
    wrong: "That isn't a Make address. It starts with https://hook.",
  },
  stallion: { find: (t) => first(t.replace(/^Bearer\s+/i, ""), /^[A-Za-z0-9|._-]{20,4000}$/), wrong: "That isn't a Stallion token. Copy all of it." },
  anyapp: {
    find: (t) => link(t, /https:\/\/[^\s"'<>]+/),
    mix: [[/^http:\/\//i, "That address isn't a safe one. Ask the other app for one that starts with https://."]],
    wrong: "Paste the full web address, starting with https://.",
  },
  tawk: { find: (t) => { const chat = cleanTawkChat(t); return chat && `https://tawk.to/chat/${chat}`; }, wrong: "That isn't a direct chat link. It starts with https://tawk.to/chat/." },
  clarity: { find: (t) => cleanClarityId(first(t, /clarity\.ms\/tag\/([A-Za-z0-9]+)/, /["']script["']\s*,\s*["']([A-Za-z0-9]{6,20})["']/) ?? t), wrong: "That isn't a Clarity project ID. It's about 10 letters and digits." },
  facebook: { find: (t) => cleanAdId.meta(first(t, /fbq\(\s*["']init["']\s*,\s*["'](\d+)/, /facebook\.com\/tr\?id=(\d+)/) ?? t), wrong: "That isn't a pixel ID. It's a long number, as Meta shows it." },
  pinterest: { find: (t) => cleanAdId.pinterest(first(t, /pintrk\(\s*["']load["']\s*,\s*["'](\d+)/, /ct\.pinterest\.com\/v3\/\?[^"']*tid=(\d+)/) ?? t), wrong: "That isn't a tag ID. It's a long number, as Pinterest shows it." },
  tiktok: { find: (t) => cleanAdId.tiktok(first(t, /ttq\.load\(\s*["']([A-Za-z0-9]+)/) ?? t), wrong: "That isn't a pixel ID. It's capital letters and numbers, as TikTok shows it." },
  googleads: {
    // Google shows the two parts apart, or joined inside its snippet.
    find: (t) => {
      const joined = first(t, /AW-\d{6,15}\/[A-Za-z0-9_-]{5,60}/i);
      if (joined) return cleanAdId.google(joined);
      const id = first(t, /AW-(\d{6,15})/i, /conversion id\D{0,5}(\d{6,15})/i);
      const label = first(t, /label[\s:"']{0,5}([A-Za-z0-9_-]{10,60})/i);
      return id ? cleanAdId.google(`AW-${id}${label ? `/${label}` : ""}`) : undefined;
    },
    mix: [[/G-[A-Z0-9]{6,}/i, "That's your Google Analytics code. You need the one from Google Ads, which starts with AW-."], [/^\d{3}-\d{3}-\d{4}$/, "That's your Google Ads customer number. You need the conversion ID, which starts with AW-."]],
    wrong: "That isn't a Google Ads conversion ID. It starts with AW-.",
  },
  snapchat: { find: (t) => cleanAdId.snapchat(first(t, /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/i) ?? t), wrong: "That isn't a pixel ID. It's a long code with dashes, as Snapchat shows it." },
  reddit: { find: (t) => cleanAdId.reddit(first(t, /\b[at]2_[a-z0-9]{3,30}/) ?? t), wrong: "That isn't a pixel ID. It starts with t2_ or a2_." },
  microsoftads: { find: (t) => cleanAdId.microsoft(first(t, /\bti\s*[:=]\s*["']?(\d{6,16})/) ?? t), wrong: "That isn't a tag ID. It's a number, as Microsoft shows it." },
};

/** The one thing this app needs out of `text`, or why it isn't there. */
export function findPasted(app: AppId, text: string): Found {
  const t = text.trim();
  const rule = RULES[app];
  if (!t) return { wrong: "Nothing is copied yet. Copy it first, then come back." };
  if (!rule) return { value: t };
  const value = rule.find(t);
  return value ? { value } : { wrong: rule.mix?.find(([p]) => p.test(t))?.[1] ?? rule.wrong };
}
