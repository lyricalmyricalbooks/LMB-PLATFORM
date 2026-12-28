// The kept list of admin screens (screens/README.md) can't go stale: a page, pop-up, menu, question, email or printed
// page added to the code has to be added to it too, with `node screens/run.mjs shop-admin list --write`.
import fs from "node:fs";
import { expect, test } from "vitest";
import { listFile, listText, loadApp } from "../../../screens/run.mjs";

test("every admin screen the code can draw is on the list", { timeout: 60_000 }, async () => {
  const now = (await listText(await loadApp("shop-admin"))).split("\n"), kept = fs.readFileSync(listFile("shop-admin"), "utf8").replace(/\r/g, "").split("\n");
  expect({ new: now.filter((l) => !kept.includes(l)), gone: kept.filter((l) => !now.includes(l)) }, "run: node screens/run.mjs shop-admin list --write").toEqual({ new: [], gone: [] });
});
