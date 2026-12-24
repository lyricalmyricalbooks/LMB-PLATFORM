// GENERATED from src/shared/customerLists.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// What a customer keeps in their account besides their orders (better customer accounts, stage 4): the products they saved
// and the addresses they send to. One copy of the rules for the page and the server. Pure: no Firebase, no clock.
Object.defineProperty(exports, "__esModule", { value: true });
exports.addressLine = exports.samePlace = exports.SAVED_ADDRESS_FIELDS = exports.MAX_ADDRESSES = exports.MAX_SAVED = void 0;
exports.cleanSaved = cleanSaved;
exports.savedChanges = savedChanges;
exports.applySaved = applySaved;
exports.cleanAddress = cleanAddress;
exports.cleanAddresses = cleanAddresses;
exports.MAX_SAVED = 200;
exports.MAX_ADDRESSES = 10;
const LIMITS = { name: 200, phone: 60, street: 300, unit: 100, city: 120, state: 120, zip: 40, country: 80 };
exports.SAVED_ADDRESS_FIELDS = Object.keys(LIMITS);
const NEEDED = ["name", "street", "city", "country"];
const ID = /^[A-Za-z0-9_-]{1,128}$/;
/** Product ids as kept: real ones, each once, the newest MAX_SAVED. */
function cleanSaved(ids) {
    const list = (Array.isArray(ids) ? ids : []).filter((id) => typeof id === "string" && ID.test(id));
    return [...new Set(list)].slice(-exports.MAX_SAVED);
}
/** What changed on this device since it last agreed with the account. */
function savedChanges(now, agreed) {
    return { add: now.filter((id) => !agreed.includes(id)), remove: agreed.filter((id) => !now.includes(id)) };
}
/** The account's list after one device's changes. A heart taken off on one device stays off; one put on is kept. */
function applySaved(list, change) {
    const gone = new Set(cleanSaved(change.remove));
    return cleanSaved([...cleanSaved(list).filter((id) => !gone.has(id)), ...cleanSaved(change.add)]);
}
/** One address as kept, or null when the parts a parcel needs are missing. */
function cleanAddress(value) {
    const from = (value && typeof value === "object" ? value : {});
    const out = {};
    for (const key of exports.SAVED_ADDRESS_FIELDS)
        out[key] = String(from[key] ?? "").replace(/\s+/g, " ").trim().slice(0, LIMITS[key]);
    return NEEDED.every((key) => out[key]) ? out : null;
}
const place = (a) => [a.name, a.street, a.unit, a.city, a.zip].join("|").toLowerCase();
/** The list as kept: whole addresses, none twice, at most MAX_ADDRESSES. The first is where parcels go unless they say so. */
function cleanAddresses(value) {
    const out = [];
    for (const raw of Array.isArray(value) ? value : []) {
        const address = cleanAddress(raw);
        if (address && !out.some((a) => place(a) === place(address)))
            out.push(address);
        if (out.length >= exports.MAX_ADDRESSES)
            break;
    }
    return out;
}
/** Whether two addresses are the same door, however they were typed. */
const samePlace = (a, b) => ["street", "unit", "city", "zip"].every((key) => String(a[key] || "").replace(/\s+/g, "").toLowerCase() === String(b[key] || "").replace(/\s+/g, "").toLowerCase());
exports.samePlace = samePlace;
/** "18 Alder Lane, Unit 2, Halifax" */
const addressLine = (a) => [a.street, a.unit, a.city].filter(Boolean).join(", ");
exports.addressLine = addressLine;
