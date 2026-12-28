// "Setting up your store…" (design handoff "Colophon platform", sign-up overlay): the shop maker's progress for one
// press (frontDoor.js `making`: { status, done, total, now, message, canRetry }) as three rows the person can follow,
// a bar and what the page should offer. Pure, so the front door (join/app.js) and its tests share it.
//
// The shop maker's steps run in order (setup/steps.js STEP_WORDS), so how many are done says how far it has got: the
// pages are online after step 9, the shop is checked after step 15, and the stockroom is linked last.
export const MAKING_ROWS = Object.freeze([
  Object.freeze({ id: "address", label: "Your web address", doneAt: 9 }),
  Object.freeze({ id: "store", label: "Your store", doneAt: 15 }),
  Object.freeze({ id: "stockroom", label: "Your stockroom", doneAt: Infinity }),
]);

export const ROW_WORDS = Object.freeze({ done: "Done", working: "Working…", waiting: "Waiting" });

/**
 * A store still in line this long after Open my shop has stalled (3 December 2026: a sign-up sat on "Waiting" for good
 * because nothing was making shops). The maker starts a queued store within seconds, so after this the overlay says so
 * plainly and offers Try again instead of a bar that never moves.
 */
export const SLOW_QUEUE_MS = 90_000;
export const SLOW_WORDS = "This is taking longer than it should. Press Try again, or close this page: your store is saved and we'll email you the way in.";

/**
 * What the overlay shows for a press: `rows` [{ id, label, state }], `percent` (0–100), `phase` ("ready", "making",
 * "queued": waiting for its turn, "stuck": stopped with a message, "soon": stores aren't being made yet, so it is saved
 * and starts by itself later) and `message` (plain words, or ""). A store queued longer than SLOW_QUEUE_MS since it was
 * opened (`openedAt`) reads as stuck, with Try again.
 */
export function makingView(press, nowMs = Date.now()) {
  const making = press?.making ?? null;
  const ready = press?.status === "open" || making?.status === "ready";
  const done = ready ? Infinity : Math.max(0, Number(making?.done) || 0);
  const total = Math.max(1, Number(making?.total) || 20);
  const status = making?.status ?? press?.shopStatus ?? "queued";
  const moving = status === "making";
  let working = false;
  const rows = MAKING_ROWS.map((row) => {
    let state = "waiting";
    // The shop maker says after which of its steps each row is done (`marks`); these are the per-project steps'.
    if (ready || done >= (making?.marks?.[row.id] ?? row.doneAt)) state = "done";
    else if (moving && !working) { state = "working"; working = true; }
    return { id: row.id, label: row.label, state };
  });
  const opened = Date.parse(press?.openedAt ?? "");
  const slow = (status === "queued" && Number.isFinite(opened) && nowMs - opened > SLOW_QUEUE_MS) || making?.staleMaking === true;
  const securing = status === "waiting" && making?.waitingReason === "securing-address";
  const phase = ready
    ? "ready"
    : status === "soon"
      ? "soon"
      : securing
        ? "securing"
        : status === "waiting" || status === "needs-help" || slow
          ? "stuck"
          : moving
            ? "making"
            : "queued";
  const message = ready ? "" : making?.message || (slow ? SLOW_WORDS : status === (press?.shopStatus || status) ? press?.shopMessage : "") || "";
  const percent = ready ? 100 : phase === "soon" ? 0 : Math.min(96, Math.max(4, Math.round((Math.min(done, total) / total) * 100)));
  return { rows, percent, phase, message, slow, canRetry: !ready && !securing && (slow || !!making?.canRetry), openUrl: ready ? press?.openUrl ?? "" : "" };
}

/**
 * How long the overlay waits before its next look at the store (ms), or null to stop looking: often while a store is
 * being made, then less often, and rarely once it is stuck or saved for later (each look reads the platform's
 * database; cloud cost plan, 5 December 2026). `checks` is how many looks have been made since the overlay opened.
 */
export function nextCheckMs(view, checks) {
  if (view.phase === "ready" || view.phase === "soon") return null;
  if (view.phase === "securing") return 15_000;
  if (view.phase === "stuck") return 30_000;
  if (checks < 15) return 2_000;
  if (checks < 40) return 5_000;
  return 15_000;
}
