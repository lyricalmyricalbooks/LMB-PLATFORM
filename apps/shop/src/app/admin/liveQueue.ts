// Which sample shops are awake in a list of websites (StarterLive.tsx). Every one is a whole shop, so only a few run at
// once and they start one at a time, the one the owner needs most first. The rest are pictures.

/** How much the owner needs it: out of sight, a phone in sight, a computer in sight, or the pointer is on its card. */
export const NEED = { gone: 0, phone: 1, computer: 2, pointed: 3 } as const;
export type Need = (typeof NEED)[keyof typeof NEED];
export type Turn = { need: Need; wake: () => void; sleep: () => void };

export function makeLiveQueue(most = 8, giveUp = 8000) {
  const awake: Turn[] = [], waiting: Turn[] = [];
  let starting: Turn | null = null, timer: ReturnType<typeof setTimeout> | undefined;
  const drop = (list: Turn[], turn: Turn) => { const i = list.indexOf(turn); if (i >= 0) list.splice(i, 1); return i >= 0; };
  const least = () => awake.reduce((a, b) => (b.need < a.need ? b : a));
  const next = () => {
    if (starting || !waiting.length) return;
    const turn = waiting.reduce((a, b) => (b.need > a.need ? b : a));
    if (awake.length >= most) {
      // Nothing the owner needs as much goes to sleep for it: it waits as its picture.
      const out = least();
      if (out.need >= turn.need) return;
      drop(awake, out);
      out.sleep();
    }
    drop(waiting, turn);
    awake.push(turn);
    starting = turn;
    timer = setTimeout(() => done(turn), giveUp);
    turn.wake();
  };
  const done = (turn: Turn) => {
    if (starting !== turn) return;
    clearTimeout(timer);
    starting = null;
    next();
  };
  return {
    /** It is needed this much now. One that is awake and out of sight stays awake until its place is wanted. */
    want(turn: Turn, need: Need) {
      turn.need = need;
      if (need === NEED.gone) drop(waiting, turn);
      else if (!awake.includes(turn) && !waiting.includes(turn)) waiting.push(turn);
      next();
    },
    /** It has drawn its shop, so the next one can start. */
    done,
    /** Its card has left the page. */
    leave(turn: Turn) { drop(waiting, turn); drop(awake, turn); if (starting === turn) done(turn); else next(); },
  };
}
