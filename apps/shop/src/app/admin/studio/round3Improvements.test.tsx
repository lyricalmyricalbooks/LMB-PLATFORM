// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SectionFieldEditor } from "../ThemeEditorExtensions";

const mockApi = vi.hoisted(() => ({
  getPosts: vi.fn().mockResolvedValue([]),
  createPost: vi.fn(),
  updatePost: vi.fn(),
  deletePost: vi.fn(),
  getCategoryBooks: vi.fn().mockResolvedValue([]),
  updateCategoryBooks: vi.fn().mockResolvedValue([]),
}));

vi.mock("../api", () => ({ adminApi: mockApi }));
vi.mock("../shopHelper", () => ({ useAiWriter: () => false }));
vi.mock("./PageBodyEditor", () => ({
  PageBodyEditor: ({ value, onChange }: { value: string; onChange: (v: string) => void }) =>
    h("textarea", {
      "aria-label": "Post body",
      value,
      onChange: (e: Event) => onChange((e.target as HTMLTextAreaElement).value),
    }),
}));

import { announcementStatus, StudioAnnouncements } from "./StudioAnnouncements";
import { StudioCategories } from "./StudioCategories";
import { StudioHistory, type ThemeVersion } from "./StudioHistory";
import { StudioJournal } from "./StudioJournal";
import { StudioSearchInput } from "./StudioSearchInput";
import {
  clearJournalDraft,
  hasJournalDraftContent,
  journalDraftComparable,
  journalDraftKey,
  readJournalDraft,
  writeJournalDraft,
} from "./journalDesk";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
const mount = async (node: any) => {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => { root!.render(node); });
  return host;
};

function setInputValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

beforeEach(() => {
  window.localStorage.clear();
  mockApi.getPosts.mockResolvedValue([]);
  mockApi.getCategoryBooks.mockResolvedValue([]);
});

afterEach(async () => {
  vi.useRealTimers();
  await act(async () => { root?.unmount(); });
  root = null;
  document.body.innerHTML = "";
  vi.clearAllMocks();
});

describe("Round 3 Studio improvements", () => {
  it("renders rule-of-thirds overlay and live Phone, Square, and Wide crop previews in ImageStyleControls", async () => {
    const host = await mount(h(SectionFieldEditor, {
      field: { key: "hero", label: "Hero photo", kind: "image" },
      value: "https://example.com/hero.jpg",
      settings: {
        hero__focalX: 25,
        hero__focalY: 75,
        hero__fit: "contain",
        hero__filter: "darken",
        hero__zoom: 150,
        hero__overlayColor: "#112233",
        hero__overlayOpacity: 0.4,
      },
      onChange: vi.fn(),
      onPatch: vi.fn(),
    }));
    const toggle = host.querySelector(".studio-image-style-toggle") as HTMLButtonElement;
    await act(async () => { toggle.click(); });

    expect(host.querySelector(".studio-focal-pad .studio-focal-grid")).toBeTruthy();
    const previews = host.querySelector(".studio-crop-previews");
    expect(previews?.getAttribute("aria-label")).toBe("Crop previews");

    const tiles = [...host.querySelectorAll(".studio-crop-tile")];
    expect(tiles.map(t => t.getAttribute("data-ratio"))).toEqual(["phone", "square", "wide"]);
    expect(tiles.map(t => t.querySelector("figcaption")?.textContent)).toEqual(["Phone", "Square", "Wide"]);

    const img = tiles[0].querySelector("img") as HTMLImageElement;
    expect(img.style.objectFit).toBe("contain");
    expect(img.style.objectPosition).toBe("25% 75%");
    expect(img.style.filter).toBe("brightness(50%)");
    expect(img.style.transform).toBe("scale(1.5)");

    const overlay = tiles[0].querySelector(".studio-crop-overlay") as HTMLSpanElement;
    expect(overlay).toBeTruthy();
    expect(overlay.style.opacity).toBe("0.4");
  });

  it("supports Escape-to-clear without bubbling and accessible Clear button in StudioSearchInput", async () => {
    const onChange = vi.fn();
    const onParentKeyDown = vi.fn();
    const host = await mount(h("div", { onKeyDown: onParentKeyDown },
      h(StudioSearchInput, {
        value: "poetry",
        onChange,
        ariaLabel: "Find sections",
        placeholder: "Find sections…",
        clearLabel: "Clear sections",
      }),
    ));
    const input = host.querySelector('input[type="search"]') as HTMLInputElement;
    expect(host.querySelector("svg")).toBeTruthy();

    await act(async () => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    expect(onChange).toHaveBeenCalledWith("");
    expect(onParentKeyDown).not.toHaveBeenCalled();

    const clearBtn = host.querySelector('button[aria-label="Clear sections"]') as HTMLButtonElement;
    expect(clearBtn).toBeTruthy();
    await act(async () => { clearBtn.click(); });
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(document.activeElement).toBe(input);
  });

  it("persists, reads, compares, and clears journal local drafts safely", () => {
    expect(journalDraftKey(undefined)).toBe("lmb:studio:journal-draft:new");
    expect(journalDraftKey("post-1")).toBe("lmb:studio:journal-draft:post-1");
    expect(readJournalDraft("post-1")).toBeNull();

    writeJournalDraft("post-1", { title: "Draft Title", body: "<p>Hello</p>", tags: ["news"], status: "draft", publishedAt: "2026-12-27T10:00" });
    const loaded = readJournalDraft("post-1");
    expect(loaded?.title).toBe("Draft Title");
    expect(hasJournalDraftContent(loaded)).toBe(true);
    expect(journalDraftComparable(loaded)).not.toBe(journalDraftComparable({ title: "Saved", body: "<p>Hello</p>", tags: ["news"], status: "draft", publishedAt: "2026-12-27T10:00" }));

    clearJournalDraft("post-1");
    expect(readJournalDraft("post-1")).toBeNull();
    expect(hasJournalDraftContent({ title: " ", slug: "", excerpt: "", body: "", tags: [], status: "draft", publishedAt: "", coverImage: "", savedAt: 1 })).toBe(false);
  });

  it("offers local draft recovery, autosaves after 500ms, shows Unsaved badge, and saves with Ctrl+S", async () => {
    vi.useFakeTimers();
    const post = {
      id: "p1",
      title: "Winter readings",
      slug: "winter-readings",
      excerpt: "Join us.",
      body: "<p>Original body</p>",
      tags: ["events"],
      status: "draft" as const,
      publishedAt: "2026-12-27T15:00:00.000Z",
    };
    mockApi.getPosts.mockResolvedValue([post]);
    mockApi.updatePost.mockResolvedValue({ ...post, title: "Winter readings recovered" });
    writeJournalDraft("p1", { ...post, title: "Winter readings recovered", publishedAt: "2026-12-27T10:00" });

    const say = vi.fn();
    const host = await mount(h(StudioJournal, { say }));
    await act(async () => { await Promise.resolve(); });

    const openBtn = [...host.querySelectorAll("button")].find(b => b.textContent?.includes("Winter readings"))!;
    await act(async () => { openBtn.click(); });

    const bar = host.querySelector(".studio-recovery-bar");
    expect(bar?.textContent).toContain("We found an unsaved draft");

    const restoreBtn = [...bar!.querySelectorAll("button")].find(b => b.textContent?.includes("Restore draft")) as HTMLButtonElement;
    await act(async () => { restoreBtn.click(); });

    expect(host.querySelector(".studio-unsaved-badge")?.textContent).toBe("Unsaved");
    const titleInput = host.querySelector("input") as HTMLInputElement;
    expect(titleInput.value).toBe("Winter readings recovered");

    await act(async () => { vi.advanceTimersByTime(600); });
    expect(readJournalDraft("p1")?.title).toBe("Winter readings recovered");

    await act(async () => {
      titleInput.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true, cancelable: true }));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(mockApi.updatePost).toHaveBeenCalledTimes(1);
    expect(readJournalDraft("p1")).toBeNull();
  });

  it("computes announcement status pills outside labels and alerts on reversed dates", async () => {
    expect(announcementStatus({ id: "1", text: "" }, "2026-12-27").state).toBe("empty");
    expect(announcementStatus({ id: "2", text: "Hi", from: "2026-12-29", until: "2026-12-20" }, "2026-12-27").state).toBe("invalid");
    expect(announcementStatus({ id: "3", text: "Hi", from: "2026-12-30" }, "2026-12-27").state).toBe("scheduled");
    expect(announcementStatus({ id: "4", text: "Hi", until: "2026-12-20" }, "2026-12-27").state).toBe("ended");
    expect(announcementStatus({ id: "5", text: "Hi", from: "2026-12-20", until: "2026-12-30" }, "2026-12-27").state).toBe("active");

    const host = await mount(h(StudioAnnouncements, {
      design: {
        announcements: [
          { id: "m1", text: "Holiday shipping", from: "2026-12-30", until: "2026-12-20" },
        ],
      },
      change: vi.fn(),
    }));

    const label = host.querySelector("label")!;
    expect(label.textContent).toBe("Message 1");
    expect(host.querySelector(".studio-status-pill")?.textContent).toBe("Check dates");
    expect(host.querySelector(".studio-status-pill")?.getAttribute("data-tone")).toBe("danger");
    expect(label.contains(host.querySelector(".studio-status-pill"))).toBe(false);
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("End date must be on or after the start date");
    expect(host.querySelector(".studio-list-add")?.textContent).toContain("Add message");
  });

  it("renders Day/Night-safe Category dialogs and empty search state with Clear search", async () => {
    const design = {
      categories: [
        { id: "poetry", name: "Poetry", description: "Verse and chapbooks", showInNav: true },
        { id: "zines", name: "Zines", description: "Independent print", showInNav: true },
      ],
    };
    const host = await mount(h(StudioCategories, {
      design,
      published: design,
      onChange: vi.fn(),
      onBooksChanged: vi.fn(),
    }));
    await act(async () => { await Promise.resolve(); });

    const search = host.querySelector('input[aria-label="Find categories"]') as HTMLInputElement;
    await act(async () => { setInputValue(search, "zzz-none"); });
    expect(host.querySelector(".studio-list-empty")?.textContent).toContain("No categories match");
    const clearBtn = [...host.querySelectorAll(".studio-list-empty button")].find(b => b.textContent?.includes("Clear search")) as HTMLButtonElement;
    await act(async () => { clearBtn.click(); });
    expect(host.querySelectorAll(".studio-category-row").length).toBe(2);

    const editBtn = host.querySelector('button[aria-label="Edit Poetry"]') as HTMLButtonElement;
    await act(async () => { editBtn.click(); });
    const dialog = document.body.querySelector('[role="dialog"]')!;
    expect(dialog).toBeTruthy();
    expect(dialog.getAttribute("data-rp-appearance")).not.toBe("light");
    expect(dialog.getAttribute("data-appearance")).not.toBe("light");
  });

  it("shows searchable filter in StudioHistory when more than 3 versions exist and styles compare select", async () => {
    const base = { backgroundColor: "#ffffff" };
    const versions: ThemeVersion[] = [
      { id: "v1", kind: "published", label: "Spring launch", createdAt: "2026-04-01T12:00:00.000Z", design: base },
      { id: "v2", kind: "published", label: "Summer sale", createdAt: "2026-07-01T12:00:00.000Z", design: base },
      { id: "v3", kind: "checkpoint", label: "Before rebrand", pinned: true, createdAt: "2026-09-01T12:00:00.000Z", design: base },
      { id: "v4", kind: "draft", label: "Draft copy", createdAt: "2026-12-01T12:00:00.000Z", design: base },
    ];
    await mount(h(StudioHistory, {
      open: true,
      onClose: () => {},
      versions,
      reload: () => {},
      draft: base,
      published: base,
      normalize: d => d,
      ctx: { templates: [], sectionName: t => t },
      previewingId: null,
      onPreview: () => {},
      onRestoreAll: () => {},
      onRestoreItem: () => {},
      actions: { saveCheckpoint: vi.fn(), update: vi.fn(), remove: vi.fn() },
      askText: async () => null,
      askConfirm: async () => true,
      say: () => {},
    }));

    const search = document.body.querySelector('input[aria-label="Search versions"]') as HTMLInputElement;
    expect(search).toBeTruthy();
    await act(async () => { setInputValue(search, "rebrand"); });
    const rows = document.body.querySelectorAll("[data-version-id]");
    expect(rows.length).toBe(1);
    expect(rows[0].getAttribute("data-version-id")).toBe("v3");

    const compareBtn = [...rows[0].querySelectorAll("button")].find(b => b.textContent?.includes("Compare")) as HTMLButtonElement;
    await act(async () => { compareBtn.click(); });
    const select = document.body.querySelector(".studio-history-against select") as HTMLSelectElement;
    expect(select.className).toContain("studio-field-input");
  });
});
