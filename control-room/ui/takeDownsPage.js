// Inbox › Reports › Taken down (control-room/takeDowns.js): taking one product off a shop's website, telling its owner
// why, and putting it back. One form does it: the product, why, and the letter as it will be sent. Pure DOM through
// the `el` the page passes in; nothing changes until its button is pressed.
import { board, facts, nothing, picks, rows } from "./rows.js";

const SPLIT = (fr) => (fr ? "fr" : "en");
/** Why it comes down: what the page calls it, and the sentence the owner reads, ready to change. */
export const REASONS = Object.freeze({
  banned: { words: "It can’t be sold here", en: "This kind of product can’t be sold on Colophon. Our terms list what can’t.", fr: "Ce type de produit ne peut pas être vendu sur Colophon. Nos conditions en donnent la liste." },
  copied: { words: "It’s somebody else’s work", en: "Somebody told us this is their work, and that you don’t have their permission to sell it.", fr: "Quelqu’un nous a dit qu’il s’agit de son œuvre et que vous n’avez pas sa permission de la vendre." },
  untrue: { words: "It says something untrue", en: "Its page says something that isn’t true, and shoppers could be misled.", fr: "Sa page dit quelque chose qui n’est pas vrai et pourrait tromper les acheteurs." },
  unsafe: { words: "It could hurt somebody", en: "We were told this product may not be safe.", fr: "On nous a signalé que ce produit pourrait ne pas être sans danger." },
  other: { words: "Something else", en: "", fr: "" },
});

const ofShop = (name) => `${name}${/s$/i.test(name) ? "’" : "’s"}`;
/** The letter that goes with it, in the owner's language: what, why, and how to ask us to look again. */
export function downWords({ title, shop, why, owner = "", me, french = false }) {
  return french
    ? { subject: `Nous avons retiré « ${title} » de votre site`, body: `Bonjour${owner ? ` ${owner}` : ""},\n\nNous avons retiré « ${title} » du site de ${shop}.\n\nPourquoi : ${why}\n\nLe produit est toujours dans votre boutique, et vous pouvez le modifier. Les commandes déjà passées ne changent pas. Tous vos autres produits restent en vente.\n\nSi vous l’avez corrigé, ou si vous pensez que nous avons tort, répondez à ce message en nous disant pourquoi. Nous regarderons de nouveau et nous vous répondrons.\n\n${me}` }
    : { subject: `We took “${title}” off your website`, body: `Hi${owner ? ` ${owner}` : ""},\n\nWe took “${title}” off ${ofShop(shop)} website.\n\nWhy: ${why}\n\nThe product is still in your shop, and you can change it. Orders you already have don’t change. Everything else you sell stays on sale.\n\nIf you’ve put it right, or you think we got this wrong, answer this message and tell us why. We’ll look again and write back.\n\n${me}` };
}
export function backWords({ title, shop, owner = "", me, french = false }) {
  return french
    ? { subject: `« ${title} » est de retour sur votre site`, body: `Bonjour${owner ? ` ${owner}` : ""},\n\nNous avons regardé de nouveau, et « ${title} » peut être vendu sur le site de ${shop}. Merci de votre patience.\n\n${me}` }
    : { subject: `“${title}” can go back on your website`, body: `Hi${owner ? ` ${owner}` : ""},\n\nWe looked again, and “${title}” can be sold on ${ofShop(shop)} website. Thank you for your patience.\n\n${me}` };
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** A put-back that stopped halfway: it is finished by pressing it again. */
const halfBack = (item) => item.state === "back" && item.back?.done === false;
/** Where one stands, as [level, words]. */
export function standsAt(item) {
  if (halfBack(item)) return ["warn", "Not back yet"];
  if (item.state === "back") return ["good", "Put back"];
  if (item.gone) return ["none", "The owner deleted it"];
  if (item.onSale) return ["bad", "On sale again"];
  if (item.copy) return ["bad", "A copy is on sale"];
  if (item.answered) return ["warn", "They wrote back"];
  return ["none", "Off sale"];
}

export function createTakeDownsPage({ el, api, host, addButton, day, unread, waiting, say, openDrawer, closeDrawer, openShop, openTicket, changed, ownerOf = () => "", me = () => "" }) {
  let view = null;
  let shown = "down";
  const press = (words, tone, onPress, more = {}) => { const b = el("button", { type: "button", className: `rp-btn rp-btn-${tone}`, textContent: words, ...more }); if (onPress) b.addEventListener("click", () => onPress(b)); return b; };
  const trouble = () => el("p", { className: "cr-fix-said", role: "alert" });
  const trying = (said, work) => async (b) => { b.disabled = true; said.textContent = ""; try { await work(); } catch (failure) { said.textContent = failure.message; b.disabled = false; } };
  const field = (words, control, hint = null) => el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: words }), control, hint ? el("span", { className: "rp-hint", textContent: hint }) : null);
  const call = (path, body) => api("POST", `/control/take-downs/${path}`, body);
  const mine = () => me() || "Colophon";
  /** What to say when the email didn't leave with the press: it waits (services/email/waiting.js), or it didn't go. */
  const mailed = (done) => (done.told ? " The owner has your email." : done.waits ? " Your email is waiting, and goes when email works." : done.problem ? ` The email didn’t go: ${done.problem}` : "");
  const link = (address, words = address) => (address ? el("a", { href: address, target: "_blank", rel: "noopener noreferrer nofollow", textContent: words }) : words);
  const photo = (address) => (address ? el("img", { className: "cr-product-photo", src: address, alt: "", loading: "lazy", referrerPolicy: "no-referrer" }) : null);

  async function open(id = null) {
    if (!view) host.replaceChildren(waiting());
    try {
      view = await api("GET", "/control/take-downs");
      draw();
      const one = id && view.items.find((item) => item.id === id);
      if (one) detail(one);
    } catch (failure) { unread(host, "What was taken down couldn’t be read", failure, () => open(id)); }
  }

  function draw() {
    const groups = { down: view.items.filter((item) => item.state === "down" || halfBack(item)), back: view.items.filter((item) => item.state === "back" && !halfBack(item)) };
    if (!groups[shown].length) shown = groups.down.length || !groups.back.length ? "down" : "back";
    const order = (item) => (item.onSale || item.copy || halfBack(item) ? 0 : item.answered ? 1 : 2);
    const list = el("div", {});
    const fill = () => list.replaceChildren(groups[shown].length ? rows({ el }, [...groups[shown]].sort((a, b) => order(a) - order(b) || b.at.localeCompare(a.at)).map((item) => {
      const [level, words] = standsAt(item);
      return { shop: { name: item.shopName, website: item.website }, title: item.title, open: () => detail(item), sub: `${item.shopName}. ${item.state === "back" ? `Put back ${day(item.back?.at ?? item.at)}` : `Since ${day(item.at)}`}`, level, words };
    }), { label: "Products", shown: 20 }) : nothing({ el }, shown === "back" ? "Nothing was put back yet" : "Nothing is taken down", "When a product breaks the rules, take it down here. The rest of the shop stays open."));
    fill();
    host.replaceChildren(...[
      view.look.length ? board({ el }, { title: plural(view.look.length, "product") + " to look at", tint: "apricot", lead: "Their words are on the list of what can’t be sold. Most turn out to be fine." },
        rows({ el }, view.look.map((flag) => ({ shop: { name: flag.shopName, website: flag.website }, title: flag.title, open: () => look(flag), sub: `${flag.shopName}. ${flag.found}`, action: press("Look", "secondary", () => look(flag)) })), { label: "To look at", shown: 10 })) : null,
      board({ el }, { title: "Taken down", aside: view.items.length ? picks({ el }, [{ id: "down", words: "Off sale", n: groups.down.length }, { id: "back", words: "Put back", n: groups.back.length }], shown, (id) => { shown = id; fill(); }) : null }, list),
    ].filter(Boolean));
  }

  /** One the weekly look found: what it says, then fine or down. */
  async function look(flag) {
    const said = trouble();
    const about = el("div", {}, el("p", { className: "cr-board-lead", textContent: "Reading the product…" }));
    openDrawer(flag.title, null, [about, said]).classList.add("cr-fix");
    try {
      const { shop, products: [product] } = await call("find", { shopId: flag.shopId, productId: flag.productId });
      const fine = press("It’s fine", "secondary", trying(said, async () => { await api("POST", "/control/banned-clear", { shopId: flag.shopId, key: flag.key }); closeDrawer(); say("It won’t come up again unless its words change."); changed(); await open(); }));
      about.replaceChildren(product ? productCard(product, shop) : nothing({ el }, "The owner has deleted it"), facts({ el }, [["The words", flag.found]]),
        el("div", { className: "cr-card-actions" }, product ? press("Take it down", "primary", () => form({ shop, product, reason: "banned" })) : null, fine));
    } catch (failure) { about.replaceChildren(); said.textContent = failure.message; }
  }

  const productCard = (product, shop) => el("div", { className: "cr-product" }, photo(product.photo), el("div", {}, el("h3", { textContent: product.title }),
    el("p", { textContent: `${shop.name}. ${product.down ? "Taken down" : product.onSale ? "On sale" : "Not on sale"}` }), product.words ? el("p", { textContent: product.words }) : null, product.address ? el("p", {}, link(product.address, "See its page")) : null));

  /** Finding the product: its page's address says it all; otherwise the shop, then its name. */
  function find({ q = "", reportId = null, after = null, shopId = null } = {}) {
    const said = trouble();
    const box = el("input", { className: "rp-input", type: "search", value: q, autocomplete: "off", placeholder: "Paste its page’s address" });
    const which = el("select", { className: "rp-select" });
    const shopField = field("Which shop?", which);
    shopField.hidden = true;
    const found = el("div", {});
    let turn = 0;
    const run = async () => {
      const mineTurn = ++turn;
      said.textContent = "";
      try {
        const answer = await call("find", { q: box.value, shopId: which.value || shopId });
        if (mineTurn !== turn) return;
        if (!answer.shop) {
          which.replaceChildren(el("option", { value: "", textContent: "Choose a shop" }), ...answer.shops.map((shop) => el("option", { value: shop.shopId, textContent: shop.name })));
          shopField.hidden = false;
          return found.replaceChildren(/[./]/.test(box.value.trim()) ? el("p", { className: "cr-board-lead", textContent: "That address isn’t one of your shops’. Choose the shop instead." }) : "");
        }
        found.replaceChildren(answer.products.length ? rows({ el }, answer.products.map((product) => ({
          picture: photo(product.photo) ?? undefined, ...(product.photo ? {} : { mark: "box" }), title: product.title, sub: product.down ? "Already taken down" : product.onSale ? "On sale" : "Not on sale",
          action: product.down ? null : press("Choose", "secondary", () => form({ shop: answer.shop, product, reportId, after })),
        })), { label: "Products" }) : el("p", { className: "cr-board-lead", textContent: answer.read ? `Not among the first ${answer.read.toLocaleString("en-CA")} products of ${answer.shop.name}. Paste the address of the product’s own page.` : `${answer.shop.name} has no product like that.` }), answer.more ? el("p", { className: "rp-hint", textContent: `${answer.more} more. Type more of its name.` }) : "");
      } catch (failure) { if (mineTurn === turn) said.textContent = failure.message; }
    };
    let wait = 0;
    box.addEventListener("input", () => { clearTimeout(wait); wait = setTimeout(run, 350); });
    which.addEventListener("change", () => { box.placeholder = "Its name"; if (/^https?:/i.test(box.value)) box.value = ""; run(); });
    openDrawer("Which product?", null, [el("div", { className: "cr-write" }, field("The product", box), shopField, found, said)]).classList.add("cr-fix");
    run();
    box.focus();
  }

  /** The decision: why, and the letter as it will be sent. */
  function form({ shop, product, reason = "banned", why: given = null, reportId = null, after = null }) {
    const lang = SPLIT(shop.french);
    const owner = ownerOf(shop.shopId);
    let picked = reason;
    let ownWhy = Boolean(given);
    let ownLetter = false;
    let said1 = given ?? REASONS[picked][lang];
    const why = el("textarea", { className: "rp-input", rows: 2, maxLength: 400, value: given ?? REASONS[picked][lang] });
    const words = () => downWords({ title: product.title, shop: shop.name, why: why.value.trim(), owner, me: mine(), french: shop.french });
    const subject = el("input", { className: "rp-input", maxLength: 140, value: words().subject });
    const letter = el("textarea", { className: "rp-input", rows: 15, maxLength: 5000, value: words().body });
    const tell = el("input", { type: "checkbox", checked: !shop.testShop, disabled: shop.testShop });
    const said = trouble();
    const go = el("button", { type: "submit", className: "rp-btn rp-btn-danger" });
    const mail = el("div", { className: "cr-write-part" }, field("Subject", subject), field(shop.french ? "Your email, in French" : "Your email", letter));
    // A letter already changed keeps the owner's words: only its "why" follows, so the two never say different things.
    const show = () => { if (!ownLetter) letter.value = words().body; else if (said1 && why.value.trim()) letter.value = letter.value.replace(said1, () => why.value.trim()); said1 = why.value.trim() || said1; mail.hidden = !tell.checked; go.textContent = tell.checked ? "Take it down and tell them" : "Take it down"; };
    why.addEventListener("change", () => { ownWhy = true; show(); });
    why.addEventListener("input", () => { ownWhy = true; if (!ownLetter) show(); });
    letter.addEventListener("input", () => { ownLetter = true; });
    tell.addEventListener("change", show);
    const body = el("form", { className: "cr-write", noValidate: true }, productCard(product, shop),
      shop.before ? el("p", { className: "rp-hint", textContent: `${shop.name} had ${plural(shop.before, "product")} taken down in the last year.` }) : null,
      el("div", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "Why?" }), picks({ el }, Object.entries(REASONS).map(([id, one]) => ({ id, words: one.words })), picked, (id) => { picked = id; if (!ownWhy || !why.value.trim()) { why.value = REASONS[id][lang]; ownWhy = false; } show(); if (id === "other") why.focus(); }, "Why")),
      field("What the owner reads on the product", why),
      el("label", { className: "rp-check" }, tell, el("span", { textContent: shop.testShop ? "A test shop has no owner to write to" : `Write to ${owner || "the owner"}` })), mail,
      el("p", { className: "rp-hint", textContent: `Nobody new can buy it on the website, and it leaves its pages within minutes.${product.sets?.length ? ` Sets it’s part of stop selling too: ${product.sets.join(", ")}.` : ""} The shop can still sell it in person. Nothing is deleted, and you can put it back.` }), said, el("div", { className: "cr-write-foot" }, go));
    body.addEventListener("submit", async (event) => {
      event.preventDefault();
      go.disabled = true; said.textContent = "";
      try {
        const done = await call("down", { shopId: shop.shopId, productId: product.productId, reason: picked, why: why.value, tell: tell.checked, subject: subject.value, body: letter.value, reportId });
        closeDrawer();
        say(`“${product.title}” is off sale.${mailed(done)}`);
        changed();
        if (after) await after(); else await open();
      } catch (failure) { said.textContent = failure.message; go.disabled = false; }
    });
    show();
    openDrawer("Take it down", null, [body]).classList.add("cr-fix");
  }

  function detail(item) {
    const said = trouble();
    const [, words] = standsAt(item);
    const steps = (item.history ?? []).map((step) => `${day(step.at)}: ${{ down: "Taken down", back: "Put back", again: "Taken off sale again" }[step.what] ?? step.what}, by ${step.by}`);
    const actions = item.state === "down" ? [
      item.onSale ? press("Take it off again", "primary", trying(said, async () => { await call("again", { id: item.id }); closeDrawer(); say(`“${item.title}” is off sale again.`); changed(); await open(); })) : null,
      item.copy ? press("Look at the copy", item.onSale ? "secondary" : "primary", trying(said, async () => { const { shop, products: [product] } = await call("find", { shopId: item.shopId, productId: item.copy.productId }); if (!product) throw new Error("The copy isn’t there any more."); form({ shop, product, reason: item.reason, why: item.why }); })) : null,
      !item.ticketId && !item.testShop && !item.gone ? press("Tell the owner why", "secondary", () => tellOwner(item)) : null,
      item.ticketId ? press(item.answered ? "Read their answer" : "See your email", item.answered && !item.onSale ? "primary" : "secondary", () => { closeDrawer(); openTicket(item.ticketId); }) : null,
      item.gone ? null : press("Put it back", "secondary", () => putBack(item)),
    ] : halfBack(item) ? [press("Finish putting it back", "primary", () => putBack(item))] : [];
    openDrawer(item.title, null, [
      facts({ el }, [["Shop", item.shopName], ["Now", words], ["Why", item.why], item.address ? ["Its page", link(item.address, "Open it")] : null, item.state === "back" && !halfBack(item) && item.back?.onSale === false ? ["On sale", "Not yet: it wasn’t on sale before, or the owner changed it since"] : null]),
      el("ul", { className: "cr-steps-taken" }, ...steps.map((words) => el("li", { textContent: words }))),
      said, el("div", { className: "cr-card-actions" }, ...actions, press(`See ${item.shopName}`, "ghost", () => { closeDrawer(); openShop(item.shopId); })),
    ]).classList.add("cr-fix");
  }

  /** The letter alone, for one taken down without it. */
  function tellOwner(item) {
    const made = downWords({ title: item.title, shop: item.shopName, why: item.why, owner: ownerOf(item.shopId), me: mine(), french: item.french });
    const subject = el("input", { className: "rp-input", maxLength: 140, value: made.subject });
    const letter = el("textarea", { className: "rp-input", rows: 15, maxLength: 5000, value: made.body });
    const said = trouble();
    const go = el("button", { type: "submit", className: "rp-btn rp-btn-primary", textContent: "Send" });
    const body = el("form", { className: "cr-write", noValidate: true }, field("Subject", subject), field(item.french ? "Your email, in French" : "Your email", letter), said, el("div", { className: "cr-write-foot" }, go));
    body.addEventListener("submit", async (event) => {
      event.preventDefault();
      go.disabled = true; said.textContent = "";
      try {
        const done = await call("down", { shopId: item.shopId, productId: item.productId, reason: item.reason, why: item.why, tell: true, subject: subject.value, body: letter.value });
        closeDrawer(); say(mailed(done).trim()); await open();
      } catch (failure) { said.textContent = failure.message; go.disabled = false; }
    });
    openDrawer("Tell the owner why", null, [body]).classList.add("cr-fix");
  }

  function putBack(item) {
    const made = backWords({ title: item.title, shop: item.shopName, owner: ownerOf(item.shopId), me: mine(), french: item.french });
    const subject = el("input", { className: "rp-input", maxLength: 140, value: made.subject });
    const letter = el("textarea", { className: "rp-input", rows: 7, maxLength: 5000, value: made.body });
    const tell = el("input", { type: "checkbox", checked: !item.testShop, disabled: item.testShop });
    const mail = el("div", { className: "cr-write-part" }, field("Subject", subject), field(item.french ? "Your email, in French" : "Your email", letter));
    const said = trouble();
    const go = el("button", { type: "submit", className: "rp-btn rp-btn-primary" });
    const show = () => { mail.hidden = !tell.checked; go.textContent = tell.checked ? "Put it back and tell them" : "Put it back"; };
    tell.addEventListener("change", show);
    show();
    const body = el("form", { className: "cr-write", noValidate: true }, el("p", { textContent: item.was === "published" ? `“${item.title}” goes back on sale at ${item.shopName}, as the owner has it now.` : `${item.shopName} can put “${item.title}” on sale again.` }),
      el("label", { className: "rp-check" }, tell, el("span", { textContent: item.testShop ? "A test shop has no owner to write to" : "Write to the owner" })), mail, said, el("div", { className: "cr-write-foot" }, go));
    body.addEventListener("submit", async (event) => {
      event.preventDefault();
      go.disabled = true; said.textContent = "";
      try {
        const done = await call("back", { id: item.id, tell: tell.checked, subject: subject.value, body: letter.value });
        closeDrawer();
        say(`${done.onSale ? `“${item.title}” is back on sale` : `${item.shopName} can sell “${item.title}” again`}.${mailed(done)}`);
        changed(); await open();
      } catch (failure) { said.textContent = failure.message; go.disabled = false; }
    });
    openDrawer("Put it back", null, [body]).classList.add("cr-fix");
  }

  addButton?.addEventListener("click", () => find());
  return { open, find };
}
