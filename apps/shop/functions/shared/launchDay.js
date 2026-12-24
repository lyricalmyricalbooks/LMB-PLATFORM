// GENERATED from src/shared/launchDay.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Launch day (products round two, step 13, 3 December 2026): a Coming soon product can carry a launch time
// (`launchAt`, an exact moment as ISO text, picked in the shop's own time). From that moment it is for sale on the
// shop and at checkout alike, before anything else happens; the server's 15-minute sweep then turns Coming soon off,
// which sends the "Out now" emails to everyone who asked on its page (functions/index.js `onBookRestocked`). One copy
// for the shop and the server (functions/shared/launchDay.js is generated). Pure.
Object.defineProperty(exports, "__esModule", { value: true });
exports.launchTimeOf = launchTimeOf;
exports.launchArrived = launchArrived;
exports.stillComingSoon = stillComingSoon;
exports.launchCountdown = launchCountdown;
exports.nextLaunch = nextLaunch;
exports.earlyAccessOf = earlyAccessOf;
exports.earlyAccessOpen = earlyAccessOpen;
/** The launch moment in milliseconds, or null when none is set (or it can't be read). */
function launchTimeOf(book) {
    const at = typeof book?.launchAt === "string" && book.launchAt ? Date.parse(book.launchAt) : NaN;
    return Number.isFinite(at) ? at : null;
}
/** The launch moment has come. */
function launchArrived(book, now = Date.now()) {
    const at = launchTimeOf(book);
    return at !== null && at <= now;
}
/** Still Coming soon: the switch is on and its launch moment, if any, hasn't come yet. */
function stillComingSoon(book, now = Date.now()) {
    return !!book && book.comingSoon === true && !launchArrived(book, now);
}
/** Time left until a Coming soon product launches, or null with no launch time or once it has come. */
function launchCountdown(book, now = Date.now()) {
    if (!book || book.comingSoon !== true)
        return null;
    const at = launchTimeOf(book);
    if (at === null || at <= now)
        return null;
    const s = Math.ceil((at - now) / 1000);
    return { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 };
}
/** The next product to launch among `books` (published, Coming soon, with a launch time still ahead), soonest first. */
function nextLaunch(books, now = Date.now()) {
    return books
        .filter((b) => b?.status === "published" && launchCountdown(b, now))
        .sort((a, b) => launchTimeOf(a) - launchTimeOf(b))[0];
}
/** A product's early access, or null when it has none (it needs a launch time to count back from). */
function earlyAccessOf(book) {
    const e = book?.early, launch = launchTimeOf(book);
    const minutes = Math.floor(Number(e?.minutes));
    if (book?.comingSoon !== true || launch === null || !e || typeof e.round !== "string" || !e.round || !(minutes > 0))
        return null;
    const whole = (n) => Math.max(0, Math.floor(Number(n)) || 0);
    return { round: e.round, minutes, keep: whole(e.keep), max: whole(e.max), at: launch - minutes * 60000 };
}
/** Early access is open: it has begun, and the product isn't on sale to everyone yet. */
function earlyAccessOpen(book, now = Date.now()) {
    const e = earlyAccessOf(book);
    return !!e && e.at <= now && stillComingSoon(book, now);
}
