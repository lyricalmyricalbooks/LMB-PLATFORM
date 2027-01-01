// One website's own page, /demo/starters/<id>: the sample shop live at computer and phone size, in each of its colours, and
// the way to start with it. "Look around" on the public Websites page opens it, so it wears that site's look
// (waitlist/site.css: same bar, tiles, type and buttons), in plain DOM to stay light. The list of websites is the public
// Websites page itself (site/pages/websites.js), so /demo/starters/ and a website that isn't offered go there.
// French with ?lang=fr (libraryFrench.ts).
import { joinHref, libraryEntries, liveHref, readOfferedChoice, type LibraryEntry } from "./starterLibrary";
import { COLOUR_FRENCH, LIBRARY_FRENCH } from "./libraryFrench";
import { strengthsOf } from "../app/admin/studio/starterStrengths";

const BASE = import.meta.env.BASE_URL;
const FONT = "https://fonts.googleapis.com/css2?family=Archivo:wght@400..700&display=swap";

const CSS = `
:root{--paper:#efede8;--ink:#1f1e1b;--soft:#55524b;--sky:#b0dcff;--gap:20px;--pad:48px;--round:36px;color-scheme:light}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--paper);color:var(--ink);font:400 18px/1.5 Archivo,"Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased}
h1,h2,p,ul,figure{margin:0;padding:0}ul{list-style:none}a{color:inherit}img{display:block;width:100%}
:focus-visible{outline:3px solid #1267c4;outline-offset:3px}
.w{max-width:1248px;margin:0 auto;padding:0 24px 64px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:56px;padding:0 30px;border-radius:99px;background:var(--ink);color:#fff;font-weight:600;line-height:1;text-decoration:none;white-space:nowrap}
.btn:hover{background:#403d37}
.lk{display:inline-flex;align-items:center;min-height:44px;font-weight:600;text-underline-offset:5px;white-space:nowrap}
.bar{display:flex;align-items:center;gap:32px;height:68px;margin:20px 0;padding:0 11px 0 28px;border-radius:99px;background:#fff}
.bar .wm{display:inline-flex;align-items:center;gap:10px;min-height:44px;margin-right:auto;font-size:22px;font-weight:650;letter-spacing:-.03em;text-decoration:none}
.wm svg{width:24px;height:24px}
.bar .lk{font-size:16px;font-weight:500;text-decoration:none}.bar .lk:hover{text-decoration:underline}
.bar .btn{min-height:46px;padding:0 22px;font-size:16px}
.t{padding:var(--pad);border-radius:var(--round);background:#fff;overflow:hidden}
.look{padding-bottom:0;background:var(--sky)}
.top{display:flex;align-items:flex-end;justify-content:space-between;gap:36px}
h1{font-size:76px;font-weight:600;line-height:1;letter-spacing:-.045em}
h2{font-size:40px;font-weight:600;line-height:1.1;letter-spacing:-.03em}
.top p{margin-top:14px}
.act{display:flex;align-items:center;gap:26px;flex:none}
.colours{display:flex;flex-wrap:wrap;gap:8px;margin-top:32px}
.colours button{display:inline-flex;align-items:center;gap:10px;min-height:44px;padding:0 18px 0 10px;border:0;border-radius:99px;background:#ffffff8c;color:var(--ink);font:500 16px/1 inherit;font-family:inherit;text-align:left;cursor:pointer}
.colours [hidden]{display:none!important}.colours .all{padding:0 18px}
.colours button:hover{background:#fff}.colours button[aria-pressed=true]{background:var(--ink);color:#fff}
.dot{width:26px;height:26px;border-radius:50%;box-shadow:0 0 0 1.5px #fff,0 0 0 2.5px #0002}
.screens{display:grid;grid-template-columns:841fr 243fr;gap:var(--gap);margin-top:28px}
.screen{position:relative;overflow:hidden;border-radius:24px 24px 0 0;background:#fff}
.desk{aspect-ratio:1440/900}.phone{aspect-ratio:390/844}
.screen iframe{position:absolute;top:0;left:0;border:0;transform-origin:0 0;background:#fff}
.well{display:grid;grid-template-columns:1fr 1.6fr;gap:48px;margin-top:var(--gap)}
.well li{padding:16px 0;border-bottom:1px solid #dedad1}.well li:first-child{padding-top:8px}.well li:last-child{border:0;padding-bottom:0}
.more{display:flex;align-items:center;justify-content:space-between;gap:24px;margin:72px 0 24px}
.more .lk,.act .lk{flex:none}
.next{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--gap)}
.next a{display:block;font-weight:600;text-decoration:none}.next a:hover span{text-decoration:underline;text-underline-offset:5px}
.next img{height:auto;aspect-ratio:5/4;margin-bottom:14px;border-radius:24px;object-fit:cover;object-position:top}
.wait{padding:120px 24px;text-align:center;color:var(--soft)}
@media (max-width:1180px){:root{--pad:36px}h1{font-size:60px}.top{flex-direction:column;align-items:flex-start;gap:24px}.act .btn{order:-1}}
@media (max-width:720px){
:root{--pad:24px;--gap:16px;--round:26px}body{font-size:17px}h1{font-size:46px}h2{font-size:32px}.w{padding:0 16px 44px}
.bar{height:60px;gap:10px;margin:12px 0;padding:0 6px 0 18px}.bar .lk{display:none}.bar .wm{font-size:20px}.bar .btn{min-height:44px;padding:0 16px;font-size:15px}
.act{flex-wrap:wrap;gap:6px 22px}.colours{display:grid;grid-template-columns:1fr 1fr;margin-top:24px}
.screens{grid-template-columns:1fr;margin-top:24px;padding:0 24px}.desk{display:none}.phone{aspect-ratio:390/700}
.well{grid-template-columns:1fr;gap:16px}.more{flex-wrap:wrap;gap:0 24px;margin:44px 0 16px}
.next{grid-template-columns:1fr 1fr;gap:12px}.next a:nth-child(3){display:none}.next img{border-radius:18px}
}`;

const LOGO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><circle cx="17" cy="7" r="4.5"/><rect x="2.5" y="12" width="19" height="10" rx="4"/></svg>';

function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, any> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "className") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, String(value));
  }
  node.append(...kids);
  return node;
}

/** Scales each live preview to fill its box. */
function fit(root: HTMLElement) {
  for (const box of root.querySelectorAll<HTMLElement>(".screen")) {
    const frame = box.querySelector("iframe")!;
    frame.style.transform = `scale(${box.clientWidth / Number(frame.width)})`;
  }
}

function starterView(root: HTMLElement, entries: LibraryEntry[], entry: LibraryEntry, french: boolean) {
  const t = (en: string, fr: string) => (french ? fr : en);
  const lang = french ? "fr" : undefined;
  const websites = french ? "/fr/websites/" : "/websites";
  const words = french ? LIBRARY_FRENCH[entry.id] : { bestFor: entry.bestFor, strengths: strengthsOf(entry.id) };
  const asked = new URLSearchParams(location.search).get("style");
  let style = entry.styles.find((s) => s.id === asked)?.id || entry.styles[0]?.id || "";
  const live = () => `${liveHref(entry, style, BASE, lang)}&frame=1`;
  const screen = (className: string, width: number, height: number, title: string) =>
    h("div", { className: `screen ${className}` }, h("iframe", { src: live(), title, width, height, loading: "lazy", tabindex: "-1" }));

  const use = h("a", { className: "btn", href: joinHref(entry, style, lang), "data-use-starter": entry.id, text: t("Start with this website", "Commencer avec ce site") });
  const see = h("a", { className: "lk", href: liveHref(entry, style, BASE, lang), text: t("Open the sample shop", "Ouvrir la boutique fictive") });
  const colours = h("div", { className: "colours", role: "group", "aria-label": t("Colours", "Couleurs") }, ...entry.styles.map((s) => h("button", {
    type: "button", "aria-pressed": s.id === style, ...(s.shared ? { "data-shared": "" } : {}),
    onclick: (e: Event) => {
      style = s.id;
      for (const b of colours.children) b.setAttribute("aria-pressed", String(b === e.currentTarget));
      for (const f of root.querySelectorAll("iframe")) f.src = live();
      see.href = liveHref(entry, style, BASE, lang);
      use.href = joinHref(entry, style, lang);
      const url = new URL(location.href); url.searchParams.set("style", style); history.replaceState(null, "", url);
    },
  }, h("span", { className: "dot", "aria-hidden": "true", style: `background:linear-gradient(90deg,${s.swatches[0]} 50%,${s.swatches[2]} 50%)` }), french ? COLOUR_FRENCH[s.name] || s.name : s.name)));
  // The website's own colours first; the themes every website comes in open from one more button.
  const themes = [...colours.querySelectorAll<HTMLElement>("[data-shared]")];
  if (themes.length && !entry.styles.find((s) => s.id === style)?.shared) {
    for (const b of themes) b.hidden = true;
    colours.append(h("button", { type: "button", className: "all", onclick: (e: Event) => {
      for (const b of themes) b.hidden = false;
      (e.currentTarget as HTMLElement).remove(); themes[0].focus();
    }, text: t(`${themes.length} more colours`, `${themes.length} autres couleurs`) }));
  }

  const brand = h("a", { className: "wm", href: french ? "/fr/" : "/" });
  brand.innerHTML = `${LOGO}Colophon`;
  const at = entries.indexOf(entry);
  const next = [1, 2, 3].map((n) => entries[(at + n) % entries.length]).filter((e, i, all) => e !== entry && all.indexOf(e) === i);
  root.replaceChildren(h("div", { className: "w" },
    h("header", { className: "bar" }, brand,
      h("a", { className: "lk", href: websites, text: t("All websites", "Tous les sites") }),
      h("a", { className: "btn", href: `/join/${french ? "?lang=fr" : ""}`, text: t("Start your shop", "Créer ma boutique") })),
    h("main", {},
      h("section", { className: "t look" },
        h("div", { className: "top" },
          h("div", {}, h("h1", { text: entry.name }), h("p", { text: words.bestFor.join(", ").replace(/, (\p{Lu})/gu, (_, c) => `, ${c.toLowerCase()}`) })),
          h("div", { className: "act" }, see, use)),
        colours,
        h("div", { className: "screens" },
          screen("desk", 1440, 900, t(`${entry.name} on a computer`, `${entry.name} sur un ordinateur`)),
          screen("phone", 390, 844, t(`${entry.name} on a phone`, `${entry.name} sur un téléphone`)))),
      h("section", { className: "t well" },
        h("h2", { text: t("What it does well", "Ses points forts") }),
        h("ul", {}, ...words.strengths.map((text) => h("li", { text })))),
      h("div", { className: "more" }, h("h2", { text: t("More websites", "D’autres sites") }), h("a", { className: "lk", href: websites, text: t("See them all", "Tout voir") })),
      h("div", { className: "next" }, ...next.map((e) => h("a", { href: `${BASE}starters/${e.id}${french ? "?lang=fr" : ""}` },
        h("img", { src: `${BASE}starters/thumbs/${e.id}-${e.styles[0]?.id}.webp`, alt: "", width: 720, height: 900, loading: "lazy" }), h("span", { text: e.name })))))));
  document.title = `${entry.name} · ${t("Websites to pick from", "Des sites à choisir")} · Colophon`;
  fit(root);
}

export async function showLibrary(route: { page: "library" } | { page: "starter"; id: string }) {
  const french = new URLSearchParams(location.search).get("lang") === "fr";
  const list = () => location.replace(french ? "/fr/websites/" : "/websites");
  if (route.page === "library") return list();
  document.documentElement.lang = french ? "fr-CA" : "en";
  document.head.append(h("link", { rel: "stylesheet", href: FONT }), h("style", { text: CSS }));
  const root = document.getElementById("root")!;
  root.replaceChildren(h("p", { className: "wait", role: "status", text: french ? "Ouverture du site…" : "Opening the website…" }));
  const entries = libraryEntries(await readOfferedChoice());
  const entry = entries.find((e) => e.id === route.id);
  if (!entry) return list();
  starterView(root, entries, entry, french);
  addEventListener("resize", () => fit(root));
}
