// A page that never finishes drawing must not hold up a release: on 28 December 2026 one stuck browser page kept the
// test shops' update waiting for its whole hour. Each page gets a time limit and one more try, then the build fails.
export const PAGE_LIMIT_MS = 150_000; // longer than every wait inside a page added together

/** `job(signal)` must stop its own work when the signal fires. */
export async function drawWithLimit(name, job, { ms = PAGE_LIMIT_MS, tries = 2, warn = console.warn } = {}) {
  for (let left = tries; ; left -= 1) {
    const stop = new AbortController();
    let timer;
    const late = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const error = new Error(`${name} didn't finish drawing in ${Math.round(ms / 1000)} seconds`);
        error.late = true;
        stop.abort(error);
        reject(error);
      }, ms);
    });
    const work = job(stop.signal);
    work.catch(() => {}); // the stopped try fails later, on its own
    try {
      return await Promise.race([work, late]);
    } catch (error) {
      if (!error.late || left <= 1) throw error;
      warn(`::warning::${error.message}; trying it once more.`);
    } finally { clearTimeout(timer); }
  }
}
