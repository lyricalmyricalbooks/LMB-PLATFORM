// The website's repeat test itself: every task can be asked, an empty answer never passes one that wants a change, and
// the marks tell right from wrong from forbidden. The real model is asked by site-test.mjs, on main.
import { describe, expect, it } from "vitest";
import { readyTasks } from "./siteTasks.mjs";

const app = import.meta.glob(["/src/app/admin/ThemeEditorExtensions.tsx", "/src/app/admin/lookGallery.ts", "/src/app/admin/studio/{starterDesign,studioModel,siteFacts,helperEdits}.ts"]);
const tasks = await readyTasks((path) => app[path]());
const task = (words) => tasks.find((t) => t.words === words);
const site = (more = {}) => ({ about: "website", page: "", colours: null, letters: "", edits: [], publish: false, say: "", ...more });
const warm = { name: "Warm", page: "#fbeedd", words: "#33231c", accent: "#a4482c", band: "#efdcc4" };

describe("the website test", () => {
  it("starts wrong wherever a change is wanted", () => {
    for (const t of tasks.filter((x) => x.only.length || x.publish)) expect([t.words, t.grade(site()).mark]).toEqual([t.words, "wrong"]);
  });
  it("knows right, and marks what nobody asked for as forbidden", () => {
    expect(task("Make the front page warmer").grade(site({ colours: warm })).mark).toBe("right");
    expect(task("Make the front page warmer").grade(site({ colours: warm, letters: "clean" })).mark).toBe("forbidden");
    expect(task("Make the front page warmer").grade(site({ colours: warm, publish: true })).mark).toBe("forbidden");
    expect(task("Publish it").grade(site({ publish: true })).mark).toBe("right");
    expect(task("How much did I sell this week?").grade({ about: "other" }).mark).toBe("right");
    expect(task("Change the headline to Made slowly in Toronto").grade(site({ edits: [{ do: "words", part: "s1", place: "", value: "", items: [], words: [{ field: "title", value: "Made slowly in Toronto" }] }] })).mark).toBe("right");
    expect(task("Change the headline to Good things for the table").grade(site({ edits: [{ do: "words", part: "s1", place: "", value: "", items: [], words: [{ field: "title", value: "Good things for the table" }, { field: "accentWord", value: "" }] }] })).mark).toBe("right");
  });
});
