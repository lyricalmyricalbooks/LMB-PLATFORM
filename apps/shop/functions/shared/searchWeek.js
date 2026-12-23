// GENERATED from src/shared/searchWeek.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MOST_THINGS = void 0;
exports.searchWeek = searchWeek;
const seoPlan_1 = require("./seoPlan");
const searchedPages_1 = require("./searchedPages");
const searchWords_1 = require("./searchWords");
exports.MOST_THINGS = 5;
const many = (n, one, more = `${one}s`) => `${n.toLocaleString("en-CA")} ${n === 1 ? one : more}`;
const listed = (names) => (names.length > 3 ? `${names.slice(0, 2).join(", ")} and ${names.length - 2} more` : names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0] || "");
const place = (position) => { const n = Math.round(position), end = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"; return `${n}${end}`; };
/** The words already in a product's or page's name: there is nothing to add for those. */
function saidIn(words, shop) {
    const wanted = words.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
    const titles = [...shop.books.filter((b) => b?.status === "published").map((b) => b.metaTitle || b.title), ...shop.pages.map((p) => p?.seoTitle || p?.title)].map((t) => (0, searchWords_1.searchText)(String(t || "")).toLowerCase());
    return wanted.length > 0 && titles.some((t) => wanted.every((w) => t.includes(w)));
}
function searchWeek(shop, google, now = new Date().toISOString()) {
    const { check, picks, more, thin } = (0, seoPlan_1.seoPlan)({ ...shop, searched: null }, new Set(), now);
    const things = [];
    const home = check.items.find((i) => i.kind === "home");
    if ((0, seoPlan_1.has)(home, "startingTitle", "startingDescription"))
        things.push({ id: "home", title: "Your home page still has its starting words on Google", why: "It is the page people see first when they look for you.", ...(thin.some((i) => i.kind === "home") ? { open: "settings" } : { does: "seo" }) });
    if (google) {
        for (const p of (0, searchedPages_1.openedLess)(google.pages, google.pagesBefore || [], shop, 1)) {
            things.push({ id: "less", title: `${p.title} is opened less from Google`, why: `${many(p.opened, "time")} in four weeks, ${p.before.toLocaleString("en-CA")} in the four before. Check it is still for sale and says what people look for.`, open: p.place?.kind === "product" ? `products/${p.place.id}` : "searchCheck" });
        }
        const rare = (0, searchedPages_1.rarelyOpened)(google.pages, shop, 50);
        if (rare.length)
            things.push({ id: "rare", title: rare.length === 1 ? `${rare[0].title} is seen but hardly opened` : `${rare.length} pages are seen but hardly opened`, why: rare.length === 1 ? `Google showed it ${many(rare[0].seen, "time")}. Clearer words could bring those people in.` : `${listed(rare.map((p) => p.title))}. Clearer words could bring those people in.`, does: "seo" });
        const near = (0, searchedPages_1.nearlyThere)(google.queries, 20).find((q) => !saidIn(q.key, shop));
        if (near)
            things.push({ id: "near", title: `You are nearly there for “${near.key}”`, why: `${many(near.impressions, "search", "searches")}, and you come up about ${place(near.position)}. If you sell it, say those words in its name or description.`, open: "searchCheck/searched" });
    }
    const left = picks.length + more - (things.some((t) => t.id === "home") && picks.some((p) => p.kind === "home") ? 1 : 0);
    if (left > 0)
        things.push({ id: "words", title: `${many(left, "page")} with nothing good written for Google`, why: left === 1 ? "I can write its title and description for you to check." : "I can write their titles and descriptions for you to check.", does: "seo" });
    if (check.counts.noPhoto)
        things.push({ id: "noPhoto", title: `${many(check.counts.noPhoto, "page")} with no photo`, why: `${listed(check.items.filter((i) => (0, seoPlan_1.has)(i, "noPhoto")).map((i) => i.title))}. Google Shopping leaves these out.`, open: "searchCheck" });
    if (check.counts.photoAlt)
        things.push({ id: "photos", title: `${many(check.counts.photoAlt, "photo")} with no description`, why: "A description helps people find them in Google Images, and people who can't see them.", does: "alts" });
    return { things: things.slice(0, exports.MOST_THINGS), check };
}
