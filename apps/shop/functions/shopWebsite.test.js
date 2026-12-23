import { describe, expect, it, vi } from "vitest";
import shopWebsite from "./shopWebsite.js";
import { cleanRequest } from "../../../services/helper/request.js";

const { buildSite, readSite, decideSite, MAX_FACTS } = shopWebsite;
const said = (value) => ({ candidates: [{ content: { parts: [{ text: typeof value === "string" ? value : JSON.stringify(value) }] } }] });
const answer = (over = {}) => ({ about: "website", page: "", colours: { name: "", page: "", words: "", accent: "", band: "" }, letters: "", edits: [], publish: "", say: "", ...over });

describe("changing the website by chatting: the server's part", () => {
  it("asks in the shape the platform's helper takes, with the owner's words last", () => {
    const request = buildSite("Make it warmer", "PAGE FACTS", [{ asked: "Hello", got: "Hi" }]);
    const text = request.contents[0].parts[0].text;
    expect(text.startsWith("PAGE FACTS")).toBe(true);
    expect(text.endsWith('The owner says: "Make it warmer"')).toBe(true);
    expect(cleanRequest(request).body.generationConfig.responseSchema).toBeTruthy();
  });

  it("cuts facts that are too long rather than sending them all", () => {
    expect(buildSite("x", "a".repeat(MAX_FACTS * 2)).contents[0].parts[0].text.length).toBeLessThan(MAX_FACTS + 100);
  });

  it("reads colours only when all three are real, and falls back to the accent for the band", () => {
    expect(readSite(said(answer({ colours: { name: "Warm", page: "#f8e9d6", words: "#2a1a12", accent: "#a4482c", band: "" } }))).colours).toEqual({ name: "Warm", page: "#f8e9d6", words: "#2a1a12", accent: "#a4482c", band: "#a4482c" });
    expect(readSite(said(answer({ colours: { name: "Warm", page: "cream", words: "#2a1a12", accent: "#a4482c", band: "" } }))).colours).toBeNull();
  });

  it("drops verbs it doesn't know and publishes only on a plain yes", () => {
    const read = readSite(said(answer({ publish: "maybe", edits: [{ do: "delete everything" }, { do: "hide", part: "s1" }] })));
    expect(read.edits).toEqual([{ do: "hide", part: "s1", place: "", value: "", items: [], words: [] }]);
    expect(read.publish).toBe(false);
  });

  it("carries nothing along when the ask is about something else", () => {
    expect(readSite(said(answer({ about: "other", edits: [{ do: "hide", part: "s1" }], publish: "yes" })))).toEqual({ about: "other" });
  });

  it("asks the backup once when the answer can't be read, and says so plainly when neither can", async () => {
    const ask = vi.fn().mockResolvedValueOnce({ ok: true, data: said("sorry") }).mockResolvedValueOnce({ ok: true, data: said("```json\n" + JSON.stringify(answer({ say: "Done." })) + "\n```") });
    expect((await decideSite({ ask, words: "x", facts: "y" })).site.say).toBe("Done.");
    expect(ask.mock.calls[1][1]).toEqual({ second: true });
    const never = vi.fn().mockResolvedValue({ ok: true, data: said("no") });
    expect((await decideSite({ ask: never, words: "x", facts: "y" })).failed.message).toMatch(/another way/);
    expect(never).toHaveBeenCalledTimes(2);
  });

  it("passes on why the helper could not answer", async () => {
    expect((await decideSite({ ask: async () => ({ ok: false, code: "limit", message: "Used up" }), words: "x", facts: "y" })).failed).toMatchObject({ code: "limit" });
  });
});
