// GENERATED from src/shared/birthdayTreat.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BIRTHDAY_WORDS_FR = exports.BIRTHDAY_WORDS = exports.MOST_BIRTHDAY_VALUE = exports.BIRTHDAY_VALUES = exports.BIRTHDAY_DAYS = void 0;
exports.birthdayChoice = birthdayChoice;
exports.birthdaysDue = birthdaysDue;
exports.birthdayValues = birthdayValues;
// The birthday treat (Points › A birthday treat): once a year a customer who bought here before gets money off, if they
// added their birthday to their account. Saved in settings/notifications as `birthday_treat`, beside its words, and off
// until the owner turns it on. Only a day and a month are ever kept, never the year. The code is an ordinary discount for
// one person, so checkout and the till price and limit it like any other (functions/birthdayTreatJobs.js).
const bookingTimes_1 = require("./bookingTimes");
const welcomeOffer_1 = require("./welcomeOffer");
exports.BIRTHDAY_DAYS = [7, 14, 30, 60];
exports.BIRTHDAY_VALUES = [3, 5, 10, 15, 20];
exports.MOST_BIRTHDAY_VALUE = 500;
/** What the shop chose, with anything missing or senseless put back to the usual. */
function birthdayChoice(saved) {
    const value = Math.round(Number(saved?.value) * 100) / 100;
    return {
        enabled: saved?.enabled === true,
        value: Number.isFinite(value) && value >= 1 && value <= exports.MOST_BIRTHDAY_VALUE ? value : 5,
        days: exports.BIRTHDAY_DAYS.includes(Number(saved?.days)) ? Number(saved.days) : 30,
        send: saved?.send === "day" ? "day" : "week",
    };
}
const shift = (day, by) => new Date(Date.parse(`${day}T12:00:00Z`) + by * 86400000).toISOString().slice(0, 10);
/** The "MM-DD" birthdays whose treat goes on `today`, the shop's own day: today's, or the whole Monday to Sunday week's. */
function birthdaysDue(choice, today) {
    if (choice.send === "day")
        return (0, bookingTimes_1.birthdaysOn)(today);
    const sinceMonday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
    return [...new Set(Array.from({ length: 7 }, (_, i) => (0, bookingTimes_1.birthdaysOn)(shift(today, i - sinceMonday))).flat())];
}
/** What fills the email besides the name and the button. */
function birthdayValues(choice, code, lastDay, sign = "$", french = false) {
    const amount = Number.isInteger(choice.value) ? String(choice.value) : choice.value.toFixed(2);
    return { code, offer: french ? `${amount.replace(".", ",")} ${sign} de rabais` : `${sign}${amount} off`, expires: (0, welcomeOffer_1.lastDayWords)(lastDay, french) };
}
exports.BIRTHDAY_WORDS = {
    subject: "Happy birthday, {{customer_name}}",
    body: "Have something on us. Here is {{offer}}, for anything in the shop.\n\n{{code}}\n\nIt works once. {{expires}}",
    buttonText: "Shop now",
    signoff: "The {{shop_name}} team",
};
exports.BIRTHDAY_WORDS_FR = {
    subject: "Bon anniversaire, {{customer_name}}",
    body: "Faites-vous plaisir. Voici {{offer}} sur tout dans la boutique.\n\n{{code}}\n\nCe code fonctionne une seule fois. {{expires}}",
    buttonText: "Magasiner",
    signoff: "L'équipe {{shop_name}}",
};
