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

test("ending a plan: at the end of the paid time or today, once, with the shop closed the way its owner would", async () => {
  const world = platformWorld({ clock: fakeClock(new Date().toISOString()) });
  await seedRoom(world);
  const admin = adminClaims(world.clock);
  const ask = (path, body, who = admin) => world.ask(who, "POST", `/api/control/bill-care${path}`, body);
  const before = (await ask("", { shopId: "kestrel" })).body;
  assert.deepEqual([before.canEnd, before.canEndToday, before.closedByUs], [true, true, false]);
  assert.equal((await ask("/end", { shopId: "kestrel", when: "sometime" })).status, 400);

  const set = await ask("/end", { shopId: "kestrel" });
  assert.equal(set.status, 200, JSON.stringify(set.body));
  assert.equal(set.body.endsAt, before.paidUntil);
  const mail = world.email.list().filter((m) => m.kind === "subscription-cancelled").at(-1);
  assert.equal(mail.data.byUs, true, "the email doesn't say its owner cancelled");
  const after = (await ask("", { shopId: "kestrel" })).body;
  assert.deepEqual([after.canEnd, after.canEndToday, after.canKeep, after.endsByUs], [false, true, true, true]);
  assert.equal((await ask("/end", { shopId: "kestrel" })).status, 409);
  assert.equal((await ask("/keep", { shopId: "kestrel" })).status, 200, "and it can be kept until then");

  // Closed from this room for its sales: its plan still runs until it is ended.
  await world.registry.updateShop("kestrel", { closure: { by: "x", reason: "y", at: world.clock.date().toISOString() } });
  assert.equal((await ask("", { shopId: "kestrel" })).body.closedByUs, true);
  const today = await ask("/end", { shopId: "kestrel", when: "today" });
  assert.equal(today.status, 200, JSON.stringify(today.body));
  const row = await world.registry.getShop("kestrel");
  assert.equal(row.closing.stage, "closed");
  assert.equal(row.billing.access, "closed");
  const plan = [...world.stripe.world.subscriptions.values()].find((sub) => sub.metadata.lmb_shop_id === "kestrel");
  assert.equal(plan.status, "canceled", "so no card can be charged again");
  assert.equal((await ask("/end", { shopId: "kestrel", when: "today" })).status, 409);
  const closed = world.email.list().filter((m) => m.kind === "shop-closed").at(-1);
  assert.deepEqual([closed.data.sooner, closed.data.barred], [true, true], "not said to have been paused, nor to open again by paying");

  // The plan ended and the press was cut short before the shop closed: it says so, and the next press finishes it.
  await world.registry.updateShop("kestrel", { closing: null });
  const half = (await ask("", { shopId: "kestrel" })).body;
  assert.deepEqual([half.planOver, half.canEnd, half.canEndToday], [true, false, true]);
  const finished = await ask("/end", { shopId: "kestrel", when: "today" });
  assert.equal(finished.status, 200, JSON.stringify(finished.body));
  assert.equal((await world.registry.getShop("kestrel")).closing.stage, "closed");
  assert.equal((await ask("", { shopId: "kestrel" })).body.canEndToday, false);

  await assert.rejects(world.billing.reopen({ shopId: "kestrel" }), { status: 409, message: /We closed this shop/ });

  // Its plan started again before the nightly look: ending it today ends that one too, never only says so.
  const again = { ...plan, id: "sub_again", status: "active" };
  world.stripe.world.subscriptions.set(again.id, again);
  const held = await world.subscriptions.get("kestrel");
  await world.subscriptions.set("kestrel", { ...held, subscriptionId: again.id, status: "active", access: "open", cancelAtPeriodEnd: false });
  await world.registry.updateShop("kestrel", { billing: { ...(await world.registry.getShop("kestrel")).billing, status: "active", access: "open" } });
  assert.equal((await ask("/end", { shopId: "kestrel", when: "today" })).status, 200);
  assert.equal(world.stripe.world.subscriptions.get("sub_again").status, "canceled");
  for (const path of ["/end", "/try-card", "/let-go"]) {
    assert.ok([401, 403].includes((await ask(path, { shopId: "lantern-zines", invoiceId: "in_1" }, person("uid-lou", "lou@example.com", "Lou"))).status), path);
    assert.equal((await ask(path, { shopId: "nobody-here", invoiceId: "in_1" })).status, 404, path);
  }
  const { body } = await world.ask(admin, "POST", "/api/control/activity", {});
  assert.ok((body.entries ?? body.activity ?? []).filter((e) => e.what === "plan-ended").length >= 2);
});
