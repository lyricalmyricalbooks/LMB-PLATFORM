// Behind the scenes › Errors (control-room/errorsDesk.js): what broke, how often and for whom. An error opens in the side
// panel with everything Claude needs to fix it, ready to copy. A code somebody was shown finds its error. Pure DOM
// through the `el` the page passes in.
import { blank, board, facts, nothing, picks, rows } from "./rows.js";
import { agoWords } from "./runUi.js";

const plural = (n, one, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
/** Where it broke, in the owner's words. The first that fits. */
export const AREAS = Object.freeze([
  [/^\w+ \/api\/control\//, "This control room"],
  [/^\w+ \/api\/(?:billing|shop-billing)\b/, "A shop’s plan and bills"],
  [/^\w+ \/api\/(?:signup|signin|press|plans|join|waitlist)/, "Signing up"],
  [/^\w+ \/api\/payments\b/, "Card payments"],
  [/^\w+ \/api\/(?:account|shops|team|recovery|devices)/, "The account page"],
  [/^\w+ \/api\/(?:help|support|helper|ai)\b/, "Help and answers"],
  [/^\w+ \/api\/email/, "Emails"],
  [/^\w+ \/api\/domains/, "Web addresses"],
  [/^\w+ \/api\/(?:google|social|ads|marketplaces|accounting|connect|connectors|apps?|shippo|chitchats|mailchimp|receipts|bankfeed|bank-feed|texts)\b/, "A connected app"],
  [/^\w+ \/jobs\//, "Something that runs by itself"],
]);
export const areaOf = (route) => AREAS.find(([fits]) => fits.test(route))?.[1] ?? "Colophon’s website";
const APPS = { website: "On shops’ websites", stockroom: "In the stockroom" };

/** Who met it: "Moth Press and 2 more shops", or how many times when no shop said. */
export function whoWords(item) {
  const [first, ...rest] = item.shops ?? [];
  return first ? `${first.name}${rest.length ? ` and ${plural(rest.length, "more shop", "more shops")}` : ""}` : "";
}

/** Everything about one error, ready to paste into Claude. Addresses, numbers and keys were taken out before it was kept. */
export function forClaude(item) {
  const lines = ["Fix this error in Colophon (LMB-PLATFORM). Find the cause first, then fix it with a test that fails without the fix.", "", `What it said: ${item.message}`];
  if (item.route) lines.push(`Where it was asked for: ${item.route}`);
  if (item.app) lines.push(`Where it happened: ${item.app === "stockroom" ? "apps/stockroom" : "apps/shop"}, in the browser${item.places?.length ? `, on ${item.places.join(", ")}` : ""}`);
  if (item.build) lines.push(`Version: ${item.build}`);
  if (item.where?.length) lines.push("", "Lines it passed through, newest first:", ...item.where.map((w) => `- ${w}`));
  lines.push("", `How often: ${plural(item.count, "time")}, last ${item.lastAt}${item.firstAt ? `, first ${item.firstAt}` : ""}.`);
  if (item.codes?.length) lines.push(`Codes in the server's log: ${item.codes.slice(0, 5).map((c) => c.code).join(", ")}`);
  if (item.cameBackAt) lines.push("It was marked fixed once and came back.");
  return lines.join("\n");
}

export function createErrorsPage({ el, api, host, unread, waiting, say, openDrawer, closeDrawer, openShop, changed = () => {} }) {
  let view = null;
  let shown = "open";
  const press = (words, tone, onPress, more = {}) => { const b = el("button", { type: "button", className: `rp-btn rp-btn-${tone}`, textContent: words, ...more }); b.addEventListener("click", () => onPress(b)); return b; };
  const trouble = () => el("p", { className: "cr-fix-said", role: "alert" });
  const copy = async (item) => { try { await navigator.clipboard.writeText(forClaude(item)); say("Copied. Paste it into Claude."); } catch { say("This browser wouldn’t copy it. Select the words instead."); } };
  const levelOf = (item) => (item.fixed ? ["good", "Fixed"] : item.cameBackAt ? ["bad", "Came back"] : item.today ? ["warn", `${item.today.toLocaleString()} today`] : ["none", agoWords(item.lastAt)]);

  async function open(at = null) {
    if (!view) host.replaceChildren(waiting());
    try {
      view = await api("GET", "/control/errors");
      draw();
      if (at?.startsWith("code-")) await lookUp(at.slice(5));
    } catch (failure) { unread(host, "Errors couldn’t be read", failure, () => open(at)); }
  }

  // ── A code somebody was shown ──
  const input = el("input", { className: "rp-input", type: "text", maxLength: 12, autocomplete: "off", spellcheck: false, placeholder: "4f1c9a2b", id: "error-code" });
  const answer = trouble();
  async function lookUp(code) {
    input.value = code;
    answer.textContent = "";
    try {
      const hit = await api("POST", "/control/errors/find", { code });
      detail(hit.item, hit);
    } catch (failure) { answer.textContent = failure.message; }
  }
  const finder = el("form", { className: "cr-tile cr-error-find" },
    el("label", { className: "rp-field", htmlFor: "error-code" }, el("span", { className: "cr-board-title", textContent: "Did somebody send you a code?" }), el("span", { className: "cr-board-lead", textContent: "People see one when something goes wrong. Type it to see what happened." })),
    el("div", { className: "cr-error-line" }, input, el("button", { type: "submit", className: "rp-btn rp-btn-primary", textContent: "Look it up" })), answer);
  finder.addEventListener("submit", (event) => { event.preventDefault(); void lookUp(input.value.trim().toLowerCase()); });

  const count = (n, level) => el("span", { className: "cr-mark cr-row-mark cr-idea-n", dataset: { tint: { good: "mint", bad: "alert", warn: "apricot" }[level] ?? "paper" }, role: "img", ariaLabel: plural(n, "time"), textContent: n > 999 ? "999+" : String(n) });

  function draw() {
    const groups = { open: view.items.filter((i) => !i.fixed), fixed: view.items.filter((i) => i.fixed) };
    const list = el("div", {});
    const fill = () => {
      list.replaceChildren(groups[shown].length ? rows({ el }, groups[shown].map((item) => {
        const [level, words] = levelOf(item);
        return { picture: count(item.week || item.count, level), title: areaOf(item.route), sub: [item.message, whoWords(item)].filter(Boolean).join(" · "), level, words, open: () => detail(item) };
      }), { label: "Errors on Colophon itself", shown: 12 })
        : shown === "fixed" ? el("p", { className: "cr-board-lead", textContent: "Nothing has been marked fixed in the last 30 days." }) : nothing({ el }, "Nothing has gone wrong", "When something does, it shows here with everything needed to fix it."));
    };
    fill();
    const server = view.items.length
      ? board({ el }, { title: "On Colophon itself", lead: view.week ? `${plural(view.week, "time")} this week${view.today ? `, ${view.today.toLocaleString()} today` : ""}.` : "Nothing this week.", aside: picks({ el }, [{ id: "open", words: "Open", n: groups.open.length }, { id: "fixed", words: "Fixed", n: groups.fixed.length }], shown, (id) => { shown = id; fill(); }, "Which errors") }, list)
      : blank({ el }, { art: "check", tint: "mint", title: "Nothing has gone wrong", words: "When something on Colophon breaks for somebody, it shows here with everything needed to fix it. Kept for 30 days.", samples: false });
    host.replaceChildren(el("div", { className: "cr-boards-stack" }, finder, server, inShops()));
  }

  // ── In shops ──
  function inShops() {
    const body = el("div", {});
    const look = press("Look in every shop", "secondary", async (b) => {
      b.disabled = true; b.textContent = "Looking…";
      try {
        const found = await api("POST", "/control/errors/shops", {});
        body.replaceChildren(...[found.items.length ? rows({ el }, found.items.map((item) => ({
          picture: count(item.count, item.shops.length > 1 ? "warn" : "none"), title: APPS[item.app], sub: [item.message, whoWords(item)].filter(Boolean).join(" · "),
          level: item.shops.length > 1 ? "warn" : "none", words: item.shops.length > 1 ? `In ${plural(item.shops.length, "shop")}` : agoWords(item.lastAt), open: () => detail(item),
        })), { label: "Errors in shops", shown: 12 }) : nothing({ el }, "Nothing broke in shops this week", `Looked in ${plural(found.looked, "shop")}.`),
        found.unread.length ? el("p", { className: "cr-foot-note", textContent: `${found.unread.slice(0, 5).join(", ")}${found.unread.length > 5 ? ` and ${found.unread.length - 5} more` : ""} couldn’t be read, so this list may be missing some.` }) : null,
        found.left ? el("p", { className: "cr-foot-note", textContent: `Only the first ${found.looked + found.unread.length} shops were looked at.` }) : null].filter(Boolean));
      } catch (failure) { body.replaceChildren(el("p", { className: "cr-fix-said", role: "alert", textContent: failure.message })); }
      b.disabled = false; b.textContent = "Look again";
    });
    return board({ el }, { title: "In shops this week", lead: "What broke in front of shoppers and shop owners. Every shop wears the same version, so one fix helps them all.", aside: look }, body);
  }

  // ── One error ──
  function detail(item, hit = null) {
    const said = trouble();
    const again = (row) => { view.items = view.items.map((one) => (one.id === row.id ? row : one)); draw(); detail(row); changed(); };
    const most = Math.max(1, ...(item.days ?? []).map((d) => d.n));
    const bars = item.days ? el("div", { className: "cr-error-days", role: "img", ariaLabel: `${plural(item.week, "time")} in the last 7 days` }, ...item.days.map((d) => { const bar = el("span", { title: `${d.day}: ${d.n}` }); bar.style.setProperty("--h", String(d.n / most)); if (!d.n) bar.dataset.none = ""; return bar; })) : null;
    const shops = item.shops?.length ? rows({ el }, item.shops.map((s) => ({ mark: "shop", tint: "paper", title: s.name, open: () => { closeDrawer(); openShop(s.shopId); } })), { label: "Shops that met it", shown: 6 }) : null;
    const part = (title, ...body) => el("div", { className: "rp-field" }, el("span", { className: "rp-label", textContent: title }), ...body);
    openDrawer(item.app ? APPS[item.app] : areaOf(item.route), null, [el("div", { className: "cr-write" },
      hit ? el("p", { className: "cr-board-lead", textContent: `Code ${hit.code} was shown ${agoWords(hit.at)}${hit.shop ? ` to ${hit.shop.name}` : ""}.` }) : null,
      el("p", { className: "cr-report-words", textContent: item.message }),
      facts({ el }, [["How often", plural(item.count, "time")], ["Last time", agoWords(item.lastAt)], item.firstAt ? ["First time", agoWords(item.firstAt)] : null, item.fixedAt ? ["Marked fixed", agoWords(item.fixedAt)] : null, item.places?.length ? ["Page", item.places.join(", ")] : null]),
      bars ? part("The last two weeks", bars) : null,
      shops ? part(item.shops.length === 1 ? "The shop that met it" : "Shops that met it", shops) : null,
      item.codes?.length ? part("Codes people were shown", el("p", { className: "cr-board-lead", textContent: item.codes.map((c) => c.code).join(", ") })) : null,
      item.where?.length ? el("details", { className: "cr-fold-plain cr-error-where" }, el("summary", { textContent: "Where in the code" }), el("ul", {}, ...item.where.map((w) => el("li", { textContent: w })))) : null,
      said,
      el("div", { className: "cr-card-actions" },
        press("Copy for Claude", "primary", () => copy(item)),
        item.app ? null : press(item.fixed ? "It isn’t fixed" : "Mark as fixed", "secondary", async (b) => {
          b.disabled = true;
          try { const { item: now } = await api("POST", "/control/errors/state", { id: item.id, fixed: !item.fixed }); say(now.fixed ? "Marked as fixed. It opens again by itself if it comes back." : "It’s open again."); again(now); } catch (failure) { said.textContent = failure.message; b.disabled = false; }
        })))].filter(Boolean)).classList.add("cr-fix");
  }
  return { open };
}
