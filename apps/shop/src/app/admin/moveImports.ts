// The two bring-overs the Move your shop page adds: discount codes and blog posts from the old shop's files. Pure
// reading and planning, so the page can show every line before anything is saved. Nothing already here is overwritten:
// a code or a post address the shop has is left alone, so a second run of the same file adds nothing.
import { settleCommas } from "./typedAmount";
import { parseCsv } from "./catalogImport";
import { postSlug } from "../../shared/journalPosts";

export interface Skipped { name: string; why: string }
export interface DiscountLine { code: string; summary: string; record: Record<string, unknown> }
export interface PostLine { title: string; slug: string; data: Record<string, unknown> }
export const MAX_MOVE_ROWS = 500;

const norm = (s: string) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function reader(headings: string[]) {
  const at = new Map<string, number>();
  headings.forEach((h, i) => { const k = norm(h); if (k && !at.has(k)) at.set(k, i); });
  return (row: string[], ...names: string[]) => {
    for (const n of names) {
      const i = at.get(norm(n));
      if (i !== undefined && String(row[i] ?? "").trim()) return String(row[i]).trim();
    }
    return "";
  };
}

const num = (raw: string) => {
  const n = Number(settleCommas(raw.replace(/[^0-9.,-]/g, "")));
  return Number.isFinite(n) ? n : NaN;
};
const day = (raw: string) => {
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : "";
};

export function planDiscounts(text: string, existing: Iterable<string>, today = new Date().toISOString().slice(0, 10)) {
  const table = parseCsv(text);
  const lines: DiscountLine[] = [];
  const skipped: Skipped[] = [];
  if (table.length < 2) return { lines, skipped, problem: "This file has no discount rows under its headings." };
  const get = reader(table[0]);
  if (!table[0].some((h) => ["code", "discount code"].includes(norm(h)))) return { lines, skipped, problem: "This file has no Code column. Choose the discount code file your old shop downloads." };
  const have = new Set([...existing].map((c) => String(c).toUpperCase()));
  for (const row of table.slice(1, MAX_MOVE_ROWS + 1)) {
    const code = get(row, "Code", "Discount Code").replace(/\s+/g, "").toUpperCase();
    if (!code) continue;
    const skip = (why: string) => skipped.push({ name: code, why });
    if (have.has(code)) { skip("Your shop already has this code."); continue; }
    if (["disabled", "expired", "inactive"].includes(get(row, "Status").toLowerCase())) { skip("It was switched off or had ended."); continue; }
    const ends = day(get(row, "Ends At", "Expires At", "End Date"));
    if (ends && ends < today) { skip("It had ended."); continue; }
    const rawValue = get(row, "Value", "Amount", "Discount Value");
    const value = Math.abs(num(rawValue));
    const percent = /percent/i.test(get(row, "Type", "Discount Type")) || rawValue.includes("%");
    if (!(value > 0)) { skip("It has no amount. Make this one by hand in Discounts."); continue; }
    if (percent && value > 100) { skip("It takes off more than 100%."); continue; }
    const limit = Math.floor(num(get(row, "Usage Limit")));
    const min = num(get(row, "Minimum Order", "Minimum Purchase", "Minimum Spend"));
    const starts = day(get(row, "Starts At", "Start Date"));
    have.add(code);
    lines.push({
      code,
      summary: [percent ? `${value}% off` : `${value.toFixed(2)} off`, min > 0 ? `over ${min.toFixed(2)}` : "", ends ? `until ${ends}` : ""].filter(Boolean).join(", "),
      record: {
        code, type: percent ? "percentage" : "fixed", value: Math.round(value * 100) / 100, isActive: true,
        startDate: starts || null, expiryDate: ends || null,
        minOrderAmount: min > 0 ? min : null, usageLimit: limit > 0 ? limit : null,
        description: "Brought over from your old shop",
      },
    });
  }
  return { lines, skipped, problem: lines.length || skipped.length ? "" : "No discount codes were found in this file." };
}

/** Keeps a post's words and pictures; drops anything that could run in a shopper's browser. */
export function safePostHtml(html: string): string {
  const doc = new DOMParser().parseFromString(String(html ?? ""), "text/html");
  doc.querySelectorAll("script,style,iframe,object,embed,form,input,button,meta,link,base,svg,math").forEach((el) => el.remove());
  doc.body.querySelectorAll("*").forEach((el) => {
    for (const a of [...el.attributes]) {
      const name = a.name.toLowerCase();
      if (name.startsWith("on") || name === "style" || name === "srcdoc") el.removeAttribute(a.name);
      else if (["href", "src", "action", "formaction", "xlink:href"].includes(name) && !/^(https?:|mailto:|tel:|\/|#)/i.test(a.value.trim())) el.removeAttribute(a.name);
    }
  });
  return doc.body.innerHTML.trim();
}

const plain = (html: string) => (new DOMParser().parseFromString(String(html ?? ""), "text/html").body.textContent || "").replace(/\s+/g, " ").trim();

type Raw = { title: string; slug?: string; body: string; excerpt?: string; cover?: string; tags?: string[]; date?: string };

/** Reads a blog download: a JSON export, an RSS or Atom feed, or a spreadsheet with Title and Body columns. */
function rawPosts(text: string): Raw[] | null {
  const trimmed = text.replace(/^﻿/, "").trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const data = JSON.parse(trimmed);
      const list = Array.isArray(data) ? data : data?.db?.[0]?.data?.posts || data?.posts;
      if (!Array.isArray(list)) return null;
      return list.map((p: any) => ({
        title: String(p?.title ?? ""), slug: String(p?.slug ?? ""), body: String(p?.html || p?.body || p?.plaintext || ""),
        excerpt: String(p?.custom_excerpt || p?.excerpt || ""), cover: String(p?.feature_image || p?.coverImage || ""),
        tags: Array.isArray(p?.tags) ? p.tags.map((t: any) => (typeof t === "string" ? t : t?.name)).filter(Boolean) : [],
        date: String(p?.published_at || p?.publishedAt || p?.created_at || ""),
      }));
    } catch { return null; }
  }
  if (trimmed.startsWith("<")) {
    const xml = new DOMParser().parseFromString(trimmed, "application/xml");
    if (xml.getElementsByTagName("parsererror").length) return null;
    const items = [...xml.getElementsByTagName("item"), ...xml.getElementsByTagName("entry")];
    if (!items.length) return null;
    return items.map((item) => {
      const first = (...tags: string[]) => { for (const t of tags) { const el = item.getElementsByTagName(t)[0]; if (el?.textContent?.trim()) return el.textContent.trim(); } return ""; };
      return {
        title: first("title"), body: first("content:encoded", "content", "description", "summary"),
        date: first("pubDate", "published", "updated"),
        cover: item.getElementsByTagName("enclosure")[0]?.getAttribute("url") || "",
        tags: [...item.getElementsByTagName("category")].map((c) => c.textContent?.trim() || c.getAttribute("term") || "").filter(Boolean),
      };
    });
  }
  const table = parseCsv(trimmed);
  if (table.length < 2 || !table[0].some((h) => norm(h) === "title")) return null;
  const get = reader(table[0]);
  return table.slice(1).map((r) => ({
    title: get(r, "Title"), slug: get(r, "Slug", "Handle"), body: get(r, "Body", "Body HTML", "Content", "HTML"),
    excerpt: get(r, "Excerpt", "Summary"), cover: get(r, "Cover Image", "Image", "Image Src"),
    tags: get(r, "Tags").split(",").map((t) => t.trim()).filter(Boolean), date: get(r, "Published At", "Date"),
  }));
}

export function planPosts(text: string, existing: Iterable<string>) {
  const lines: PostLine[] = [];
  const skipped: Skipped[] = [];
  const raw = rawPosts(text);
  if (!raw) return { lines, skipped, problem: "This file couldn't be read as blog posts. Use your old shop's blog export (JSON, feed or CSV with Title and Body)." };
  const have = new Set(existing);
  for (const p of raw.slice(0, MAX_MOVE_ROWS)) {
    const title = plain(p.title).slice(0, 200);
    if (!title) continue;
    const slug = postSlug(p.slug || title);
    if (have.has(slug)) { skipped.push({ name: title, why: "Your shop already has a post at this address." }); continue; }
    have.add(slug);
    lines.push({
      title, slug,
      data: {
        title, slug, body: safePostHtml(p.body).slice(0, 200_000), excerpt: plain(p.excerpt || "").slice(0, 500),
        ...(p.cover && /^https:\/\//i.test(p.cover) ? { coverImage: p.cover } : {}),
        tags: p.tags || [], status: "draft", publishedAt: p.date || "",
      },
    });
  }
  return { lines, skipped, problem: lines.length || skipped.length ? "" : "No blog posts were found in this file." };
}
