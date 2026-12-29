// The website designer (Studio), on the practice shop in apps/shop/studio-fixture.html.
import fs from "node:fs";
import path from "node:path";

const TABS = ["essentials", "sections", "style", "text", "menus", "pages", "media"];
// Every kind of page the designer can open, read from the file that understands designer links.
const templates = ({ root }) => {
  const src = fs.readFileSync(path.join(root, "src/app/lib/studioLocation.ts"), "utf8");
  return /const TEMPLATE = \/\^\(([^)]*?)\|page:/.exec(src)[1].split("|");
};

export default {
  name: "studio", title: "Colophon website designer", folder: "apps/shop", kindOf: "react", file: "studio-fixture.html",
  papers: {},
  // The page the designer's own preview window loads: the shop, fed by the designer.
  fallback: "index.html",
  pages: (one) => [...templates(one).map((t) => `design/${t}`), ...TABS.map((t) => `design/tab/${t}`)],
  leaveOut: ["spa-fallback-base", "canonical-host", "preload-shop-chrome"],
  dirs: ["src/app/admin/studio"],
  look: {
    popups: ["Dialog", "Drawer", "ConfirmDialog", "Sheet", "AlertDialog"], menus: ["ActionMenu", "MoreMenu", "MenuSheet"], folds: ["SectionCard"],
    kit: ["src/app/admin/riso/components.tsx", "src/app/admin/riso/calm.tsx"], skip: ["src/app/admin/studio/fixture/"],
  },
  parts: ["src/app/admin/riso/"],
  once: [],
  // The shop drawn in the middle of the designer is the shoppers' website, not a designer screen.
  skip: ["src/app/features/", "src/app/components/"],
  // What the designer remembers between visits would change what the next load opens on.
  init: "if (window === top) { localStorage.clear(); sessionStorage.clear(); }",
  ready: "[data-studio-editor]",
  tokens: ["--rp-"],
  night: () => {
    for (const e of document.querySelectorAll("[data-rp-appearance]")) e.setAttribute("data-rp-appearance", "dark");
    for (const e of document.querySelectorAll("[data-admin-theme]")) e.setAttribute("data-admin-theme", "dark");
  },
  query: (s) => {
    const [, kind, tab] = s.page.split("/");
    const at = kind === "tab" ? `tab=${tab}` : `t=${kind}`;
    return `${s.only ? "" : "live=1&audit=1"}${s.query ? `&${s.query}` : ""}#designer?${at}${s.hash ? `&${s.hash}` : ""}`;
  },
  async starts(load) {
    const pages = templates({ root: process.cwd() });
    const states = [["heroPage", "starter=aurel-editorial", "yours=1"], ["heroPage", "olderStarter=aurel-editorial/sand", "starter=1"], ["heroPage", "helper=on", "helper=1"],
      ["heroPage", "empty=1&starter=aurel-editorial"], ["heroPage", "starters=aurel-editorial*,juniper-catalogue"], ["heroPage", "media=denied", "tab=media"], ["heroPage", "blog=1", "tab=pages"], ["heroPage", "lists=1"], ["heroPage", "", "words=site"]];
    return [...pages.map((t) => ({ page: `design/${t}` })), ...TABS.map((t) => ({ page: `design/tab/${t}` })), ...states.map(([t, query, hash]) => ({ page: `design/${t}`, query, hash, shallow: true }))];
  },
};
