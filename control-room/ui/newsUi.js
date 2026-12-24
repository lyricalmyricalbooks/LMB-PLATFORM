// Inbox › Sent to shops (control-room/messages.js): news with a headline, a picture and perhaps a button, beside a shop's
// Home as its owner will see it, and under it what was sent before with how many shops saw it.
import { NEWS_ART, MAX_PHOTO } from "../newsArt.js";
import { bar } from "./tiles.js";

const plural = (n, one) => `${n.toLocaleString("en")} ${one}${n === 1 ? "" : "s"}`;
const day = (days) => { const d = new Date(Date.now() + days * 86_400_000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** The tile as a shop's Home draws it (apps/shop overview/NewsTile.tsx). */
export function newsTile({ el }, { title, words, picture, tint, button = "" }) {
  return el("div", { className: "cr-news", dataset: { tint } },
    el("div", { className: "cr-news-words" }, el("b", { textContent: title }), el("p", { textContent: words }), button ? el("span", { className: "cr-news-go", textContent: button }) : null),
    picture ? el("img", { src: picture, alt: "", ...(picture.startsWith("data:image/jpeg") ? { className: "cr-news-photo" } : {}) }) : null);
}

/** A photo from this computer, made small enough to travel with the message. */
async function smallPhoto(file) {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 720 / image.width, 720 / image.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.82, 0.68, 0.5, 0.35]) { const src = canvas.toDataURL("image/jpeg", quality); if (src.length <= MAX_PHOTO) return src; }
  throw new Error("too large");
}

/** The form, and what goes beside it: { form, preview }. */
export function buildNews({ el, places, reach, shops, noticeWords, owner, onSend, askYes }) {
  const field = (words, control, hint = null) => el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: words }), control, hint ? el("span", { className: "rp-hint", textContent: hint }) : null);
  const group = (words, control) => el("fieldset", { className: "cr-news-set" }, el("legend", { className: "rp-label", textContent: words }), control);
  const pick = (value, words, more = {}) => el("option", { value, textContent: words, ...more });
  const title = el("input", { className: "rp-input", required: true, maxLength: 70, placeholder: "Send a gift card by email" });
  const words = el("textarea", { className: "rp-textarea", required: true, maxLength: 400, rows: 3, placeholder: "Pick a day and it arrives by itself. It’s under Marketing, in Gift cards." });

  // The picture: one of the drawings, or a photo.
  let picture = { id: NEWS_ART[0].id, src: NEWS_ART[0].src, tint: NEWS_ART[0].tint };
  const swatches = el("div", { className: "cr-news-art", role: "radiogroup", ariaLabel: "Picture" });
  const choose = (button, next) => { picture = next; for (const one of swatches.children) one.setAttribute("aria-checked", String(one === button)); paint(); };
  for (const art of NEWS_ART) {
    const b = el("button", { type: "button", role: "radio", ariaLabel: art.name, title: art.name, dataset: { tint: art.tint } }, el("img", { src: art.src, alt: "" }));
    b.setAttribute("aria-checked", String(art.id === picture.id));
    b.addEventListener("click", () => choose(b, { id: art.id, src: art.src, tint: art.tint }));
    swatches.append(b);
  }
  const file = el("input", { type: "file", accept: "image/*", hidden: true });
  const photo = el("button", { type: "button", className: "cr-link-btn", textContent: "Use a photo of your own" });
  photo.addEventListener("click", () => file.click());
  file.addEventListener("change", async () => {
    if (!file.files[0]) return;
    try { const src = await smallPhoto(file.files[0]); choose(null, { id: src, src, tint: "sky" }); said.textContent = ""; } catch { said.textContent = "That file wouldn’t open as a photo. Try another one."; }
    file.value = "";
  });

  // The button on it: nowhere, a page of their admin, or any address.
  const to = el("select", { className: "rp-select" }, pick("", "No button"), ...places.map((p) => pick(p.id, `Opens ${p.words}`)), pick("other", "Other: a web address"));
  const goWords = el("input", { className: "rp-input", maxLength: 24, value: "Try it" });
  const goTo = el("input", { className: "rp-input", type: "url", placeholder: "https://", pattern: "https://.*" });
  const goFields = el("div", { className: "cr-form-grid", hidden: true }, field("Words on the button", goWords), field("Address", goTo));
  to.addEventListener("change", () => { goFields.hidden = !to.value; goTo.closest("label").hidden = to.value !== "other"; goTo.required = to.value === "other"; paint(); });
  goTo.closest("label").hidden = true;

  // Who sees it.
  const AUDIENCES = [["all", "Every shop", { all: true }], ["products", "Sells products", { sells: "products" }], ["services", "Takes bookings", { sells: "services" }], ["tests", "Test shops", { tests: true }], ["other", "Other", null]];
  let who = "all";
  const ticks = el("div", { className: "cr-news-shops", hidden: true }, ...shops.map((s) => el("label", { className: "rp-check" }, el("input", { type: "checkbox", value: s.shopId }), s.pressName)));
  const ticked = () => [...ticks.querySelectorAll("input:checked")].map((box) => box.value);
  ticks.addEventListener("change", () => paint());
  const pills = el("div", { className: "cr-picks", role: "group", ariaLabel: "Who sees it" }, ...AUDIENCES.map(([id, name]) => {
    const b = el("button", { type: "button", ariaPressed: String(id === who), textContent: name });
    b.addEventListener("click", () => { who = id; for (const one of pills.children) one.setAttribute("aria-pressed", String(one === b)); ticks.hidden = id !== "other"; paint(); });
    return b;
  }));
  const reaches = () => (who === "other" ? ticked().length : reach[who] ?? 0);

  // Rarely changed.
  const until = el("input", { className: "rp-input", type: "date", required: true, value: day(30), min: day(0), max: day(59) });
  const from = el("input", { className: "rp-input", type: "date", min: day(0), max: day(58) });
  const byEmail = el("input", { type: "checkbox" });
  const promised = el("select", { className: "rp-select" }, pick("", "No"), ...Object.entries(noticeWords).map(([id, name]) => pick(id, `Yes, ${name}`)));
  const effect = el("input", { className: "rp-input", type: "date", min: day(30) });
  const effectField = field("When does the change start?", effect, "At least 30 days after it goes up.");
  effectField.hidden = true;
  promised.addEventListener("change", () => {
    effectField.hidden = !promised.value;
    effect.required = Boolean(promised.value);
    byEmail.checked = byEmail.checked || Boolean(promised.value);
    byEmail.disabled = Boolean(promised.value); // a promised notice is always emailed
  });

  const send = el("button", { type: "submit", className: "rp-btn rp-btn-primary" });
  const tryIt = el("button", { type: "button", className: "rp-btn rp-btn-secondary", textContent: "Try on your test shops" });
  const said = el("p", { className: "cr-fix-said", role: "status" });
  const home = el("div", { className: "cr-news-home" });
  const form = el("form", { className: "cr-news-form cr-write" },
    el("div", {}, el("h2", { textContent: "Tell your shops something new" }), el("p", { className: "cr-board-lead", textContent: "It shows on their Home until they close it." })),
    field("Headline", title), field("Words", words), group("Picture", el("div", {}, swatches, photo, file)), field("Button", to), goFields, group("Who sees it", el("div", {}, pills, ticks)),
    el("details", { className: "cr-fold-plain" }, el("summary", { textContent: "More choices" }), el("div", { className: "cr-write-more" },
      el("label", { className: "rp-check" }, byEmail, "Email it to the owners too"),
      el("div", { className: "cr-form-grid" }, field("Until", until), field("Goes up on", from, "Empty means now.")),
      field("Is it a notice the terms promise?", promised, "Shops get 30 days’ notice by email of these, and it also shows at the top of every page."), effectField)),
    said, el("div", { className: "cr-write-foot" }, send, tryIt));

  function paint() {
    const n = reaches();
    send.textContent = n ? `Send to ${plural(n, "shop")}` : who === "other" ? "Tick the shops that see it" : "No shop to send it to";
    send.disabled = !n;
    tryIt.hidden = !reach.tests || who === "tests";
    home.replaceChildren(el("p", { className: "cr-news-hello", textContent: `Good morning${owner ? `, ${owner}` : ""}` }),
      newsTile({ el }, { title: title.value.trim() || title.placeholder, words: words.value.trim() || words.placeholder, picture: picture.src, tint: picture.tint, button: to.value ? goWords.value.trim() || "Have a look" : "" }),
      el("div", { className: "cr-news-rest", ariaHidden: "true" }, el("div", {}, el("span", { textContent: "Orders to pack" }), el("b", { textContent: "4" })), el("div", {}, el("span", { textContent: "This week" }), el("b", { textContent: "$612" }))));
  }
  for (const input of [title, words, goWords]) input.addEventListener("input", paint);

  const message = (audience, end) => ({
    words: words.value, level: byEmail.checked ? "important" : "info", audience, card: { title: title.value, picture: picture.id, ...(to.value ? { button: { words: goWords.value, to: to.value === "other" ? goTo.value : to.value } } : {}) },
    startsAt: from.value && from.value !== day(0) ? new Date(`${from.value}T06:00:00`).toISOString() : undefined, endsAt: new Date(`${end}T23:59:00`).toISOString(),
    ...(promised.value ? { notice: promised.value, takesEffect: new Date(`${effect.value}T12:00:00`).toISOString() } : {}),
  });
  const work = async (run) => {
    for (const b of [send, tryIt]) b.disabled = true;
    said.textContent = "Sending…";
    try { said.textContent = await run(); } catch (failure) { said.textContent = failure.message; }
    tryIt.disabled = false;
    paint();
  };
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const n = reaches();
    if (!(await askYes(`Send this to ${plural(n, "shop")}${byEmail.checked ? ", and email it to each owner" : ""}?`, { yes: "Send it" }))) return;
    await work(async () => {
      await onSend(message(who === "other" ? { shopIds: ticked() } : AUDIENCES.find(([id]) => id === who)[2], until.value), { emailed: byEmail.checked });
      form.reset();
      for (const input of [to, promised]) input.dispatchEvent(new Event("change"));
      pills.children[0].click();
      return "Sent.";
    });
  });
  // The same tile, on the test shops only, for a day, and never by email.
  tryIt.addEventListener("click", () => { if (form.reportValidity()) work(async () => { await onSend({ ...message({ tests: true }, day(1)), level: "info", notice: undefined, takesEffect: undefined, startsAt: undefined }, { emailed: false }); return "It’s on your test shops until tomorrow. Open one’s admin to see it."; }); });
  paint();
  return { form, preview: [el("p", { className: "cr-news-cap", textContent: "On a shop’s Home" }), home] };
}

/** One line of "Sent before", for rows.js. */
export function sentRow({ el, message: m, to, shop, when: dateOf, action }) {
  // The year only when it isn't this one.
  const when = (time) => { const d = new Date(time); return d.getFullYear() === new Date().getFullYear() ? `${d.getDate()} ${d.toLocaleDateString("en", { month: "long" })}` : dateOf(time); };
  const dates = m.state === "showing" ? `until ${when(m.endsAt)}` : m.state === "upcoming" ? `goes up ${when(m.startsAt)}` : `came down ${when(m.endedAt ?? m.endsAt)}`;
  if (m.card?.kind === "congrats") return { ...(shop ? { shop: { name: shop.pressName, website: shop.website } } : { mark: "mail", tint: m.card.tint }), title: `${m.card.name}: ${m.card.title[0].toLowerCase()}${m.card.title.slice(1)}`, sub: `Card sent ${when(m.createdAt)}.`, words: m.seen ? "Seen" : "Not seen yet", level: m.seen ? "good" : "none" };
  const base = { title: m.card?.title ?? m.words, sub: `Sent ${when(m.createdAt)} to ${to}${m.level === "important" ? ", also by email" : ""}, ${dates}.`, action };
  if (!m.card) return { mark: "mail", tint: m.state === "showing" ? "mint" : "paper", ...base };
  return { picture: el("span", { className: "cr-news-thumb", dataset: { tint: m.card.tint } }, el("img", { src: m.card.picture, alt: "" })), ...base,
    tag: m.state === "upcoming" ? null : el("span", { className: "cr-news-opened" }, bar({ el }, m.reaches ? (m.seen / m.reaches) * 100 : 0), el("span", { textContent: `${m.seen} of ${m.reaches} saw it${m.card.button ? `, ${m.pressed} tried it` : ""}` })) };
}
