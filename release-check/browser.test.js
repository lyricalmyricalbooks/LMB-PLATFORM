import { test } from "node:test";
import assert from "node:assert/strict";
import { TIME_LABEL } from "./browser.js";

test("the booking check finds a time button in every English clock, Canadian a.m./p.m. included", () => {
  for (const label of ["10:00 AM", "2:30 pm", "14:30", " 9:15 ", "10:00 a.m.", "5:30 p.m.", "5:30 p.m"]) assert.match(label, TIME_LABEL, label);
  for (const label of ["Continue", "15 min", "10:00 AM – 11:00 AM", "Morning", "Dec 10"]) assert.doesNotMatch(label, TIME_LABEL, label);
});
