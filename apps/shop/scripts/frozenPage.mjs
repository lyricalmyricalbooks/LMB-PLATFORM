// A page in the test browser can stop answering for good, about once in a few hundred websites (30 and 31 December 2026: the
// before-and-after check and the starter check each sat still until GitHub stopped them, holding a pull request and a machine
// for up to half an hour). Many Playwright steps have no limit (evaluate, count, a key press), and one with a limit can miss
// it when the page freezes part-way through. Here every step has one, the step is named, and the website is opened once more
// in a new window: a page that freezes for shoppers freezes again and fails. Tried by pausing the page's own process.
const LIMIT = 90_000;

export class Frozen extends Error {}

/** `run()`, or a Frozen error naming `what` when it takes longer than `limit` milliseconds. */
export function within(run, what, limit = LIMIT) {
  let timer;
  const late = new Promise((_, no) => { timer = setTimeout(() => no(new Frozen(`stopped answering for ${Math.round(limit / 1000)} seconds at ${typeof what === "function" ? what() : what}`)), limit); });
  const work = Promise.resolve().then(run);
  work.catch(() => {}); // what is left behind may still fail when the browser closes; it has been reported already
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

const real = new WeakMap(); // a limited page or button -> Playwright's own, for steps that are handed one
const isPage = (thing) => thing && typeof thing === "object" && typeof thing.evaluate === "function";

/** The same window, with a limit on every step of its pages. Once one of them freezes the window is closed and every step
 * says so, so a script's own `.catch(() => {})` can't hide it. */
export function limited(context, limit = LIMIT) {
  let frozen = null;
  const wrap = (thing) => {
    const same = new Proxy(thing, {
      set: (target, key, value) => Reflect.set(target, key, value, target),
      get(target, key) {
        const value = Reflect.get(target, key, target);
        if (value && typeof value === "object" && (key === "keyboard" || key === "mouse")) return wrap(value);
        if (typeof value !== "function") return value;
        return (...given) => {
          const out = value.apply(target, given.map((one) => real.get(one) ?? one));
          if (out === context) return same === window ? same : window;
          if (typeof out?.then !== "function") return out && typeof out === "object" && (out === target || isPage(out)) ? (out === target ? same : wrap(out)) : out;
          return step(out, () => `${where(target)}${String(key)} ${typeof given[0] === "object" ? "" : String(given[0] ?? "").replace(/\s+/g, " ").slice(0, 120)}`.trim());
        };
      },
    });
    real.set(same, thing);
    return same;
  };
  const where = (target) => { try { return `${(target.url?.() ?? target.page?.().url() ?? "").replace(/^https?:\/\/[^/]+/, "")}: `; } catch { return ""; } };
  const step = async (work, what) => {
    if (frozen) { work.catch(() => {}); throw frozen; }
    try {
      const out = await within(() => work, what, limit);
      return isPage(out) ? wrap(out) : out;
    } catch (e) {
      if (!frozen && e instanceof Frozen) { frozen = e; context.close().catch(() => {}); }
      throw frozen ?? e;
    }
  };
  const window = wrap(context);
  return window;
}

/** Takes jobs off `queue` until it is empty. A job whose page froze goes back once; frozen twice, the error is thrown. */
export async function workThrough(queue, name, work, seen = new Set()) {
  for (let job = queue.shift(); job !== undefined; job = queue.shift()) {
    try { await work(job); } catch (e) {
      if (!(e instanceof Frozen) || seen.has(name(job))) throw e;
      seen.add(name(job));
      console.log(`${name(job)}: ${e.message}. Opening it once more.`);
      queue.push(job);
    }
  }
}
