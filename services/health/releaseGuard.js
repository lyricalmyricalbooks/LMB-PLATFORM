// An update stops by itself when shops start failing their checks right after it (legal plan part 6, "release
// auto-stop"). Run after each health run: if enough shops on the newest release started failing a check since it
// went out, within WINDOW_HOURS, releases are paused through the run book's own switch (control-room/runbook.js
// `releasePause`), so nothing more goes out until a person looks, and the platform's alert address is emailed.
// Each release is stopped at most once: after a person resumes, the same release is never paused again.
export const WINDOW_HOURS = 2;
export const GUARD_RECORD = "releaseGuard";
export const RELEASE_STOPPED = "release-stopped";

/** How many failing shops stop a release of `onRelease` shops: a fifth of them, at least 1 and at most 5. */
export const threshold = (onRelease) => Math.min(5, Math.max(1, Math.ceil(onRelease * 0.2)));

/**
 * The newest release and the shops failing since it went out, from registry rows (row.release { version, at } and
 * row.health.checks { <name>: { ok, since } }). Test shops count: they get each release first.
 */
export function releaseTrouble(rows, { now = () => new Date() } = {}) {
  const live = rows.filter((row) => row?.status === "live" && row.release?.version && row.release?.at);
  if (!live.length) return null;
  const newest = live.reduce((a, b) => (String(b.release.at) > String(a.release.at) ? b : a)).release;
  const on = live.filter((row) => row.release.version === newest.version);
  const startedAt = on.map((row) => row.release.at).sort()[0];
  if ((now().getTime() - Date.parse(startedAt)) / 3_600_000 > WINDOW_HOURS) return { version: newest.version, startedAt, onRelease: on.length, failing: [], stop: false };
  const failing = on
    .map((row) => ({ shopId: row.shopId, checks: Object.entries(row.health?.checks ?? {}).filter(([, c]) => c && c.ok === false && String(c.since ?? "") >= String(row.release.at)).map(([name]) => name) }))
    .filter((shop) => shop.checks.length);
  return { version: newest.version, startedAt, onRelease: on.length, failing, stop: failing.length >= threshold(on.length) };
}

/** Pauses releases when the newest one is hurting shops. Returns what it found, with `stopped: true` when it paused. */
export async function guardRelease({ registry, state, notify, alertTo, now = () => new Date() }) {
  const trouble = releaseTrouble(await registry.listShops(), { now });
  if (!trouble?.stop) return { ...trouble, stopped: false };
  const guard = await state.get(GUARD_RECORD);
  if (guard?.version === trouble.version) return { ...trouble, stopped: false, already: true };
  const at = now().toISOString();
  const reason = `${trouble.failing.length} of ${trouble.onRelease} shops on update ${trouble.version} started failing their checks after it went out.`;
  const pause = await state.get("releasePause");
  if (pause?.paused !== true) await state.set("releasePause", { paused: true, by: "the automatic check", reason, at, automatic: true, version: trouble.version });
  await state.set(GUARD_RECORD, { version: trouble.version, stoppedAt: at, failing: trouble.failing });
  if (notify && alertTo) {
    await notify.sendPlatform({ kind: RELEASE_STOPPED, to: alertTo, idempotencyKey: `${RELEASE_STOPPED}-${trouble.version}`, data: { version: trouble.version, reason, shops: trouble.failing.slice(0, 20) } }).catch(() => null);
  }
  return { ...trouble, stopped: true };
}
