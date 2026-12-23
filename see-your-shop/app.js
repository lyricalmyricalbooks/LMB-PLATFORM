// "See your own shop before you sign up" (item 30, 22 December 2026). Someone types the address of the shop they have on
// the front page; this page reads what any shopper can see there, then shows it in a Colophon website. A site that won't
// be read, or no site at all, takes a name and up to three photos instead. Everything found stays in this browser
// (look.js) until the person signs up. The screens follow the approved design; plain browser JavaScript, no framework.
import { PRODUCT_GROUPS, countryFromTimeZone } from "../signup/form.js";
import { guessCatalogue, lookPreview, orderedStarters, readLook, saveLook, typedAddress } from "./look.js";

const params = new URLSearchParams(location.search);
const french = params.has("lang") ? params.get("lang") === "fr" : /^fr\b/i.test(navigator.language) && !document.referrer.endsWith(location.host + "/");
const t = (en, fr) => (french ? fr : en);
const FRENCH_GROUPS = { clothing: "Vêtements", shoes: "Chaussures", bags: "Sacs et accessoires", jewelry: "Bijoux", art: "Art et affiches", books: "Livres et papeterie", music: "Musique et films", home: "Maison et décoration", beauty: "Beauté et soins", food: "Alimentation", kids: "Enfants et jouets", plants: "Plantes et jardin", craft: "Fournitures d’art", pets: "Animaux", tech: "Technologie", "not-parcel": "Téléchargements et cartes-cadeaux" };
const country = countryFromTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone) === "US" ? "US" : "CA";
const main = document.getElementById("main");
const say = (text) => { document.getElementById("say").textContent = text; };

document.documentElement.lang = french ? "fr-CA" : "en";
document.title = t("See your own shop · Colophon", "Voyez votre propre boutique · Colophon");
for (const link of document.querySelectorAll(".sy-top a")) link.href = french ? "/fr/" : "/";
document.getElementById("close").textContent = t("Close", "Fermer");

let storage = null;
try { storage = localStorage; } catch { /* blocked: keep() says so */ }
const NO_STORAGE = t("Your browser isn’t letting this page keep your shop. Try a normal window, not a private one.", "Votre navigateur empêche cette page de garder votre boutique. Essayez une fenêtre normale, et non privée.");
let look = readLook(storage);
let starters = [];
const startersReady = fetch("/api/starters/gallery").then((r) => r.json()).then((a) => { starters = (a.starters ?? []).filter((s) => s.styles?.length); }).catch(() => {});
/** Goes up with every screen, so work started by an earlier one knows to stop. */
let turn = 0;

/** el("div.name", {attrs}, ...children): text is always text, never markup. */
function el(what, attrs = {}, ...children) {
  const [tag, ...names] = what.split(".");
  const node = document.createElement(tag || "div");
  if (names.length) node.className = names.join(" ");
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (v === true) node.setAttribute(k, "");
    else if (v !== false && v != null) node.setAttribute(k, v);
  }
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}
function screen(node) {
  turn += 1;
  document.querySelector(".sy-seg")?.remove();
  main.replaceChildren(node);
  node.querySelector("h1")?.focus({ preventScroll: true });
  return turn;
}
const title = (text) => el("h1", { tabindex: "-1" }, text);
const link = (text, onclick, more = {}) => el("button.sy-link", { type: "button", onclick, ...more }, text);

/** Keeps the shop in this browser. A shop too big for it is kept with fewer products. */
function keep(next) {
  if (saveLook(storage, next) || saveLook(storage, { ...next, products: (next.products ?? []).slice(0, 12) })) { look = readLook(storage); return true; }
  return false;
}

async function ask(path, body, signal) {
  const response = await fetch(`/api/shop-look/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
  const answer = await response.json().catch(() => ({}));
  if (!response.ok || answer.ok === false) throw Object.assign(new Error(answer.message || ""), { status: response.status });
  return answer;
}

// ── The shop in a frame. The new one loads behind the one showing and takes its place when it has drawn. ──
function shopView() {
  const wait = el("div.sy-wait", {}, t("Putting your shop together…", "Nous préparons votre boutique…"));
  const box = el("div.sy-view", {}, wait);
  let showing = null, coming = null, width = 0;
  const fit = () => {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w) return;
    const scale = width ? w / width : 1;
    for (const f of box.querySelectorAll("iframe")) Object.assign(f.style, { width: `${width || w}px`, height: `${h / scale}px`, transform: scale === 1 ? "" : `scale(${scale})` });
  };
  new ResizeObserver(fit).observe(box);
  return {
    box,
    /** `fixed`: the shop is drawn this wide and shrunk to fit; 0 draws it at the box's own width. */
    show(src, { fixed = 0, name = "" } = {}) {
      width = fixed;
      coming?.remove();
      const frame = coming = el("iframe.coming", { title: name, src });
      box.append(frame);
      fit();
      return drawn(frame).then(() => {
        if (coming !== frame) return false;
        showing?.remove();
        wait.remove();
        frame.classList.remove("coming");
        showing = frame; coming = null;
        return true;
      });
    },
    refit: fit,
  };
}
/** When the shop inside a frame has drawn its first words (or after 15 seconds, whatever it shows). */
async function drawn(frame) {
  for (const until = Date.now() + 15_000; Date.now() < until;) {
    await new Promise((r) => setTimeout(r, 120));
    if (!frame.isConnected) return;
    let doc = null;
    try { doc = frame.contentDocument; } catch { /* still loading */ }
    if (doc?.querySelector("main section, main h1") && doc.body.innerText.trim().length > 40) break;
  }
  await new Promise((r) => setTimeout(r, 350));
}

// ── Which address ──
function askAddress(typed = "", problem = "") {
  const input = el("input", { name: "address", inputmode: "url", autocapitalize: "none", autocomplete: "url", spellcheck: "false", placeholder: t("yourshop.com", "votreboutique.com"), value: typed, "aria-describedby": "address-error" });
  const error = el("p.error", { id: "address-error", role: "alert", hidden: !problem }, problem);
  const form = el("form.sy-form", { id: "address", novalidate: true, onsubmit: (event) => {
    event.preventDefault();
    const address = typedAddress(input.value);
    if (address) return void read(address);
    error.textContent = t("Type an address like yourshop.com.", "Entrez une adresse comme votreboutique.com.");
    error.hidden = false;
    input.focus();
  } }, el("label.sy-field", {}, el("span", {}, t("Your shop’s address", "Adresse de votre boutique")), input), error);
  screen(el("div.sy-two", {},
    el("div.sy-left", {},
      el("div.sy-body", {}, title(t("See your own shop on Colophon", "Voyez votre propre boutique sur Colophon")),
        el("p.sy-sub", {}, t("Type the address of the shop you have now. Free, and no sign-up.", "Entrez l’adresse de votre boutique actuelle. C’est gratuit, sans inscription.")), form),
      el("div.sy-foot", {}, link(t("I don’t have a website yet", "Je n’ai pas encore de site"), () => byHand({ fresh: true })), el("button.sy-go", { type: "submit", form: "address" }, t("Show me", "Voir")))),
    el("div.sy-panel", { "aria-hidden": "true" }, el("div.sy-photos", {}, Array.from({ length: 6 }, () => el("span"))))));
}

// ── Reading it ──
async function read(address) {
  const stop = new AbortController();
  const host = address.split(/[/?#]/)[0].toLowerCase();
  const heading = title(t("Looking at your shop", "Nous regardons votre boutique"));
  const row = (label, words) => { const small = el("small", {}, words); return { li: el("li", {}, el("i", { "aria-hidden": "true" }), el("div", {}, el("b", {}, label), small)), set(state, text) { this.li.className = state; if (text != null) small.textContent = text; } }; };
  const next = t("Next", "Ensuite");
  const rows = { name: row(t("Your name", "Votre nom"), t("Looking…", "Recherche…")), products: row(t("Products and prices", "Produits et prix"), t("Looking…", "Recherche…")), photos: row("Photos", next), shop: row(t("Your new shop", "Votre nouvelle boutique"), next) };
  rows.name.set("now"); rows.products.set("now");
  const tiles = [0, 1].map(() => Array.from({ length: 6 }, () => el("span")));
  const mine = screen(el("div.sy-two", {},
    el("div.sy-left", {},
      el("div.sy-body", {}, heading, el("p.sy-sub", {}, t(`Reading ${host}. This usually takes under a minute.`, `Lecture de ${host}. Cela prend habituellement moins d’une minute.`)),
        el("ul.sy-rows", {}, Object.values(rows).map((r) => r.li)), el("div.sy-photos", { "aria-hidden": "true" }, tiles[1]),
        el("p.sy-note", {}, t("We only read what any shopper can see. Your current shop stays exactly as it is.", "Nous lisons seulement ce que voit votre clientèle. Votre boutique actuelle ne change pas."))),
      el("div.sy-foot", {}, link(t("Stop", "Arrêter"), () => { stop.abort(); askAddress(address); }))),
    el("div.sy-panel", { "aria-hidden": "true" }, el("div.sy-photos", {}, tiles[0]))));
  const gone = () => mine !== turn;

  const naming = ask("name", { address }, stop.signal).then((a) => { if (!gone()) rows.name.set("done", a.name); return a; }, () => null);
  let found;
  try {
    found = await ask("products", { address }, stop.signal);
  } catch (problem) {
    const named = await naming;
    if (gone()) return;
    if (problem.status === 400) return askAddress(address, t(problem.message, "Cette adresse ne semble pas être celle d’une boutique. Vérifiez-la et réessayez."));
    return byHand({ name: named?.name ?? "", busy: problem.status === 429 });
  }
  if (gone()) return;
  const count = `${found.count}${found.more ? "+" : ""}`;
  heading.textContent = found.count === 1 ? t("Found 1 thing so far", "1 article trouvé") : t(`Found ${count} things so far`, `${count} articles trouvés`);
  say(heading.textContent);
  rows.products.set("done", t(`${count} found`, `${count} trouvés`));

  // The photos load now, so the shop opens with them; one that won't load anywhere but its own site is left out.
  const wanted = found.products.filter((p) => p.photos.length).slice(0, 24);
  let done = 0, shown = 0;
  rows.photos.set("now", t(`0 of ${wanted.length}`, `0 sur ${wanted.length}`));
  await Promise.all(wanted.map((product) => new Promise((resolve) => {
    const img = new Image();
    const finish = (ok) => {
      clearTimeout(timer);
      img.onload = img.onerror = null;
      if (!ok) product.photos = product.photos.slice(1);
      else if (shown < 6) { for (const set of tiles) set[shown].style.backgroundImage = `url(${JSON.stringify(img.src)})`; shown += 1; }
      done += 1;
      if (!gone()) rows.photos.set("now", t(`${done} of ${wanted.length}`, `${done} sur ${wanted.length}`));
      resolve();
    };
    const timer = setTimeout(() => finish(false), 8000);
    img.onload = () => finish(img.naturalWidth > 40);
    img.onerror = () => finish(false);
    img.src = product.photos[0];
  })));
  const named = await naming;
  if (gone()) return;
  rows.photos.set("done", wanted.length ? t(`${done} ready`, `${done} prêtes`) : t("None found", "Aucune trouvée"));
  rows.shop.set("now", t("Almost there", "Presque prêt"));
  await startersReady;
  if (gone()) return;
  if (!keep({ ...found, name: named?.name || host, about: named?.about ?? "", address, host: found.host || host, catalogue: guessCatalogue(found.products), photos: [] })) return askAddress(address, NO_STORAGE);
  history.replaceState(null, "", location.pathname + location.search);
  // Products but not one photo: a shop full of empty frames would sell nothing. Ask for a photo or two first.
  if (!found.products.some((p) => p.photos.length)) return byHand({ found: look });
  showShop();
}

// ── A name, up to three photos and what they sell ──
/** The photo as this browser can keep it: at most 1100 pixels, a small file. */
async function smallPhoto(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1100 / Math.max(bitmap.width, bitmap.height));
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
  const pen = canvas.getContext("2d");
  pen.fillStyle = "white";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas.toDataURL("image/jpeg", 0.8);
}

/** `found`: what was read when it had no photos; its name and products are kept, and only the photos are asked for. */
function byHand({ name = "", fresh = false, busy = false, found = null } = {}) {
  const before = found ?? (look && !look.address && fresh ? look : null);
  const photos = [...(before?.photos ?? [])];
  const nameBox = el("input", { name: "shop", maxlength: "60", autocomplete: "organization", value: before?.name ?? name, "aria-describedby": "name-error" });
  const nameError = el("p.error", { id: "name-error", role: "alert", hidden: true });
  const photoError = el("p.error", { role: "alert", hidden: true });
  const adds = el("div.sy-adds");
  const group = el("select", { name: "group" }, el("option", { value: "" }, t("Choose one", "Choisissez")),
    PRODUCT_GROUPS.options.map((o) => el("option", { value: o.id }, t(o.label, FRENCH_GROUPS[o.id] ?? o.label))), el("option", { value: "else" }, t("Something else", "Autre chose")));
  const words = el("input", { name: "words", maxlength: "60", value: before?.sellsWords ?? "" });
  const wordsField = el("label.sy-field", { hidden: true }, el("span", {}, t("What is it?", "De quoi s’agit-il?")), words);
  const view = shopView();
  const bar = el("div.sy-bar");
  const count = found?.products.length ?? 0;
  const foundWords = count === 1 ? t("We found your name and one product, but no photos.", "Nous avons trouvé votre nom et un produit, mais aucune photo.")
    : t(`We found your name and ${count} products, but no photos.`, `Nous avons trouvé votre nom et ${count} produits, mais aucune photo.`);
  const picked = () => PRODUCT_GROUPS.options.find((o) => o.id === group.value);
  const made = () => (found ? { ...found, name: nameBox.value.trim(), photos, starter: "" } : { name: nameBox.value.trim(), address: "", host: "", about: "", products: [], photos, catalogue: group.value === "else" ? "other" : picked()?.sells ?? "", sellsWords: group.value === "else" ? words.value.trim() : "", starter: "" });

  let timer = 0;
  const redraw = (wait = 700) => {
    clearTimeout(timer);
    bar.textContent = nameBox.value.trim() || t("Your shop", "Votre boutique");
    timer = setTimeout(async () => {
      await startersReady;
      if (mine !== turn || !view.box.clientWidth) return;
      if (!keep({ ...made(), name: nameBox.value.trim() || t("Your shop", "Votre boutique") })) return;
      const first = orderedStarters(starters, group.value === "food" ? "food" : look.catalogue)[0];
      if (first) view.show(lookPreview({ starter: first.id, style: first.styles[0].id, country, french }), { fixed: 1280, name: t("Your shop", "Votre boutique") });
    }, wait);
  };
  const drawPhotos = () => {
    adds.replaceChildren(...[0, 1, 2].map((i) => {
      const file = el("input", { type: "file", accept: "image/*", multiple: true, "aria-label": photos[i] ? t(`Change photo ${i + 1}`, `Changer la photo ${i + 1}`) : t(`Add photo ${i + 1}`, `Ajouter la photo ${i + 1}`), onchange: async () => {
        photoError.hidden = true;
        let at = photos[i] ? i : photos.length;
        for (const one of [...file.files].slice(0, 3)) {
          if (at > 2) break;
          try { photos[at] = await smallPhoto(one); at += 1; } catch {
            photoError.textContent = t("That photo couldn’t be opened. Try a JPG or PNG.", "Cette photo ne s’ouvre pas. Essayez un fichier JPG ou PNG.");
            photoError.hidden = false;
          }
        }
        drawPhotos();
        redraw(0);
      } });
      const box = el(`label.sy-add${photos[i] ? ".has" : ""}`, {}, el("span", {}, `+ ${t("Photo", "Photo")}`), file,
        photos[i] && el("button", { type: "button", "aria-label": t(`Remove photo ${i + 1}`, `Retirer la photo ${i + 1}`), onclick: (event) => { event.preventDefault(); photos.splice(i, 1); drawPhotos(); redraw(0); } }));
      if (photos[i]) box.style.backgroundImage = `url(${JSON.stringify(photos[i])})`;
      return box;
    }));
  };
  drawPhotos();
  const form = el("form.sy-form", { id: "hand", novalidate: true, onsubmit: async (event) => {
    event.preventDefault();
    clearTimeout(timer);
    if (!nameBox.value.trim()) {
      nameError.textContent = t("Type your shop’s name.", "Entrez le nom de votre boutique.");
      nameError.hidden = false;
      return nameBox.focus();
    }
    await startersReady;
    if (!keep(made())) { photoError.textContent = NO_STORAGE; photoError.hidden = false; return; }
    history.replaceState(null, "", location.pathname + location.search);
    showShop(group.value === "food" ? "food" : "");
  } },
  el("label.sy-field", {}, el("span", {}, t("Shop name", "Nom de la boutique")), nameBox), nameError,
  el("fieldset.sy-field", {}, el("legend", {}, t("Up to three photos", "Jusqu’à trois photos")), adds), photoError,
  !found && el("label.sy-field", {}, el("span", {}, t("What do you sell?", "Que vendez-vous?")), group), !found && wordsField);
  nameBox.addEventListener("input", () => { nameError.hidden = true; redraw(); });
  group.addEventListener("change", () => { wordsField.hidden = group.value !== "else"; if (!wordsField.hidden) words.focus(); redraw(0); });

  const mine = screen(el("div.sy-two", {},
    el("div.sy-left", {},
      el("div.sy-body", {}, title(found ? t("Add a photo or two", "Ajoutez une ou deux photos") : fresh ? t("See your shop in a minute", "Voyez votre boutique en une minute") : busy ? t("We’re reading a lot of shops right now", "Nous lisons beaucoup de boutiques en ce moment") : t("That site didn’t let us look", "Ce site ne nous a pas laissés regarder")),
        el("p.sy-sub", {}, found ? foundWords : fresh ? t("A name and a photo or two are enough to start.", "Un nom et une ou deux photos suffisent pour commencer.") : busy ? t("Try the address again later, or see your shop this way now.", "Réessayez l’adresse plus tard, ou voyez votre boutique ainsi maintenant.") : t("Some websites block visitors like us. You can still see your shop in a minute.", "Certains sites bloquent les visiteurs comme nous. Vous pouvez quand même voir votre boutique en une minute.")), form),
      el("div.sy-foot", {}, link(fresh ? t("I have a website", "J’ai un site") : t("Try another address", "Essayer une autre adresse"), () => askAddress()), el("button.sy-go", { type: "submit", form: "hand" }, t("Show me", "Voir")))),
    el("div.sy-panel.apricot", {}, el("p.sy-cap", {}, t("Builds as you type", "Se construit au fil de vos réponses")), el("div.sy-win", {}, bar, view.box))));
  if (!fresh && !found) nameBox.focus({ preventScroll: true });
  redraw(0);
}

// ── The shop, full screen ──
function showShop(kind = "") {
  const all = orderedStarters(starters, kind || look.catalogue);
  if (!all.length) return askAddress(look.address, t("Our websites didn’t load. Check your connection and try again.", "Nos modèles ne se sont pas chargés. Vérifiez votre connexion et réessayez."));
  let on = all.find((s) => s.id === look.starter) ?? all[0];
  const dock = all.slice(0, 3);
  if (!dock.includes(on)) dock[2] = on;
  const view = shopView();
  const stage = el("div.sy-stage", {}, view.box);
  const sites = el("div", { style: "display:contents" });
  const menu = el("div.sy-menu", { hidden: true });
  const more = link(t("More websites", "Autres modèles"), () => open(menu.hidden), { "aria-expanded": "false" });
  more.classList.add("under");
  const open = (yes) => { menu.hidden = !yes; more.setAttribute("aria-expanded", String(yes)); if (yes) menu.querySelector("button")?.focus(); };
  const moreBox = el("div.sy-more", { hidden: all.length <= 3, onkeydown: (event) => { if (event.key === "Escape" && !menu.hidden) { open(false); more.focus(); } } }, more, menu);
  const src = (s) => lookPreview({ starter: s.id, style: s.styles[0].id, country, french });
  const thumbs = new Map();
  const thumbFor = (s) => { if (!thumbs.has(s.id)) thumbs.set(s.id, el("span.sy-thumb", { "aria-hidden": "true" })); return thumbs.get(s.id); };
  const draw = () => {
    sites.replaceChildren(...dock.map((s) => el("button.sy-site", { type: "button", "aria-pressed": String(s === on), onclick: () => pick(s) }, thumbFor(s), s.name)));
    menu.replaceChildren(...all.filter((s) => !dock.includes(s)).map((s) => el("button", { type: "button", onclick: () => { dock[2] = s; open(false); pick(s); sites.lastChild.focus(); } }, s.name)));
  };
  const pick = (s) => {
    on = s;
    keep({ ...look, starter: s.id, starterName: s.name, style: s.styles[0].id });
    draw();
    say(t(`Showing your shop in ${s.name}`, `Votre boutique dans le modèle ${s.name}`));
    return view.show(src(s), { name: t(`${look.name} in the ${s.name} website`, `${look.name} dans le modèle ${s.name}`) }).then(fillThumbs);
  };
  // The small pictures are the same shop, drawn one at a time once the big one is up.
  let filling = false;
  const fillThumbs = async () => {
    if (filling || navigator.connection?.saveData) return;
    filling = true;
    for (let s; (s = dock.find((d) => !thumbFor(d).firstChild)) && mine === turn;) {
      const small = matchMedia("(max-width: 900px)").matches, box = thumbFor(s);
      const frame = el("iframe", { src: src(s), tabindex: "-1", title: "", inert: true, scrolling: "no" });
      if (small) box.style.setProperty("--sy-fit", String(box.clientWidth / 390));
      box.append(frame);
      await drawn(frame);
    }
    filling = false;
  };
  const go = el("button.sy-go", { type: "button", onclick: () => location.assign(`/join/?${new URLSearchParams({ keep: "1", type: "products", lang: french ? "fr" : "en" })}`) }, t("Keep this shop", "Garder cette boutique"));
  const mine = screen(el("div.sy-show", {}, el("h1.rp-sr-only", { tabindex: "-1" }, t(`${look.name} on Colophon`, `${look.name} sur Colophon`)), stage, el("div.sy-dock", {}, sites, moreBox, go)));
  const device = (phone) => { stage.classList.toggle("phone", phone); for (const [i, b] of [...seg.children].entries()) b.setAttribute("aria-pressed", String(phone === (i === 1))); view.refit(); };
  const seg = el("div.sy-seg", { role: "group", "aria-label": t("See it on", "Voir sur") }, [t("Computer", "Ordinateur"), t("Phone", "Téléphone")].map((label, i) => el("button", { type: "button", onclick: () => device(i === 1) }, label)));
  document.querySelector(".sy-word").after(seg);
  document.addEventListener("pointerdown", (event) => { if (!menu.hidden && !moreBox.contains(event.target)) open(false); });
  device(false);
  pick(on);
}

// ── Where to start: an address handed over from the front page, no website yet, or the shop found before ──
const hash = new URLSearchParams(location.hash.slice(1));
const handed = typedAddress(hash.get("a"));
if (handed) read(handed);
else if (hash.has("new")) byHand({ fresh: true });
else if (hash.get("a")) askAddress(hash.get("a"), t("Type an address like yourshop.com.", "Entrez une adresse comme votreboutique.com."));
else if (look) startersReady.then(() => showShop());
else askAddress();
