import { describe, expect, it } from "vitest";
import { searchSample } from "../../../adminFixture/searchSample";
import { linksReport, postIdeasReport, searchWeekReport, whyNotReport } from "./searchReports";
import { reportFor } from "./chat";

const NOW = "2026-12-23T12:00:00Z";
const shopOf = (ready: boolean) => { const s = searchSample(ready); return { books: s.books, pages: s.pages, settings: s.settings, places: { collections: s.settings.collections, services: s.services, events: s.events } }; };
const totals = { current: { clicks: 148, impressions: 4120, ctr: 3.6, position: 8 }, previous: { clicks: 117, impressions: 3300, ctr: 3.5, position: 9 } };

describe("this week for Google", () => {
  it("shows at most five things, the home page's starting words first, and what the helper can do", () => {
    const report = searchWeekReport(shopOf(false), { connected: true, report: { totals, queries: [], pages: [], inAnswers: { totals: { clicks: 3, impressions: 90 }, pages: [] } } }, NOW);
    expect(report.groups[0].rows.length).toBeLessThanOrEqual(5);
    expect(report.groups[0].rows[0].title).toContain("home page");
    expect(report.next?.map((n) => n.label)).toContain("Write the words");
    expect(report.groups[1].rows.map((r) => r.figure)).toEqual(["148", "4,120", "90"]);
  });
  it("is calm when nothing needs doing, and offers Google when it isn't connected", () => {
    const report = searchWeekReport(shopOf(true), { connected: false }, NOW);
    expect(report.title).toBe("Nothing to put right for Google this week");
    expect(report.next).toEqual([{ label: "Connect Google", open: "settings/google" }]);
  });
});

describe("why am I not on Google?", () => {
  const pages = [{ id: "_home", title: "Home page", url: "https://a.example/" }, { id: "m", title: "Mug", url: "https://a.example/books/mug" }];
  const base = { closed: false, pages, hidden: [], answer: null };
  it("names the first thing in the way", () => {
    expect(whyNotReport({ ...base, closed: true }).title).toBe("Your shop isn't open yet");
    expect(whyNotReport(base).next).toEqual([{ label: "Connect Google", open: "settings/google" }]);
    expect(whyNotReport({ ...base, answer: { connected: false, code: "quota" } }).title).toBe("Google can't answer just now");
  });
  it("gives Google's reason for each page in plain words", () => {
    const report = whyNotReport({ ...base, answer: { connected: true, results: [{ url: pages[0].url, verdict: "PASS" }, { url: pages[1].url, verdict: "NEUTRAL", coverageState: "URL is unknown to Google" }] } });
    expect(report.title).toBe("1 of the 2 pages I checked are on Google");
    expect(report.groups[0].rows).toEqual([{ title: "Mug", detail: "Google hasn't come across it yet.", open: "products/m" }]);
  });
  it("hears the question however it is put, and leaves other Google questions alone", () => {
    for (const said of ["Why am I not on Google?", "why can't people find me on google", "Is my shop on Google?", "Why isn't my shop showing up on Google?"]) expect(reportFor(said)).toBe("whyNot");
    for (const said of ["Why do I pay for Google?", "Is my calendar on Google?", "How do I connect Google?"]) expect(reportFor(said)).toBeNull();
  });
});

describe("addresses that lead nowhere, and what to write about", () => {
  const lost = { path: "/books/bowl", times: 14, last: NOW, from: "blog.example" };
  it("offers one button for the ones it can place, and leaves the rest to the owner", () => {
    const report = linksReport([{ ...lost, to: "/books/bowls", name: "Bowls" }, { path: "/gone", times: 2, last: NOW, from: "own" }]);
    expect(report.groups.map((g) => g.rows[0].detail)).toEqual(["14 times in four weeks, from blog.example. Closest page: Bowls.", "2 times in four weeks, from a link on your own website. Nothing in your shop is like it. Tell me where it should go."]);
    expect(report.next).toEqual([{ label: "Send it to the right page", does: "forward" }]);
    expect(linksReport([lost]).next).toBeUndefined();
    expect(linksReport([]).title).toBe("No links lead nowhere");
  });
  it("starts from searches with Google, and from the shop's own things without", () => {
    const query = { key: "how to care for stoneware", clicks: 0, impressions: 210, ctr: 0, position: 9 };
    const asked = postIdeasReport(shopOf(true), { connected: true, report: { totals, queries: [query], pages: [], inAnswers: null } } as any);
    expect(asked.groups[0].rows[0]).toMatchObject({ title: "“how to care for stoneware”", askLabel: "Draft it" });
    expect(asked.next).toBeUndefined();
    const own = postIdeasReport(shopOf(true), { connected: false });
    expect(own.title).toBe("Ideas from what you sell");
    expect(own.next).toEqual([{ label: "Connect Google", open: "settings/google" }]);
  });
  it("hears each question, and leaves a request to the AI alone", () => {
    expect(["Which links lead nowhere?", "find broken links", "What should I write about?", "blog ideas", "Give me ideas for blog posts", "Write introductions for my collections"].map(reportFor)).toEqual(["links", "links", "ideas", "ideas", "ideas", "intros"]);
    for (const said of ["Give me ideas", "Write a blog post about bowls", "Send /old to /new", "What should I write in my newsletter?"]) expect(reportFor(said)).toBeNull();
  });
});
