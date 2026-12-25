// GENERATED from src/shared/checkoutQuestions.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// The shop's own checkout questions (24 December 2026): what the owner asks, which bags are asked, and what counts as an
// answer. One copy for the settings page, checkout and the server (functions/checkoutAnswers.js), which checks every
// answer again before it makes the order.
//
// The questions are public (settings/website `checkoutQuestions`); the answers live only on the order (`answers`), each
// with the question's words as the shopper read them, so editing or deleting a question never changes an old order.
// Days are shop calendar days (YYYY-MM-DD), never moments.
Object.defineProperty(exports, "__esModule", { value: true });
exports.isDay = exports.CHOICE_MAX = exports.HELP_MAX = exports.LABEL_MAX = exports.MAX_ONLY = exports.MAX_CHOICES = exports.MAX_QUESTIONS = exports.OTHER_INPUTS = exports.QUESTION_KINDS = void 0;
exports.cleanQuestion = cleanQuestion;
exports.cleanQuestions = cleanQuestions;
exports.questionsFor = questionsFor;
exports.dayOpen = dayOpen;
exports.dayChoices = dayChoices;
exports.answerProblem = answerProblem;
exports.checkAnswers = checkAnswers;
exports.orderAnswers = orderAnswers;
exports.answerWords = answerWords;
exports.QUESTION_KINDS = ["date", "text", "pick", "yes", "long", "other"];
exports.OTHER_INPUTS = ["number", "phone", "email", "link", "any"];
exports.MAX_QUESTIONS = 8;
exports.MAX_CHOICES = 12;
exports.MAX_ONLY = 50;
exports.LABEL_MAX = 120;
exports.HELP_MAX = 200;
exports.CHOICE_MAX = 60;
const LONGEST = { date: 10, text: 120, pick: exports.CHOICE_MAX, yes: 3, long: 500, other: 200 };
const USUAL = { date: 10, text: 40, pick: exports.CHOICE_MAX, yes: 3, long: 500, other: 200 };
const words = (v, max) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const whole = (v, low, high, usual) => {
    const n = Number(v);
    return v !== null && v !== "" && Number.isFinite(n) ? Math.max(low, Math.min(high, Math.round(n))) : usual;
};
const idLike = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v);
const isDay = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
exports.isDay = isDay;
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const weekdayOf = (day) => new Date(`${day}T00:00:00Z`).getUTCDay();
const pageLink = (v) => (typeof v === "string" && /^https:\/\/[^\s"'<>]+$/.test(v) && v.length <= 1000 ? v : "");
/** One question, cleaned. Null when it can't be asked (no words, or nothing to pick from). */
function cleanQuestion(raw) {
    const src = (raw && typeof raw === "object" ? raw : {});
    const kind = src.kind;
    const label = words(src.label, exports.LABEL_MAX);
    if (!exports.QUESTION_KINDS.includes(kind) || !label || !idLike(src.id))
        return null;
    const seen = new Set();
    const choices = kind !== "pick" ? [] : (Array.isArray(src.choices) ? src.choices : []).flatMap((c) => {
        const choice = words(c?.label, exports.CHOICE_MAX);
        if (!choice || !idLike(c?.id) || seen.has(c.id))
            return [];
        seen.add(c.id);
        const photoUrl = pageLink(c.photoUrl);
        return [{ id: c.id, label: choice, ...(photoUrl ? { photoUrl } : {}) }];
    }).slice(0, exports.MAX_CHOICES);
    if (kind === "pick" && !choices.length)
        return null;
    const weekdays = [...new Set((Array.isArray(src.weekdays) ? src.weekdays : [1, 2, 3, 4, 5]).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
    if (kind === "date" && !weekdays.length)
        return null;
    return {
        id: src.id, kind, label, help: words(src.help, exports.HELP_MAX), required: src.required === true,
        only: [...new Set((Array.isArray(src.only) ? src.only : []).filter((p) => typeof p === "string" && p.length > 0 && p.length <= 160))].slice(0, exports.MAX_ONLY),
        choices, max: whole(src.max, 1, LONGEST[kind], USUAL[kind]),
        input: exports.OTHER_INPUTS.includes(src.input) ? src.input : "any",
        notice: whole(src.notice, 0, 60, 2), ahead: whole(src.ahead, 1, 365, 60), weekdays,
        daysOff: [...new Set((Array.isArray(src.daysOff) ? src.daysOff : []).filter(exports.isDay))].sort().slice(0, 60),
    };
}
function cleanQuestions(raw) {
    const seen = new Set();
    return (Array.isArray(raw) ? raw : []).flatMap((q) => {
        const clean = cleanQuestion(q);
        if (!clean || seen.has(clean.id))
            return [];
        seen.add(clean.id);
        return [clean];
    }).slice(0, exports.MAX_QUESTIONS);
}
/** The questions this bag is asked. A day is only asked when something is sent or picked up. */
function questionsFor(questions, productIds, physical) {
    const inBag = new Set(productIds);
    return questions.filter((q) => (q.kind !== "date" || physical) && (!q.only.length || q.only.some((id) => inBag.has(id))));
}
/** Whether a day can be picked. `today` is the shop's own day. */
function dayOpen(q, day, today) {
    return (0, exports.isDay)(day) && day >= addDays(today, q.notice) && day <= addDays(today, q.notice + q.ahead)
        && q.weekdays.includes(weekdayOf(day)) && !q.daysOff.includes(day);
}
/** The days shown, from the first that can be picked; a day the shop is closed stays in the row, crossed out. */
function dayChoices(q, today, count = 14) {
    const last = addDays(today, q.notice + q.ahead);
    let day = addDays(today, q.notice);
    while (day <= last && !dayOpen(q, day, today))
        day = addDays(day, 1);
    const out = [];
    for (; day <= last && out.length < count; day = addDays(day, 1))
        out.push({ day, open: dayOpen(q, day, today) });
    while (out.length && !out[out.length - 1].open)
        out.pop();
    return out;
}
/** What is wrong with one answer, or "" when it can be kept. An empty answer is only wrong when it must be given. */
function answerProblem(q, value, today) {
    const v = typeof value === "string" ? value.trim() : "";
    // A day that must be picked while none is open can't be: the page doesn't ask it, and the order still goes through.
    if (!v)
        return q.required && (q.kind !== "date" || dayChoices(q, today, 1).length > 0) ? "missing" : "";
    if (q.kind === "date")
        return dayOpen(q, v, today) ? "" : "day";
    if (q.kind === "pick")
        return q.choices.some((c) => c.id === v) ? "" : "choice";
    if (q.kind === "yes")
        return v === "yes" || v === "no" ? "" : "choice";
    if (q.kind === "other") {
        if (q.input === "email")
            return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "" : "email";
        if (q.input === "link")
            return /^(https?:\/\/)?[^\s/]+\.[^\s]+$/i.test(v) ? "" : "link";
        if (q.input === "number")
            return /^-?\d{1,12}([.,]\d{1,4})?$/.test(v) ? "" : "number";
        if (q.input === "phone")
            return v.replace(/\D/g, "").length >= 6 ? "" : "phone";
    }
    return "";
}
/** The answer as it is kept on the order: a pick keeps its words, so the order still reads right if a choice is renamed. */
function kept(q, value) {
    if (q.kind === "pick")
        return q.choices.find((c) => c.id === value)?.label || "";
    return q.kind === "long" ? value.trim().slice(0, q.max) : value.replace(/\s+/g, " ").trim().slice(0, q.max);
}
/**
 * Checks a whole set of answers (question id → value). `questions` are the ones this bag is asked: anything else sent is
 * dropped. `problems` names the ones to fix; `answers` is what the order keeps, in the shop's order.
 */
function checkAnswers(questions, given, today) {
    const from = (given && typeof given === "object" && !Array.isArray(given) ? given : {});
    const problems = {};
    const answers = questions.flatMap((q) => {
        const problem = answerProblem(q, from[q.id], today);
        if (problem) {
            problems[q.id] = problem;
            return [];
        }
        const value = typeof from[q.id] === "string" ? kept(q, from[q.id]) : "";
        return value ? [{ id: q.id, kind: q.kind, label: q.label, value }] : [];
    });
    return { answers, problems };
}
/** An order's answers, safe to draw whatever was stored. */
function orderAnswers(order) {
    return (Array.isArray(order?.answers) ? order.answers : []).flatMap((a) => {
        const label = words(a?.label, exports.LABEL_MAX);
        const value = typeof a?.value === "string" ? a.value.trim().slice(0, 500) : "";
        return label && value && exports.QUESTION_KINDS.includes(a.kind) ? [{ id: String(a.id || label), kind: a.kind, label, value }] : [];
    }).slice(0, exports.MAX_QUESTIONS);
}
/** An answer in words: "Friday, January 8", "Yes", or what was typed. */
function answerWords(answer, language = "en") {
    const lang = language === true ? "fr" : language || "en";
    if (answer.kind === "yes")
        return ({ fr: ["Oui", "Non"], es: ["Sí", "No"], de: ["Ja", "Nein"] }[lang] || ["Yes", "No"])[answer.value === "yes" ? 0 : 1];
    if (answer.kind !== "date" || !(0, exports.isDay)(answer.value))
        return answer.value;
    return new Intl.DateTimeFormat({ fr: "fr-CA", es: "es", de: "de" }[lang] || "en-CA", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(new Date(`${answer.value}T12:00:00Z`));
}
