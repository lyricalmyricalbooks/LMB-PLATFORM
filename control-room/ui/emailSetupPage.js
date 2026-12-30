// Behind the scenes › Set up › Email (control-room/emailSetup.js): five steps to get Colophon's emails going, each with
// what to press, what to paste and whether it's done, and under them the emails that couldn't go out. Pure DOM through
// the `el` the page passes in; nothing is sent until a button here says so.
import { board, rows } from "./rows.js";
import { figureTile, squares } from "./tiles.js";
import { icon } from "./todayUi.js";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const LINES = {
  mail: ["Mail for the domain comes to Google", "Google adds this when it sets up your domain. Its own setup page shows the line."],
  spf: ["Google may send for the domain", "Without it, emails can land in spam."],
  dkim: ["Emails carry the domain’s signature", "Google Admin makes this line for you, under Apps, Google Workspace, Gmail, Authenticate email. Add it, wait an hour, then press Start authentication there."],
  dmarc: ["Others know what to do with a fake", "Big mail companies look for it before they trust a sender."],
};

/**
 * The steps as the page says them: [{ id, title, why, done, state }]. `state` good, todo, warn or later; the first one
 * that isn't done is the next. Google's one answer about the mailbox settles both the first step and the third.
 */
export function emailSteps({ on, checked, tested = false }) {
  const said = checked?.permission?.state ?? null;
  const lines = checked?.lines ?? [];
  const missing = lines.filter((line) => line.state === "missing");
  const allowed = said === "good";
  // Google let Colophon in as the mailbox, and only Gmail itself is still off.
  const nearly = said === "gmail-off";
  return [
    // Before the permission is there, Google won't say whether the mailbox is.
    { id: "mailbox", title: "Make Colophon’s mailbox", done: allowed || nearly, state: allowed || nearly ? "good" : said === "no-mailbox" ? "warn" : "todo",
      words: allowed || nearly ? "It’s there" : said === "no-mailbox" ? "Google can’t find it" : said ? "Not known yet" : "" },
    { id: "lines", title: "Add the domain’s four lines", done: lines.length > 0 && !missing.length && lines.every((line) => line.state === "good"),
      state: missing.length ? "warn" : lines.length && lines.every((line) => line.state === "good") ? "good" : "todo",
      words: !lines.length ? "" : missing.length ? `${lines.length - missing.length} of ${lines.length} there` : lines.some((line) => line.state === "unread") ? "Couldn’t be read" : "All there" },
    { id: "allow", title: "Let Colophon send from it", done: allowed, state: allowed ? "good" : said === "not-allowed" || nearly ? "warn" : "todo",
      words: allowed ? "Google says yes" : nearly ? "One switch left" : said === "not-allowed" ? "Google says not yet" : said === "account" ? "Colophon’s side needs a look" : said === "unread" ? "Google didn’t answer" : "" },
    { id: "switch", title: "Switch email on", done: on, state: on ? "good" : "todo", words: on ? "On" : "Off", locked: !on && !allowed },
    { id: "test", title: "Send yourself one", done: tested, state: tested ? "good" : "todo", words: tested ? "Sent" : "", locked: !on },
  ];
}

/** The line at the top. */
export function emailLead({ on, waiting }) {
  const held = waiting.filter((one) => one.state === "held").length;
  if (!on) return `Nobody gets sign-in codes, bills or answers from Colophon until this is on.${waiting.length ? ` ${plural(waiting.length, "email waits", "emails wait")} for it.` : ""}`;
  if (held) return `${plural(held, "older email needs", "older emails need")} your yes before going out.`;
  return waiting.length ? `${plural(waiting.length, "email")} didn’t go the first time and ${waiting.length === 1 ? "is" : "are"} tried again by ${waiting.length === 1 ? "itself" : "themselves"}.` : "No emails are waiting to go.";
}

export function createEmailSetupPage({ el, api, host, unread, waiting, say, askYes, when, changed = () => {} }) {
  let view = null;
  let tested = false;
  let opened = null;
  const press = (words, tone, onPress, more = {}) => { const b = el("button", { type: "button", className: `rp-btn rp-btn-${tone}`, textContent: words, ...more }); b.addEventListener("click", () => onPress(b)); return b; };
  const out = (href, words, tone = "secondary") => el("a", { href, target: "_blank", rel: "noopener", className: `rp-btn rp-btn-${tone}`, textContent: `${words} ↗` });
  const trouble = () => el("p", { className: "cr-fix-said", role: "alert" });
  const trying = (said, work) => async (b) => { b.disabled = true; said.textContent = ""; try { await work(); } catch (failure) { said.textContent = failure.message; } finally { b.disabled = false; } };
  const copy = (words, name) => {
    const b = press("Copy", "ghost", async () => {
      try { await navigator.clipboard.writeText(words); b.textContent = "Copied"; setTimeout(() => { b.textContent = "Copy"; }, 1600); } catch { say(words); }
    }, { ariaLabel: `Copy ${name}` });
    return el("span", { className: "cr-copy" }, el("code", { textContent: words }), b);
  };
  const paste = (words, box) => el("div", { className: "cr-paste" }, el("p", { textContent: words }), box);
  const how = (...lines) => el("ol", { className: "cr-how" }, ...lines.filter(Boolean).map((line) => el("li", {}, ...(Array.isArray(line) ? [el("span", { textContent: line[0] }), ...line.slice(1)] : [el("span", { textContent: line })]))));

  async function open() {
    if (!view) host.replaceChildren(waiting());
    try {
      view = await api("GET", "/control/email-setup");
      draw();
      // The first visit looks by itself: a list of steps that doesn't know what is done helps nobody.
      if (!view.checked) await look();
    } catch (failure) { unread(host, "Email couldn’t be read", failure, open); }
  }
  async function look() { view = await api("POST", "/control/email-setup/check"); draw(); }

  /** What each step says when it opens. */
  function inside(step) {
    const { checked, mailbox, support } = view;
    const domain = mailbox.split("@")[1];
    if (step.id === "mailbox") return [
      el("p", { textContent: "Emails need one paid Google Workspace user to come from. Answers go to a second address, which can be free." }),
      how([`In Google Admin, add a user with this address:`, copy(mailbox, "the mailbox")], ["Then make a group with this address, with you in it, so answers reach you:", copy(support, "the support address")]),
      el("div", { className: "cr-actions" }, out("https://admin.google.com/ac/users", "Open Google Admin", step.done ? "secondary" : "primary"))];
    if (step.id === "lines") return [
      el("p", { textContent: `Add what’s missing where ${domain} is kept, the company you bought it from. They can take an hour to show.` }),
      checked?.lines ? rows({ el }, checked.lines.map((line) => ({
        title: LINES[line.id][0], dot: line.state === "good" ? "good" : line.state === "missing" ? "warn" : "none",
        sub: line.state === "good" ? "There" : line.state === "unread" ? "Couldn’t be read just now" : LINES[line.id][1],
        more: line.state === "missing" ? [
          paste(`Name, for a ${line.type} line`, copy(line.name, "the name")), line.value ? paste("Value", copy(line.value, "the value")) : null,
        line.now ? el("p", { textContent: "There’s a line like this already. Change it to the one above: a domain can only have one." }) : null].filter(Boolean) : null,
      })), { label: "The domain’s lines" }) : null].filter(Boolean);
    if (step.id === "allow" && checked?.permission?.state === "gmail-off") return [
      el("p", { textContent: "Google said yes to the mailbox. Gmail itself is still off for Colophon in Google Cloud. It’s free." }),
      how("Open the page below and press Enable.", "Wait two minutes, then come back and press Look again."),
      el("div", { className: "cr-actions" }, out(`https://console.cloud.google.com/apis/library/gmail.googleapis.com${checked.project ? `?project=${encodeURIComponent(checked.project)}` : ""}`, "Turn Gmail on", "primary"))];
    if (step.id === "allow") return [
      el("p", { textContent: "One yes from you in Google Admin. It lets Colophon send from this mailbox and nothing else: it can’t read any mail." }),
      how("Open the page below and press Add new.", checked?.number ? ["Paste this as the Client ID:", copy(checked.number, "the client ID")] : "The Client ID couldn’t be read from Google. Press Look again in a minute.",
        checked?.scope ? ["Paste this as the OAuth scope:", copy(checked.scope, "the scope")] : null, "Press Authorize, then come back and look again."),
      checked?.permission?.said && step.state === "warn" ? el("details", { className: "cr-tech" }, el("summary", { textContent: "What Google said" }), el("p", { className: "cr-mono", textContent: checked.permission.said })) : null,
      el("div", { className: "cr-actions" }, out("https://admin.google.com/ac/owl/domainwidedelegation", "Open Google Admin", step.done ? "secondary" : "primary"))].filter(Boolean);
    const said = trouble();
    if (step.id === "switch") {
      if (view.bySetting) return [el("p", { textContent: "It’s on in the server’s own settings." })];
      const gaps = (checked?.lines ?? []).filter((line) => line.state === "missing").length;
      const soon = view.waiting.filter((one) => one.state !== "held").length;
      return [
        el("p", { textContent: view.on ? "Switching it off stops every email from Colophon, sign-in codes too." : step.locked ? "This opens once Google lets Colophon use the mailbox." : `Sign-in codes, bills and answers start going out.${soon ? ` ${plural(soon, "waiting email")} ${soon === 1 ? "goes" : "go"} too, over the next few minutes, unless ${soon === 1 ? "it’s" : "they’re"} too old, which asks you first.` : ""}` }),
        said,
        el("div", { className: "cr-actions" }, view.on
          ? press("Switch email off", "secondary", async (b) => { if (await askYes("Switch every email from Colophon off? People can’t sign in with a code while it’s off.", { yes: "Switch it off" })) await trying(said, async () => { view = await api("POST", "/control/email-setup/switch", { on: false }); draw(); changed(); })(b); })
          : press("Switch email on", "primary", async (b) => {
            if (await askYes(`Switch Colophon’s emails on?${gaps ? ` ${plural(gaps, "line is", "lines are")} still missing on the domain, so some may land in spam.` : ""}`, { yes: "Switch it on" })) await trying(said, async () => { view = await api("POST", "/control/email-setup/switch", { on: true }); opened = "test"; draw(); changed(); say("Colophon’s emails are on."); })(b);
          }, { disabled: step.locked }))];
    }
    return [
      el("p", { textContent: step.locked ? "Switch email on first." : "A short email to the address you’re signed in with. Check that it’s in your inbox, not in spam." }), said,
      el("div", { className: "cr-actions" }, press(tested ? "Send another" : "Send me a test", "primary", (b) => trying(said, async () => { const { sentTo } = await api("POST", "/control/email-setup/test"); tested = true; opened = "test"; draw(); say(`Sent to ${sentTo}.`); })(b), { disabled: step.locked }))];
  }

  function draw() {
    const steps = emailSteps({ ...view, tested });
    const next = steps.find((step) => !step.done) ?? null;
    const done = steps.filter((step) => step.done).length;
    const said = trouble();
    const again = press("Look again", "secondary", (b) => trying(said, look)(b));
    const items = rows({ el }, steps.map((step, i) => ({
      picture: el("span", { className: "cr-step-no", dataset: { state: step.state }, ariaHidden: "true" }, step.done ? icon("check", 16) : String(i + 1)), title: step.title, words: step.words || undefined, level: step.state === "good" ? "good" : step.state === "warn" ? "warn" : "none",
      more: inside(step), unfolded: step.id === (opened ?? (view.on ? null : next?.id)),
    })), { label: "Steps to get email going" });
    const setUp = board({ el }, { title: view.on ? "How it’s set up" : "Five steps", lead: view.checked ? `Looked at ${when(view.checked.at)}. Looking sends nothing.` : "Looking at each one now…", aside: again }, items, said);
    host.replaceChildren(...[
      figureTile({ el }, { title: "Colophon’s emails", figure: view.on ? "On" : "Off", tint: view.on ? (view.waiting.some((one) => one.state === "held") ? "apricot" : "mint") : "apricot", art: view.on ? "sent" : "letterbox", lead: emailLead(view) },
        view.on ? null : squares({ el }, done, steps.length, `${done} of ${steps.length} steps done`)),
      // Once it's on, what waits matters more than how it was set up.
      ...(view.on ? [line(), setUp] : [setUp, line()]),
    ].filter(Boolean));
  }

  /** Emails that couldn't go out: the older ones first, which wait for a person. */
  function line() {
    if (!view.waiting.length) return null;
    const said = trouble();
    const old = view.waiting.filter((one) => one.state === "held");
    const soon = view.waiting.filter((one) => one.state !== "held");
    const settle = (list, what) => async () => {
      let left = list.map((one) => one.id);
      let done = 0;
      const failed = [];
      // Twenty at a time: the server's most in one press.
      while (left.length) { const answer = await api("POST", "/control/email-setup/waiting", { ids: left.slice(0, 20), what }); done += answer.done; failed.push(...answer.failed); view = answer; left = left.slice(20); if (answer.failed.length) break; }
      draw(); changed();
      const line_ = failed.length ? `${failed[0].to} didn’t get theirs: ${failed[0].why}` : what === "send" ? `${plural(done, "email")} sent.` : `${plural(done, "email")} let go.`;
      say(line_);
    };
    const drop = async (list, b) => { if (await askYes(list.length === 1 ? `Let this email to ${list[0].to} go? It’s never sent.` : `Let ${plural(list.length, "email")} go? They’re never sent.`, { yes: list.length === 1 ? "Let it go" : "Let them go" })) await trying(said, settle(list, "drop"))(b); };
    const send = async (list, b) => { if (await askYes(list.length === 1 ? `Send this to ${list[0].to} now?` : `Send ${plural(list.length, "email")} now?`, { yes: list.length === 1 ? "Send it" : "Send them" })) await trying(said, settle(list, "send"))(b); };
    const row = (one) => ({
      mark: "mail", tint: one.state === "held" ? "apricot" : "sky", title: one.subject || one.name, sub: `To ${one.to}, ${when(one.since)}`,
      words: one.state === "held" ? "Needs your yes" : view.on ? "Tried again soon" : "Waits for email", level: one.state === "held" ? "warn" : "none",
      more: [one.mayHaveGone ? el("p", { textContent: "Google stopped answering halfway, so this may have arrived already. Send it again only if they say it didn’t." }) : null, one.error && view.on ? el("p", { textContent: `Last time: ${one.error}` }) : el("p", { textContent: `${one.name}.` }),
        el("div", { className: "cr-actions" }, view.on ? press("Send it now", "secondary", (b) => send([one], b)) : null, press("Let it go", "ghost", (b) => drop([one], b)))].filter(Boolean),
    });
    return board({ el }, { title: "Didn’t go out yet", lead: old.length && view.on ? "The older ones wait for you, since an old email out of nowhere can puzzle people." : view.on ? "Each is tried again by itself for up to three days." : "They’re kept until email is on.",
      aside: view.waiting.length > 1 ? el("span", { className: "cr-walk-tools" }, view.on ? press("Send all", "secondary", (b) => send(view.waiting, b)) : null, press("Let all go", "ghost", (b) => drop(view.waiting, b))) : null },
    said, rows({ el }, [...old, ...soon].map(row), { label: "Emails that didn’t go out", shown: 8 }));
  }

  return { open };
}
