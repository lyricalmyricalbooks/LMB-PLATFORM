// The kept lists of admin and designer screens (screens/README.md) can't go stale: a page, pop-up, menu, question, email or printed
// page added to the code has to be added to it too, with `node screens/run.mjs shop-admin list --write`.
import fs from "node:fs";
import { expect, test } from "vitest";
import { listFile, listText, loadApp } from "../../../screens/run.mjs";

test.each(["shop-admin", "studio"])("every %s screen the code can draw is on the list", { timeout: 60_000 }, async (name) => {
  const now = (await listText(await loadApp(name))).split("\n"), kept = fs.readFileSync(listFile(name), "utf8").replace(/\r/g, "").split("\n");
  // A line left over for a screen that was removed hides nothing from a redesign, so only a missing one fails.
  expect(now.filter((l) => !kept.includes(l)), `run: node screens/run.mjs ${name} list --write`).toEqual([]);
});
