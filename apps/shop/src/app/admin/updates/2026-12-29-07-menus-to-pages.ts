import type { AppUpdate } from "../appUpdates";

export default {
  id: "menus-to-pages",
  date: "2026-12-29",
  title: "Your menus and your pages know each other",
  summary: "Online store now shows your two menus, the one at the top and the links at the bottom, and pressing one opens it in the designer. A menu link has a button that opens the page, collection or product it leads to. A page lists the menu links that lead to it, and a collection can be put in your menu from its own page. When you change a page’s web address, links you added to it yourself now follow.",
  links: [{ label: "Online store", tab: "design" }, { label: "Collections", tab: "collections" }],
} satisfies AppUpdate;
