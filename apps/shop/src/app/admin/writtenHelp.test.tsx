// @vitest-environment jsdom
// Help pages written in Colophon's control room, in this shop's Help: found by the words owners used, added under our own
// answer, and what was looked for and not found said once, never with a person in it.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { articlesFor } from "@help/articles.js";
import { answersForPage, helpList, type HelpEntry } from "./helpAnswers";
import { goesTo, withWritten, type WrittenPage } from "./writtenHelp";
import { appsApi } from "./appActivity";
import { HelpPage } from "./HelpPage";
import { HelpAnswer } from "./helper/HelpAnswer";

const ours = articlesFor("both", "books") as HelpEntry[];
const pages: WrittenPage[] = [
  { id: "page-a", about: null, question: "Can someone make it look like a present?", answer: ["Yes."], steps: ["Open Products. Press Add."], also: "gift wrap", open: { page: "orders", words: "Orders" } },
  { id: "page-b", about: "own-address", question: "x", answer: ["It can take a day."], open: { page: "settings/general", words: "Your shop" } },
];

describe("written help", () => {
  it("is found by what owners typed, sits with its page, and leaves our own words alone", () => {
    const list = withWritten(ours, pages);
    expect(helpList(list, { text: "gift wrapping", topic: "All" }).items[0].id).toBe("page-a");
    expect(answersForPage(list, "orders", { combined: true }).some((a) => a.id === "page-a")).toBe(true);
    const was = ours.find((a) => a.id === "own-address")!;
    const now = list.find((a) => a.id === "own-address")!;
    expect(now.answer).toEqual(was.answer);
    expect(now.more?.answer).toEqual(["It can take a day."]);
    expect(goesTo(now, { combined: true })).toEqual({ page: "settings/general", label: "Your shop" });
    expect(goesTo({ id: "z", topic: "", question: "", answer: [], open: { url: "https://example.com/", words: "" } }, { combined: true })?.url).toBe("https://example.com/");
    expect(withWritten(ours, [])).toBe(ours);
  });
});

describe("the Help page", () => {
  beforeEach(() => {
    vi.spyOn(appsApi, "helpPages").mockResolvedValue(pages);
    vi.spyOn(appsApi, "helpLooked").mockResolvedValue();
    vi.spyOn(appsApi, "helpVoted").mockResolvedValue();
  });
  let root: Root | null = null;
  const host = document.createElement("div");
  afterEach(async () => { await act(async () => root?.unmount()); host.remove(); vi.restoreAllMocks(); });
  const box = () => host.querySelector<HTMLInputElement>(".rp-help-box input")!;
  const type = (text: string) => act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(box(), text);
    box().dispatchEvent(new Event("input", { bubbles: true }));
  });
  const enter = () => act(async () => { box().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });

  it("says once what wasn't found, never a person, and passes on a No", async () => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    document.body.append(host);
    root = createRoot(host);
    await act(async () => root!.render(<HelpPage combined sells="books" askUrl={null} onGuide={() => {}} onOpen={() => {}} />));
    await type("gift wrap");
    expect(host.textContent).toContain("Can someone make it look like a present?");
    await type("zzqx blorp"); await enter(); await enter();
    await type("mo@reader.example"); await enter();
    expect(vi.mocked(appsApi.helpLooked).mock.calls).toEqual([["zzqx blorp"]]);
    await type("gift wrap"); await enter();
    await act(async () => [...host.querySelectorAll("button")].find((b) => b.textContent === "No")!.click());
    expect(appsApi.helpVoted).toHaveBeenCalledWith("page-a", false);
  });

  it("shows what was added, and its button, in the helper's answer too", async () => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    document.body.append(host);
    root = createRoot(host);
    const onOpen = vi.fn();
    const entry = withWritten(ours, pages).find((a) => a.id === "own-address")!;
    await act(async () => root!.render(<HelpAnswer entry={entry} help={{ combined: true, sells: "books", kind: "products", askUrl: null, onOpen }} busy={false} onStart={() => {}} onElse={() => {}} />));
    expect(host.textContent).toContain("It can take a day.");
    await act(async () => [...host.querySelectorAll("button")].find((b) => b.textContent === "Go to Your shop")!.click());
    expect(onOpen).toHaveBeenCalledWith("settings/general");
  });
});
