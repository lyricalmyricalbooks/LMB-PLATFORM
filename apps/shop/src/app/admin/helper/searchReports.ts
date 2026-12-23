// Two reports about Google in the chat (platform search plan, stage 2, 23 December 2026): this week's few things worth
// doing (shared/searchWeek.ts, the rules the server's weekly look uses), and "Why am I not on Google?", answered from what
// the shop and Google itself say. Neither asks the AI or changes anything. Pure.
import { searchWeek } from "../../../shared/searchWeek";
import type { SeoShop } from "../../../shared/seoPlan";
import type { SearchConsoleAnswer } from "../googleAnalytics";
import { indexStatus, type IndexPage, type Inspection } from "../googleIndex";
import { comparedText } from "../searchedWords";
import type { Report, ReportNext, ReportRow } from "./reports";

const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-CA")} ${n === 1 ? one : more}`;
const CONNECT = "settings/google";

export function searchWeekReport(shop: SeoShop, answer: SearchConsoleAnswer | null, now = new Date().toISOString()): Report {
  const google = answer?.connected && answer.report ? answer.report : null;
  const { things, check } = searchWeek(shop, google, now);
  const does = new Set(things.map((t) => t.does));
  const next: ReportNext[] = [
    ...(does.has("seo") ? [{ label: "Write the words", does: "seo" as const }] : []),
    ...(does.has("alts") ? [{ label: check.counts.photoAlt === 1 ? "Describe the photo" : "Describe the photos", does: "alts" as const }] : []),
    ...(!google ? [{ label: "Connect Google", open: CONNECT }] : []),
  ].slice(0, 2);
  const seen = google && google.totals.current.impressions > 0 ? google.totals : null;
  const answers = google?.inAnswers?.totals;
  return {
    tone: things.length ? "apricot" : "mint",
    title: things.length ? `${things.length === 1 ? "One thing" : `${things.length} things`} worth doing for Google` : "Nothing to put right for Google this week",
    intro: things.length ? "The ones that help most come first." : `${check.ready} of ${many(check.checked, "page")} ready.`,
    groups: [
      ...(things.length ? [{ heading: "Worth doing", long: true, rows: things.map((t): ReportRow => ({ title: t.title, detail: t.why, ...(t.open ? { open: t.open } : {}) })) }] : []),
      ...(seen ? [{ heading: "Last four weeks", rows: [
        { title: "Opened from Google", detail: comparedText(seen.current, seen.previous, "the four weeks before") || undefined, figure: seen.current.clicks.toLocaleString("en-CA") },
        { title: "Seen on Google", figure: seen.current.impressions.toLocaleString("en-CA") },
        ...(answers ? [{ title: "Shown in Google's AI answers", detail: answers.clicks ? `Opened ${many(answers.clicks, "time")} from there` : undefined, figure: answers.impressions.toLocaleString("en-CA") }] : []),
      ] }] : []),
    ],
    ...(next.length ? { next } : {}),
  };
}

export type WhyNot = { /** The "under construction" page is up. */ closed: boolean; answer: SearchConsoleAnswer | null; pages: IndexPage[]; /** Live products the owner hid from search engines. */ hidden: { id: string; title: string }[] };

/** The first thing standing in the way stands large; everything checked is listed under it. */
export function whyNotReport({ closed, answer, pages, hidden }: WhyNot): Report {
  const hiddenRow: ReportRow[] = hidden.length ? [{ title: hidden.length === 1 ? `${hidden[0].title} is hidden from search engines` : `${many(hidden.length, "product")} hidden from search engines`, detail: "That was chosen on the product itself. Switch it off there to let Google in.", open: hidden.length === 1 ? `products/${hidden[0].id}` : "searchCheck" }] : [];
  if (closed) return { tone: "apricot", title: "Your shop isn't open yet", intro: "Google only lists shops people can visit. Open your shop, and it can start looking within days.", groups: hiddenRow.length ? [{ rows: hiddenRow }] : [] };
  if (!answer?.connected) {
    const busy = answer && ["quota", "unavailable", "bad_request"].includes(answer.code || "");
    return {
      tone: "sky", title: busy ? "Google can't answer just now" : "I can't see what Google sees yet",
      intro: busy ? "Ask me again in a few minutes." : "Connect Google once and I can check each page for you. It also tells Google about your shop.",
      groups: [{ heading: "What usually keeps a shop off Google", rows: [
        { title: "It is new", detail: "Google often takes a few weeks to list a new shop." },
        { title: "Nothing links to it", detail: "Add your shop's address to your social profiles, and ask people who stock you to link to it." },
        ...hiddenRow,
      ] }],
      ...(busy ? {} : { next: [{ label: "Connect Google", open: CONNECT }] }),
    };
  }
  const by = new Map((answer.results || []).map((r) => [r.url, r]));
  const checked = pages.filter((p) => by.has(p.url) && !by.get(p.url)!.error);
  if (!checked.length) return { tone: "sky", title: "Google couldn't check your pages just now", intro: answer.error && answer.code !== "outside_site" ? "Ask me again in a few minutes." : "Your Google connection is for another web address. Connect it again so it matches your shop.", groups: hiddenRow.length ? [{ rows: hiddenRow }] : [], ...(answer.code === "outside_site" ? { next: [{ label: "Open Google", open: CONNECT }] } : {}) };
  const on = checked.filter((p) => ["PASS", "PARTIAL"].includes(by.get(p.url)!.verdict));
  const off = checked.filter((p) => !on.includes(p));
  const home = off.find((p) => p.id === "_home");
  const row = (p: IndexPage): ReportRow => ({ title: p.title, detail: why(by.get(p.url)!), ...(p.id === "_home" ? {} : { open: `products/${p.id}` }) });
  return {
    tone: home || off.length > on.length ? "apricot" : "mint",
    title: !off.length ? "You are on Google" : home ? "Your home page isn't on Google yet" : `${on.length} of the ${checked.length} pages I checked are on Google`,
    intro: !off.length ? `All ${checked.length === 1 ? "of it" : `${checked.length} pages I checked`} can come up in a search. If you can't find yourself, search for your shop's name with your town.` : "New pages often wait a few weeks. Good words and photos, and links from other sites, bring Google sooner.",
    groups: [...(off.length ? [{ heading: "Not there yet", rows: [...off.slice(0, 6).map(row), ...(off.length > 6 ? [{ title: `And ${off.length - 6} more` }] : [])] }] : []), ...(hiddenRow.length ? [{ heading: "Hidden on purpose", rows: hiddenRow }] : [])],
    next: [{ label: off.length ? "Get found on Google" : "Better words for Google", does: "seo" }],
  };
}

/** Google's own reason in plain words. */
function why(result: Inspection): string {
  const said = String(result.coverageState || "").toLowerCase();
  if (said.includes("unknown to google")) return "Google hasn't come across it yet.";
  if (said.includes("discovered")) return "Google knows about it and hasn't visited yet.";
  if (said.includes("crawled")) return "Google visited and hasn't listed it. More words of your own about it can help.";
  if (said.includes("duplicate") || said.includes("alternate")) return "Google sees it as a copy of another page and shows that one.";
  if (said.includes("noindex")) return "It asks search engines to stay away.";
  if (said.includes("not found") || said.includes("404")) return "Google found nothing at its address the last time it looked.";
  if (said.includes("redirect")) return "Its address sends people to another page.";
  return `${indexStatus(result).label}.`;
}
