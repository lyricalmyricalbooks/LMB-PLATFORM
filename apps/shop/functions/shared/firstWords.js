// GENERATED from src/shared/firstWords.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// What a new shop's home page says on Google until its owner writes their own words (platform search plan, stage 4,
// 23 December 2026). Made from what is already known, with no AI: the name, what the shop sells and its town. Worked out
// each time the shop is read (admin/sells.ts withShopStartFor), never saved, so it follows the shop as it is filled in, and
// an older shop still on its starting words gets it too. Pure, with no other imports: every shop page loads it.
Object.defineProperty(exports, "__esModule", { value: true });
exports.STARTING_HOME_WORDS = void 0;
exports.firstHomeWords = firstHomeWords;
exports.isStartingWords = isStartingWords;
/** What each sign-up answer (shopSells.ts SELLS) is called in a search result. "other" says nothing about the shop. */
const SOLD = {
    books: { en: "Books", fr: "Livres" }, zines: { en: "Zines", fr: "Zines" }, comics: { en: "Comics", fr: "Bandes dessinées" }, prints: { en: "Art and prints", fr: "Art et estampes" },
    mix: { en: "Books, zines and comics", fr: "Livres, zines et bandes dessinées" }, mixed: { en: "Books and more", fr: "Livres et plus" }, clothing: { en: "Clothing", fr: "Vêtements" }, shoes: { en: "Shoes", fr: "Chaussures" },
    jewelry: { en: "Jewellery", fr: "Bijoux" }, music: { en: "Music", fr: "Musique" },
    hair: { en: "Hair and beauty", fr: "Coiffure et beauté" }, wellness: { en: "Health and wellness", fr: "Santé et bien-être" }, lessons: { en: "Lessons", fr: "Cours" },
    fitness: { en: "Fitness classes", fr: "Cours de mise en forme" }, studio: { en: "Studio", fr: "Studio" },
};
const PRESS = new Set(["books", "zines", "comics", "mix"]);
const SERVICES = new Set(["hair", "wellness", "lessons", "fitness", "studio", "services"]);
/** `{name}` stands for the shop's name, as in every shop text. Null when nothing useful is known yet. */
function firstHomeWords({ sells, city, country, language }) {
    if (!sells)
        return null;
    const fr = language === "fr", town = typeof city === "string" ? city.replace(/[{}<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 40) : "";
    const known = Object.hasOwn(SOLD, sells) ? SOLD[sells] : null;
    // A press's starting words already say it makes books; without a town these would say less.
    if (!town && (!known || PRESS.has(sells)))
        return null;
    // American shops write "jewelry".
    const thing = known ? (fr ? known.fr : country === "US" ? known.en.replace("Jewellery", "Jewelry") : known.en) : SERVICES.has(sells) ? (fr ? "Réservation en ligne" : "Book online") : fr ? "Boutique" : "Shop";
    const where = town ? (fr ? ` à ${town}` : ` in ${town}`) : "";
    const from = known ? (fr ? `${thing} chez {name}${where}.` : `${thing} from {name}${where}.`) : fr ? `{name}, ${SERVICES.has(sells) ? "sur rendez-vous" : "une boutique"}${where}.` : `{name}, ${SERVICES.has(sells) ? "by appointment" : "a shop"}${where}.`;
    const then = SERVICES.has(sells) ? (fr ? "Voyez les services et réservez votre visite en ligne." : "See the services and book a time online.") : fr ? "Voyez ce que nous avons et commandez en ligne." : "See what we have and order online.";
    return { title: `{name} — ${thing}${where}`, description: `${from} ${then}` };
}
/** The words every shop started with before, for every kind of shop and in both languages (searchCheck.test.ts checks the list). */
exports.STARTING_HOME_WORDS = [
    "{name} — Independent Publishing House", "{name} — Independent shop", "{name} — Book online", "{name} — Maison d'édition indépendante",
    "{name} is an independent press publishing well-made books.", "{name} is an independent shop of carefully made things.",
    "{name}: see our services and book a time online.", "{name} est une maison d'édition indépendante qui publie des livres faits avec soin.",
    "An independent press publishing well-made books.", "An independent publishing house of photography and art books, photobooks and artists' books.",
];
const keyOf = (text) => String(text ?? "").replace(/\s+/g, " ").trim().toLocaleLowerCase();
const TAILS = exports.STARTING_HOME_WORDS.map((words) => keyOf(words.replace("{name}", "")));
/** Still the starting words: blank, or a starting sentence with or without the shop's name filled in. */
function isStartingWords(text, name) {
    const key = keyOf(text), own = keyOf(name);
    return !key || TAILS.some((tail) => key === tail || key === keyOf(`{name}${tail}`) || key === keyOf(`{name} ${tail}`) || (own !== "" && (key === `${own} ${tail}` || key === `${own}${tail}`)));
}
