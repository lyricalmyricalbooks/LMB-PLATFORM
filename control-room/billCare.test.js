import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeClock, platformWorld, adminClaims, person } from "../walkthrough/world.js";
import { seedRoom } from "../walkthrough/seedRoom.js";

test("looking after a shop's bill: what it offers, a longer trial, free months, money back, and who may", async () => {
  const world = platformWorld({ clock: fakeClock(new Date().toISOString()) });
  await seedRoom(world);
  const admin = adminClaims(world.clock);
  const ask = (path, body, who = admin) => world.ask(who, "POST", `/api/control/bill-care${path}`, body);

  const trial = (await ask("", { shopId: "driftwood" })).body;
  assert.equal(trial.canTrial, true);
  assert.equal(trial.canMonths, true);
  const longer = await ask("/trial", { shopId: "driftwood", days: 14 });
  assert.equal(longer.status, 200, JSON.stringify(longer.body));
  assert.equal((await ask("", { shopId: "driftwood" })).body.daysLeft, trial.daysLeft + 14);
  assert.equal((await world.registry.getShop("driftwood")).billing.trialEnd, longer.body.trialEnd, "the shop's row follows");

  const paying = (await ask("", { shopId: "kestrel" })).body;
  assert.equal(paying.canTrial, false);
  assert.equal((await ask("/trial", { shopId: "kestrel", days: 7 })).status, 409);
  const months = await ask("/free-months", { shopId: "kestrel", months: 2 });
  assert.equal(months.status, 200);
  assert.equal((await ask("", { shopId: "kestrel" })).body.freeCents, paying.freeCents + months.body.cents);

  const plan = [...world.stripe.world.subscriptions.values()].find((sub) => sub.metadata.lmb_shop_id === "kestrel");
  world.stripe.addInvoice(plan.id, { total: 714 });
  const { invoices } = (await world.ask(admin, "POST", "/api/control/shop-bills", { shopId: "kestrel" })).body;
  const bill = invoices.find((i) => i.canGoBackCents > 0);
  assert.ok(bill);
  const back = await ask("/money-back", { shopId: "kestrel", invoiceId: bill.id, cents: 100 });
  assert.equal(back.status, 200, JSON.stringify(back.body));
  assert.equal(back.body.leftCents, bill.canGoBackCents - 100);
  assert.equal((await ask("/money-back", { shopId: "kestrel", invoiceId: bill.id, cents: 1e6 })).status, 400);

  for (const path of ["", "/trial", "/free-months", "/money-back", "/keep"]) {
    assert.ok([401, 403].includes((await ask(path, { shopId: "kestrel", days: 1, months: 1, invoiceId: bill.id }, person("uid-lou", "lou@example.com", "Lou"))).status), path);
    assert.equal((await ask(path, { shopId: "nobody-here", days: 1, months: 1 })).status, 404, path);
  }
  const { body } = await world.ask(admin, "POST", "/api/control/activity", {});
  assert.deepEqual((body.entries ?? body.activity ?? []).map((e) => e.what).filter((w) => ["trial-longer", "free-months-given", "money-back"].includes(w)).sort(), ["free-months-given", "money-back", "trial-longer"]);
});
