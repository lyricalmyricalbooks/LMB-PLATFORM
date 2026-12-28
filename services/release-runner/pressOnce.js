// One asked-for run is started once, whoever gets to it first: the server (with the start key), the job that looks a few
// times a day, a second tab or a second press. The request is claimed in the platform's records before GitHub is asked,
// so nobody else can start it, and what GitHub said decides what it becomes:
//
//   waiting ─claim→ starting ─yes→ started
//                            ─no (4xx)→ waiting        GitHub refused: nothing started, so it can be tried again
//                            ─no clear answer→ unsure  it may have started: a person looks, and nothing presses it again
//
// A claim whose owner died shows as unsure after STUCK_MS (`standing`).
export const STUCK_MS = 2 * 60_000;

/** The request's state as it really stands now. */
export const standing = (request, now = new Date()) => (request?.state === "starting" && now.getTime() - Date.parse(request.startedAt) > STUCK_MS ? "unsure" : request?.state ?? null);

/**
 * `change(fn)` changes the one request in a transaction: fn gets the newest copy and returns the next one, or null to
 * leave it. `mayStart(request)` says why not in words, or null. Returns { started, request?, why?, unsure? }; throws GitHub's refusal.
 */
export async function pressOnce({ change, mayStart = () => null, dispatch, now = () => new Date() }) {
  let claimed = null;
  let why = "nothing was asked for";
  await change((request) => {
    claimed = null;
    if (request?.state !== "waiting") { why = "nothing was asked for"; return null; }
    why = mayStart(request);
    if (why) return null;
    claimed = { ...request, state: "starting", startedAt: now().toISOString() };
    return claimed;
  });
  if (!claimed) return { started: false, why };
  const settle = (state) => change((request) => (request?.id === claimed.id && request.state === "starting" ? { ...request, state } : null));
  try {
    await dispatch(claimed);
  } catch (error) {
    if (error?.refused !== true) {
      await settle("unsure");
      return { started: false, unsure: true, request: claimed, why: "GitHub gave no clear answer, so it may have started" };
    }
    await settle("waiting");
    throw error;
  }
  await settle("started");
  return { started: true, request: claimed };
}
