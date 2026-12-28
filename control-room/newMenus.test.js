// The new lists and menus in the control room (ui/newMenus.js) follow the "New lists and calendars" switch.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { newMenus, pictureOf } from "./ui/newMenus.js";

function room(kept = {}) {
  const heard = {}, made = [];
  const node = () => ({ hidden: false, dataset: {}, kids: [], addEventListener(t, f) { this[`on${t}`] = f; }, append(k) { this.kids.push(k); }, contains(x) { return x === this || this.kids.includes(x); }, focus() { this.focused = true; } });
  const doc = { addEventListener: (t, f) => { heard[t] = f; }, createElement: () => { const n = node(); made.push(n); return n; } };
  const root = { ...node(), ownerDocument: doc }, panel = { ...node(), hidden: true }, button = node();
  button.click = () => { panel.hidden = !panel.hidden; };
  const calls = [];
  const wear = newMenus({ root, button, panel, onClear: () => calls.push("clear"), start: () => { calls.push("start"); return () => calls.push("stop"); }, kept: { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } } });
  return { wear, root, panel, button, calls, heard, clear: made[0], kept };
}
const view = (scope, except = {}) => ({ features: [{ id: "newmenus", scope, except }] });

test("on with the switch, off with it, and never twice", () => {
  const r = room();
  assert.deepEqual([r.calls, r.root.dataset], [[], {}]);
  r.wear(view("off")); r.wear({ features: [] });
  assert.deepEqual(r.calls, []);
  r.wear(view("test")); r.wear(view("all"));
  assert.deepEqual([r.calls, r.root.dataset, r.clear.hidden], [["start"], { newMenus: "" }, false]);
  r.wear(view("off"));
  assert.deepEqual([r.calls, r.root.dataset, r.clear.hidden], [["start", "stop"], {}, true]);
  r.wear(view("off", { "test-goods": true }));
  assert.equal(r.calls.at(-1), "start", "one shop is enough");
  assert.deepEqual(room(r.kept).calls, ["start"], "the next visit wears it at once");
});

test("Filters goes away on Escape or a press elsewhere, only with the new look", () => {
  const r = room(), press = (target) => r.heard.mousedown({ target: Object.assign(target, { closest: () => null }) });
  r.panel.hidden = false; press({});
  assert.equal(r.panel.hidden, false, "as it was while off");
  r.wear(view("all"));
  press(r.clear); assert.equal(r.panel.hidden, false, "a press inside keeps it");
  press({}); assert.equal(r.panel.hidden, true);
  r.panel.hidden = false; let stopped = false;
  r.heard.keydown({ key: "Escape", stopPropagation: () => { stopped = true; } });
  assert.deepEqual([r.panel.hidden, stopped, r.button.focused], [true, true, true]);
});

test("every choice in a menu gets a picture that suits its words", () => {
  assert.deepEqual(["Download the list", "Check new shops can be made", "Remind me on a day…", "Open the shop’s page", "Add a note", "Sign out", "Where is my payout?"].map(pictureOf), ["file", "check", "bell", "shop", "pencil", "back", "chat"]);
});

test("its styles only apply with the switch, and name no colour of their own", () => {
  const css = readFileSync(new URL("./newMenus.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const rule of css.replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, "").match(/[^{}]+(?=\{)/g)) if (!rule.trim().startsWith("@")) for (const part of rule.split(/,(?![^(]*\))/)) assert.match(part, /\[data-new-menus\]/);
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b(?![^{]*\{)|rgba?\(/i);
});
