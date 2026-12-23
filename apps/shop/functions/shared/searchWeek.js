// GENERATED from src/shared/searchWeek.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MOST_THINGS = void 0;
exports.searchWeek = searchWeek;
const seoPlan_1 = require("./seoPlan");
const searchedPages_1 = require("./searchedPages");
const missedPages_1 = require("./missedPages");
const postIdeas_1 = require("./postIdeas");
exports.MOST_THINGS = 5;
const many = (n, one, more = `${one}s`) => `${n.toLocaleString("en-CA")} ${n === 1 ? one : more}`;
const listed = (names) => (names.length > 3 ? `${names.slice(0, 2).join(", ")} and ${names.length - 2} more` : names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0] || "");
const place = (position) => { const n = Math.round(position), end = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"; return `${n}${end}`; };
function searchWeek(shop, google, now = new Date().toISOString(), missed = []) {
    const { check, picks, more, thin } = (0, seoPlan_1.seoPlan)({ ...shop, searched: null }, new Set(), now);
    const things = [];
    const home = check.items.find((i) => i.kind === "home");
    if ((0, seoPlan_1.has)(home, "startingTitle", "startingDescription"))
        things.push({ id: "home", title: "Your home page still has its starting words on Google", why: "It is the page people see first when they look for you.", ...(thin.some((i) => i.kind === "home") ? { open: "settings" } : { does: "seo" }) });
    const lost = (0, missedPages_1.forwards)(missed, shop);
    if (google) {
        for (const p of (0, searchedPages_1.openedLess)(google.pages, google.pagesBefore || [], shop, 1)) {
            things.push({ id: "less", title: `${p.title} is opened less from Google`, why: `${many(p.opened, "time")} in four weeks, ${p.before.toLocaleString("en-CA")} in the four before. Check it is still for sale and says what people look for.`, open: p.place?.kind === "product" ? `products/${p.place.id}` : "searchCheck" });
        }
    }
    if (lost.length)
        things.push({ id: "links", title: lost.length === 1 ? "One address leads nowhere" : `${lost.length} addresses lead nowhere`, why: `People asked for ${lost[0].path}${lost.length > 1 ? " and others" : ""} and found nothing. I can send them to the right page.`, does: "links" });
    let near;
    if (google) {
        const rare = (0, searchedPages_1.rarelyOpened)(google.pages, shop, 50);
        if (rare.length)
            things.push({ id: "rare", title: rare.length === 1 ? `${rare[0].title} is seen but hardly opened` : `${rare.length} pages are seen but hardly opened`, why: rare.length === 1 ? `Google showed it ${many(rare[0].seen, "time")}. Clearer words could bring those people in.` : `${listed(rare.map((p) => p.title))}. Clearer words could bring those people in.`, does: "seo" });
        near = (0, searchedPages_1.nearlyThere)(google.queries, 20).find((q) => !(0, postIdeas_1.saidIn)(q.key, shop));
        if (near)
            things.push({ id: "near", title: `You are nearly there for “${near.key}”`, why: `${many(near.impressions, "search", "searches")}, and you come up about ${place(near.position)}. If you sell it, say those words in its name or description.`, open: "searchCheck/searched" });
    }
    const left = picks.length + more - (things.some((t) => t.id === "home") && picks.some((p) => p.kind === "home") ? 1 : 0);
    if (left > 0)
        things.push({ id: "words", title: `${many(left, "page")} with nothing good written for Google`, why: left === 1 ? "I can write its title and description for you to check." : "I can write their titles and descriptions for you to check.", does: "seo" });
    const idea = google && (0, postIdeas_1.postIdeas)(google.queries, shop).find((i) => i.topic !== near?.key);
    if (idea)
        things.push({ id: "post", title: `People search “${idea.topic}”`, why: `Google showed your shop ${many(idea.seen || 0, "time")} for it, and none of your pages is about it. A short blog post could be.`, does: "ideas" });
    if (check.counts.noPhoto)
        things.push({ id: "noPhoto", title: `${many(check.counts.noPhoto, "page")} with no photo`, why: `${listed(check.items.filter((i) => (0, seoPlan_1.has)(i, "noPhoto")).map((i) => i.title))}. Google Shopping leaves these out.`, open: "searchCheck" });
    if (check.counts.photoAlt)
        things.push({ id: "photos", title: `${many(check.counts.photoAlt, "photo")} with no description`, why: "A description helps people find them in Google Images, and people who can't see them.", does: "alts" });
    return { things: things.slice(0, exports.MOST_THINGS), check };
}
