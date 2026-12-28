// Behind the scenes › Updates, "Start it from here" (platformRuns.js): the runs that keep Colophon itself going, how the
// last one of each went, and a button for each. Pure DOM through the `el` the page passes in.
import { board, facts, rows } from "./rows.js";
import { agoWords, shortVersion } from "./runUi.js";

const GITHUB = "https://github.com/lyricalmyricalbooks/LMB-PLATFORM/actions/workflows/";
/** Each run in the owner's words: its name, what it does, what the yes or no asks, and where it lives on GitHub. */
export const RUN_WORDS = Object.freeze({
  platform: { mark: "globe", name: "Colophon itself", sub: "Its website, sign-up and this control room. Goes live by itself after every change.", start: "Put live again", ask: "Put Colophon’s newest work live again? Shops stay open the whole time.", href: `${GITHUB}deploy.yml` },
  "test-shops": { mark: "run", name: "Your test shops", sub: "They get the newest work by themselves after every change.", start: "Update now", ask: "Send the newest work to your test shops now? Real shops aren’t touched.", href: `${GITHUB}update-test-shop.yml` },
  "make-test-shops": { mark: "tool", name: "Repair the test shops", sub: "Puts back what a test shop is missing, and keeps the rest.", start: "Repair", ask: "Put back whatever your test shops are missing? It takes about half an hour, and nothing on them is lost.", href: `${GITHUB}test-shop.yml` },
});
const STATE = { worked: ["good", "Worked"], stopped: ["bad", "Stopped"], running: ["warn", "On its way"], waiting: ["warn", "Waiting to start"], unsure: ["warn", "Not sure it started"], none: ["none", "Not run lately"] };
const TINT = { good: "mint", bad: "alert", warn: "apricot", none: "paper" };
/** What a run carried, in words: GitHub names it "Merge pull request #12 from someone/shorter-forms". */
export const runTitle = (title) => {
  const [, number, branch, said] = /^Merge pull request #(\d+)(?: from \S+?\/(\S+))?(?::\s*(.+))?$/.exec(String(title ?? "").trim()) ?? [];
  const words = said ?? branch?.replace(/^(?:claude|codex)[/-]/, "").replace(/[-_/]+/g, " ");
  return number ? `${words ? `${words[0].toUpperCase()}${words.slice(1)} ` : "Change "}(#${number})` : String(title ?? "").trim() || "No name";
};

/** One line on how it went and when. */
export function runLine(run, now = Date.now()) {
  if (!run.known) return "GitHub couldn’t be read just now.";
  if (run.state === "waiting") return `${run.request.version ? `Going back to ${shortVersion(run.request.version)}. ` : ""}Asked for ${agoWords(run.request.at, now)}.`;
  if (run.state === "running") return `Started ${agoWords(run.running?.startedAt ?? new Date(now).toISOString(), now)}.`;
  if (run.state === "unsure") return "GitHub didn’t say whether it started. Look there before you try again.";
  return run.last ? `Last ${agoWords(run.last.finishedAt, now)}.` : "";
}

/**
 * The board. `view` is GET /control/platform-runs; `onStart(id, version, words)` and `onCancel(id, byHand)` press the buttons;
 * the page asks yes or no first with `words`.
 */
export function renderPlatformRuns({ el, view, onStart, onCancel, now = Date.now() }) {
  const press = (words, label, run, className = "rp-btn cr-outline cr-row-btn") => {
    const b = el("button", { type: "button", className, textContent: words, ...(label ? { ariaLabel: label } : {}) });
    b.addEventListener("click", async (event) => { event.preventDefault(); b.disabled = true; try { await run(); } finally { b.disabled = false; } });
    return b;
  };
  const away = (href, words, onPress) => { const link = el("a", { className: "rp-btn cr-outline", href, target: "_blank", rel: "noopener", textContent: words }); if (onPress) link.addEventListener("click", onPress); return link; };
  const goBack = () => {
    if (!view.versions.length) return null;
    const pick = el("select", { className: "rp-select", ariaLabel: "The version to go back to" }, ...view.versions.map((v) => el("option", { value: v.version, textContent: `${shortVersion(v.version)}, from ${agoWords(v.at, now)}` })));
    return el("div", { className: "cr-run-back" },
      el("label", { className: "rp-field cr-over" }, el("span", { className: "rp-label", textContent: "Something broke? Take the test shops back" }), pick),
      press("Go back", null, () => onStart("test-shops", pick.value, `Take your test shops back to ${shortVersion(pick.value)}? They stay on it until the next change, and real shops aren’t touched.`), "rp-btn cr-outline"));
  };
  const list = view.runs.map((run) => {
    const words = RUN_WORDS[run.id];
    const [level, state] = run.known || run.state === "waiting" ? STATE[run.state] : STATE.none;
    const busy = run.state === "waiting" || run.state === "running";
    const stopped = view.paused && run.id === "test-shops";
    return {
      mark: words.mark, tint: TINT[level], title: words.name, sub: `${stopped ? "Updates are paused, so they stay as they are." : words.sub} ${runLine(run, now)}`.trim(), level, words: run.known || run.state === "waiting" ? state : "Not known",
      action: run.state === "waiting" ? press("Take it back", `Take back: ${words.name}`, () => onCancel(run.id)) : busy || stopped ? null : press(words.start, `${words.start}: ${words.name}`, () => onStart(run.id, null, words.ask)),
      more: [
        run.last ? facts({ el }, [["What it carried", runTitle(run.last.title)], ["How it went", run.last.state === "stopped" ? "Stopped before the end" : "Finished"],
          run.lastWorked ? ["Last one that worked", `${runTitle(run.lastWorked.title)}, ${agoWords(run.lastWorked.finishedAt, now)}`] : null]) : null,
        run.id === "test-shops" && !busy && !stopped ? goBack() : null,
        el("div", { className: "cr-run-actions" }, run.state === "waiting" ? away(words.href, "Start it on GitHub instead", () => onCancel(run.id, true)) : away(run.state === "unsure" ? words.href : run.running?.url ?? run.last?.url ?? words.href, run.state === "stopped" ? "See what happened" : "See it on GitHub")),
      ].filter(Boolean),
    };
  });
  return board({ el }, { title: "Start it from here", lead: view.atOnce ? "Each one asks you yes or no first, then starts in a few seconds." : "Each one asks you yes or no first. GitHub looks a few times a day, so it can take hours to start." },
    rows({ el }, list, { label: "Start it from here" }),
    view.atOnce ? null : view.keyRanOut ? el("p", { className: "cr-foot-note" }, "GitHub no longer takes your start key. ", el("a", { href: "#launch", textContent: "Make a new one" }), ", under Extras on Launch.") : el("p", { className: "cr-foot-note" }, "Want them to start in seconds? ", el("a", { href: "#launch", textContent: "Add the start key" }), ", under Extras on Launch."));
}
