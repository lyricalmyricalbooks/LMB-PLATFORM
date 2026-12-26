// @vitest-environment jsdom
// Settings › Backups: the rows' words, the one list as the mockup shows it, Back up now, and the stock counts file.
import { createRoot } from "react-dom/client";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: null }, db: {} }));
vi.mock("react-hot-toast", () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const { backupMarks, folderRow, nightlyRow, whenWords } = await import("./backups");
const { nightlyBackupApi } = await import("../BackupsExportCard");
const { BackupsPage, stockCountsFile } = await import("./BackupsPage");
const { copiesIO } = await import("./stockroomCopies");

const at = (d: string) => new Date(d).getTime();

describe("backup row words", () => {
  it("says when, in the press's own words", () => {
    const now = at("2026-11-11T12:00:00-05:00");
    expect(whenWords("2026-11-11T03:17:00-05:00", now)).toMatch(/^Last night, /);
    expect(whenWords("2026-11-11T10:42:00-05:00", now)).toMatch(/^Today, /);
    expect(whenWords("2026-11-10T22:05:00-05:00", now)).toMatch(/^Last night, /);
    expect(whenWords("2026-11-10T14:05:00-05:00", now)).toMatch(/^Yesterday, /);
    expect(whenWords("2026-11-02T03:17:00-05:00", now)).not.toMatch(/night|Today|Yesterday/);
    expect(whenWords("", now)).toBe("");
  });

  it("names the nightly row by its last good backup, or says when the first one runs", () => {
    const now = at("2026-11-11T12:00:00-05:00");
    expect(nightlyRow({ lastSuccessAt: "2026-11-11T03:17:00-05:00" }, now)).toMatchObject({ sub: "Every night · kept 30 days" });
    expect(nightlyRow(null, now)).toEqual({ name: "Every night", sub: "The first one runs tonight" });
    // In the shared system the downloadable copy is weekly, and Colophon's own copy covers every night.
    expect(nightlyRow({ lastSuccessAt: "2026-11-11T03:17:00-05:00" }, now, true).sub).toBe("Every week · kept 30 days · Colophon also backs up every night");
    expect(nightlyRow(null, now, true)).toEqual({ name: "Every week", sub: "The first one runs tonight" });
  });

  it("tells the folder row's state", () => {
    expect(folderRow({ lastAt: null, folder: null }, false).label).toBe("Not here");
    expect(folderRow({ lastAt: null, folder: null }, true).label).toBe("Off");
    const on = folderRow({ lastAt: "2026-11-11T09:00:00-05:00", folder: "Shop backups" }, true, at("2026-11-11T12:00:00-05:00"));
    expect(on.label).toBe("On");
    expect(on.sub).toMatch(/^Shop backups · last copy today, /);
  });
});

describe("the marks on the backup tile", () => {
  const now = new Date("2027-01-02T15:00:00Z");
  const day = (d: string, complete: boolean | null = true) => ({ day: d, createdAt: `${d}T08:17:00Z`, documents: 10, complete, downloadable: true, hasExport: false });
  it("shows the last 14 days across New Year, with the ones that didn't finish", () => {
    const marks = backupMarks([day("2027-01-02"), day("2027-01-01", false), day("2026-12-31")], false, now);
    expect(marks).toHaveLength(14);
    expect(marks.slice(-4).map((m) => m.state)).toEqual(["none", "ok", "bad", "ok"]);
    expect(backupMarks(null, false, now)).toEqual([]);
  });
  it("shows weeks in the shared system, so a weekly copy never looks like missed nights", () => {
    const marks = backupMarks([day("2026-12-28"), day("2026-12-21"), day("2026-12-14")], true, now);
    expect(marks.map((m) => m.state)).toEqual(["none", "none", "ok", "ok", "ok"]);
  });
});

describe("Settings › Backups", () => {
  let el: HTMLDivElement | null = null;
  let root: ReturnType<typeof createRoot> | null = null;
  afterEach(() => { act(() => root?.unmount()); el?.remove(); });

  it("shows the one list of copies and backs up now", async () => {
    nightlyBackupApi.status = vi.fn(async () => ({ ok: true, lastSuccessAt: new Date().toISOString(), lastAttemptAt: new Date().toISOString() }));
    nightlyBackupApi.list = vi.fn(async () => ({ backups: [] }));
    nightlyBackupApi.backupNow = vi.fn(async () => ({ ok: true }));
    copiesIO.list = vi.fn(async () => [{ id: "sb-1", dayKey: "", type: "auto" as const, createdAt: Date.now(), bookCount: 3 }]);
    el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el);
    await act(async () => { root!.render(<BackupsPage />); });
    const text = el.textContent || "";
    expect([...el.querySelectorAll("h2")].map((h) => h.textContent)).toEqual(["Your shop is backed up", "Records kept safe", "On this computer", "Your copies"]);
    for (const line of ["Every night · kept 30 days", "Stockroom copies", "1 kept", "Download all your data", "Everything in one zip, or choose the parts", "See every backup", "Spreadsheets"]) expect(text).toContain(line);
    const now = [...el.querySelectorAll("button")].find((b) => b.textContent === "Back up now")!;
    await act(async () => { now.click(); });
    expect(nightlyBackupApi.backupNow).toHaveBeenCalledTimes(1);
    expect(nightlyBackupApi.status).toHaveBeenCalledTimes(2);
  });

  it("makes the stock counts file from real books only, and nothing when there are none", async () => {
    const load = async () => ({ books: [{ id: "salt", title: "Salt Almanac" }, { id: "test-book", title: "Test", isTest: true }], states: { salt: { inv: 4 }, "test-book": { inv: 2 } }, taxCenter: null });
    const file = await stockCountsFile(load);
    expect(file?.[0]).toMatch(/^stock-counts-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(file?.[1]).toContain("Salt Almanac");
    expect(file?.[1]).not.toContain("Test");
    expect(await stockCountsFile(async () => ({ books: [], states: {}, taxCenter: null }))).toBeNull();
  });
});
