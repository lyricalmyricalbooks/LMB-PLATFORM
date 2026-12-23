// What an owner pastes on an app's page, forgivingly: the code is found inside a whole message, link or website snippet,
// and the usual wrong thing (the public code, an invite link) is named. The platform and the savers still check it.
import type { AppId } from "./appIds";
import { cleanClarityId } from "../clarityAdmin";
import { cleanTawkChat } from "../../lib/tawkChat";
import { cleanMetaPixelId, cleanPinterestTagId, cleanTiktokPixelId } from "../../lib/adPixels";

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
  facebook: { find: (t) => cleanMetaPixelId(first(t, /fbq\(\s*["']init["']\s*,\s*["'](\d+)/, /facebook\.com\/tr\?id=(\d+)/) ?? t), wrong: "That isn't a pixel ID. It's a long number, as Meta shows it." },
  pinterest: { find: (t) => cleanPinterestTagId(first(t, /pintrk\(\s*["']load["']\s*,\s*["'](\d+)/, /ct\.pinterest\.com\/v3\/\?[^"']*tid=(\d+)/) ?? t), wrong: "That isn't a tag ID. It's a long number, as Pinterest shows it." },
  tiktok: { find: (t) => cleanTiktokPixelId(first(t, /ttq\.load\(\s*["']([A-Za-z0-9]+)/) ?? t), wrong: "That isn't a pixel ID. It's capital letters and numbers, as TikTok shows it." },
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
