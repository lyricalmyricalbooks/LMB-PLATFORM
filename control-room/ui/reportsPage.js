// Inbox › Reports (control-room/reports.js): what people say is wrong with a shop, oldest unlooked-at first. One opens in the
// side panel: what they said, the page they mean, how often this shop was reported, then the two things to do: ask the
// owner, and say what you decided (which writes to the one who reported). Pure DOM through the `el` the page passes in.
import { OTHER, REPORT_KINDS } from "../../waitlist/reportKinds.js";
import { blank, board, facts, picks, rows } from "./rows.js";

const kindOf = (row) => REPORT_KINDS.find((k) => k.id === row.kind) ?? REPORT_KINDS.at(-1);
export const kindWords = (row) => (row.kind === OTHER && row.other ? row.other : kindOf(row).desk);
const STATE = { new: ["warn", "To look at"], asked: ["none", "Asked the owner"], closed: ["good", "Closed"] };
export const DECIDED = Object.freeze({ fixed: "The shop fixed it", nothing: "Nothing was wrong", removed: "The product was taken down", closed: "The shop was closed", other: "Something else" });

/** What the person who reported is told, ready to change. In their language. */
export function answerWords(row, decision, me) {
  const shop = row.shopName ?? row.shop;
  const fr = row.lang === "fr";
  const lines = fr
    ? { fixed: `Nous en avons parlé à ${shop}, et la boutique a corrigé ce que vous avez signalé.`, nothing: `Nous avons examiné ${shop} et nous n’avons rien trouvé qui enfreint nos règles.`, removed: `Nous avons examiné ce que vous avez signalé, et ${shop} ne le vend plus.`, closed: `Nous avons examiné ${shop} et nous avons fermé la boutique.`, other: "" }
    : { fixed: `We spoke to ${shop}, and it has put right what you told us about.`, nothing: `We looked at ${shop} and found nothing that breaks our rules.`, removed: `We looked at what you told us about, and ${shop} no longer sells it.`, closed: `We looked at ${shop} and have closed the shop.`, other: "" };
  return `${lines[decision]}${lines[decision] ? "\n\n" : ""}${me}`;
}

/** The first note to the shop's owner. It says what was reported, never by whom; for copied work the law asks us to pass the claim on. */
export function askWords(row) {
  return (owner, me) => ({
    subject: "Somebody told us about your shop",
    body: `Hi${owner ? ` ${owner}` : ""},\n\nSomebody wrote to us about your shop${row.page ? `, about this page: ${row.page}` : ""}.\n\nThey say:\n“${row.words}”\n\nCan you tell me your side? If something needs to change, please change it and let me know.\n\n${me}`,
  });
}

export function createReportsPage({ el, api, host, day, unread, waiting, say, openDrawer, closeDrawer, openShop, writeTo, changed, me = () => "", takeDown = null }) {
  let view = null;
  let shown = "open";
  const press = (words, tone, onPress) => { const b = el("button", { type: "button", className: `rp-btn rp-btn-${tone}`, textContent: words }); b.addEventListener("click", () => onPress(b)); return b; };
  const safe = (address) => { try { const url = new URL(/^https?:\/\//i.test(address) ? address : `https://${address}`); return ["https:", "http:"].includes(url.protocol) && url.hostname.includes(".") ? url.href : null; } catch { return null; } };
  const link = (address) => { const href = safe(address); return href ? el("a", { href, target: "_blank", rel: "noopener noreferrer nofollow", textContent: address }) : address; };

  async function open(id = null) {
    if (!view) host.replaceChildren(waiting());
    try {
      view = await api("GET", "/control/reports");
      draw();
      const one = id && view.items.find((row) => row.id === id);
      if (one) detail(one);
    } catch (failure) { unread(host, "Reports couldn’t be read", failure, () => open(id)); }
  }

  function draw() {
    if (!view.items.length) return host.replaceChildren(blank({ el }, { art: "letterbox", tint: "sky", title: "Nobody has reported a shop", words: "Anyone can, from Report a shop at the foot of Colophon’s website. What they say comes here." }));
    const groups = { open: view.items.filter((row) => row.state !== "closed"), closed: view.items.filter((row) => row.state === "closed") };
    const list = el("div", {});
    const fill = () => {
      const some = groups[shown];
      list.replaceChildren(some.length ? rows({ el }, some.map((row) => {
        const [level, words] = STATE[row.state];
        return {
          ...(row.shopName ? { shop: { name: row.shopName, website: row.website } } : { mark: "globe", tint: "paper" }), title: row.shopName ?? row.shop, open: () => detail(row),
          sub: `${kindWords(row)}. ${day(row.at)}${row.before ? `, reported ${row.before === 1 ? "once" : `${row.before} times`} before` : ""}`,
          level: row.state === "new" && kindOf(row).first ? "bad" : level, words: row.state === "closed" ? (row.decision === "other" && row.decidedOther) || DECIDED[row.decision] || words : row.state === "new" && kindOf(row).first ? "Look at it first" : words,
        };
      }), { label: "Reports", shown: 20 }) : el("p", { className: "cr-board-lead", textContent: shown === "open" ? "Nothing to look at." : "Nothing is closed yet." }));
    };
    fill();
    host.replaceChildren(board({ el }, { title: "About a shop", aside: picks({ el }, [{ id: "open", words: "Open", n: groups.open.length }, { id: "closed", words: "Closed", n: groups.closed.length }], shown, (id) => { shown = id; fill(); }) }, list));
  }

  function detail(row) {
    const name = row.shopName ?? row.shop;
    const act = async (path, body, words) => { await api("POST", `/control/reports/${path}`, { id: row.id, ...body }); closeDrawer(); say(words); changed(); await open(); };
    const said = el("p", { className: "cr-fix-said", role: "alert" });
    const quietly = (work) => async (b) => { b.disabled = true; said.textContent = ""; try { await work(); } catch (failure) { said.textContent = failure.message; b.disabled = false; } };
    const body = [
      el("blockquote", { className: "cr-report-words", textContent: row.words }),
      facts({ el }, [
        ["About", kindWords(row)], row.page ? ["The page", link(row.page)] : null, row.shopName ? null : ["What they wrote", link(row.shop)],
        ["From", row.email ? `${row.name ? `${row.name}, ` : ""}${row.email}` : "Forgotten, a year after it was closed"], ["Sent", day(row.at)],
        row.before ? ["Before this", `Reported ${row.before === 1 ? "once" : `${row.before} times`} in a year`] : null,
        row.decided ? ["You decided", `${(row.decision === "other" && row.decidedOther) || DECIDED[row.decision]}, ${day(row.decided.at)}`] : null, row.decided?.told ? ["You told them", row.decided.words] : null,
      ]),
    ];
    if (!row.shopName && row.state !== "closed") {
      const which = el("select", { className: "rp-select" }, el("option", { value: "", textContent: "Not one of mine" }), ...view.shops.map((shop) => el("option", { value: shop.shopId, textContent: shop.name })));
      which.addEventListener("change", async () => {
        if (!which.value) return;
        try { await api("POST", "/control/reports/shop", { id: row.id, shopId: which.value }); await open(row.id); } catch (failure) { said.textContent = failure.message; }
      });
      body.push(el("label", { className: "rp-field cr-report-shop" }, el("span", { className: "rp-label", textContent: "No shop has that address. Is it one of these?" }), which));
    }
    if (row.state === "closed") body.push(said, el("div", { className: "cr-write-foot" }, press("Open it again", "secondary", quietly(() => act("open", {}, "The report is open again.")))));
    else {
      body.push(said, el("div", { className: "cr-card-actions" },
        row.shopId ? press("Ask the owner", row.state === "new" ? "primary" : "secondary", () => ask(row)) : null,
        press("Decide", row.shopId && row.state === "new" ? "secondary" : "primary", () => decide(row)),
        // Down first, then the answer to whoever reported it, ready with what was done.
        row.shopId && takeDown ? press("Take a product down", "secondary", () => takeDown({ q: row.page || "", shopId: row.shopId, reportId: row.id, after: async () => { await open(); decide(row, "removed"); } })) : null,
        row.shopId ? press(`See ${name}`, "ghost", () => { closeDrawer(); openShop(row.shopId); }) : null));
    }
    openDrawer(name, null, body).classList.add("cr-fix");
  }

  function ask(row) {
    writeTo({ shopId: row.shopId, name: row.shopName }, askWords(row), async () => {
      try { await api("POST", "/control/reports/note", { id: row.id }); changed(); await open(); } catch (failure) { say(failure.message); }
    });
  }

  function decide(row, picked = "fixed") {
    const mine = me() || "Colophon";
    let decision = picked;
    let touched = false;
    const other = el("input", { className: "rp-input", maxLength: 120 });
    const otherField = el("label", { className: "rp-field", hidden: true }, el("span", { className: "rp-label", textContent: "What you decided" }), other);
    const words = el("textarea", { className: "rp-input", rows: 6, maxLength: 3000, value: answerWords(row, decision, mine) });
    words.addEventListener("input", () => { touched = true; });
    const tell = el("input", { type: "checkbox", checked: Boolean(row.email) });
    const wordsField = el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: `Your answer to ${row.name || "them"}${row.lang === "fr" ? ", in French" : ""}` }), words);
    const go = el("button", { type: "submit", className: "rp-btn rp-btn-primary" });
    const closing = el("p", { className: "rp-hint", hidden: true }, "This doesn’t close the shop. Do that from the shop’s own page, under More.");
    const show = () => {
      otherField.hidden = decision !== "other"; closing.hidden = decision !== "closed" || row.shopClosed;
      wordsField.hidden = !tell.checked; go.textContent = tell.checked ? "Send and close it" : "Close it";
      if (!touched) words.value = answerWords(row, decision, mine);
    };
    tell.addEventListener("change", show);
    const said = el("p", { className: "cr-fix-said", role: "alert" });
    const form = el("form", { className: "cr-write", noValidate: true },
      el("div", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "What did you decide?" }), picks({ el }, Object.entries(DECIDED).map(([id, text]) => ({ id, words: text })), decision, (id) => { decision = id; show(); }, "What you decided")),
      otherField, closing, row.email ? el("label", { className: "rp-check" }, tell, el("span", { textContent: `Tell ${row.name || "the person who wrote"}` })) : null, wordsField, said, el("div", { className: "cr-write-foot" }, go));
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      go.disabled = true; said.textContent = "";
      try {
        const done = await api("POST", "/control/reports/close", { id: row.id, decision, other: other.value, words: words.value, tell: tell.checked });
        closeDrawer(); say(done.told ? "The report is closed, and they have your answer." : "The report is closed."); changed(); await open();
      } catch (failure) { said.textContent = failure.message; go.disabled = false; }
    });
    show();
    openDrawer("What did you decide?", null, [form]).classList.add("cr-fix");
  }
  return { open };
}
