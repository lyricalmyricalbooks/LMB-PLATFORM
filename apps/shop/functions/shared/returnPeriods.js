// GENERATED from src/shared/returnPeriods.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.returnPeriods = returnPeriods;
exports.unfiledReturns = unfiledReturns;
// Sales tax filing periods (Sales tax plan, steps 4 and 7): the periods a frequency makes and their due dates, shared by the
// Tax centre (admin/stockroom/salesTaxReturns.ts) and the control room's late returns view (control-room/taxReturns.js reads
// the built copy). Pure.
const shopTimeZone_1 = require("./shopTimeZone");
const salesTaxSetup_1 = require("./salesTaxSetup");
const pad = (n) => String(n).padStart(2, "0");
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const addMonths = (y, m, n) => { const i = y * 12 + (m - 1) + n; return [Math.floor(i / 12), (i % 12) + 1]; };
const STEP = { monthly: 1, quarterly: 3, yearly: 12, other: 3 };
/**
 * The filing periods for a frequency, newest first: the one running now and `count - 1` before it. Periods line up with
 * the month the owner said their period started (`anchor`, a date; January when blank). `us` puts the due date on the
 * 20th of the month after (most states); otherwise the CRA's: a month after the period ends, three for a yearly filer.
 */
function returnPeriods(frequency, anchor, now, count = 6, us = false) {
    const step = STEP[frequency || "quarterly"] || 3;
    const today = (0, shopTimeZone_1.shopCalendarDay)(now);
    const anchorMonth = /^\d{4}-\d{2}/.test(anchor || "") ? Number(anchor.slice(5, 7)) : 1;
    const ty = Number(today.slice(0, 4)), tm = Number(today.slice(5, 7));
    // Months since the anchor month, rounded down to a whole period.
    const since = ((ty * 12 + tm - 1) - (ty * 12 + anchorMonth - 1) + 1200) % 1200;
    let [y, m] = addMonths(ty, tm, -(since % step));
    const out = [];
    for (let n = 0; n < count; n += 1) {
        const [ey, em] = addMonths(y, m, step - 1);
        const start = `${y}-${pad(m)}-01`;
        const end = `${ey}-${pad(em)}-${pad(lastDay(ey, em))}`;
        const [dy, dm] = addMonths(ey, em, us ? 1 : step === 12 ? 3 : 1);
        const due = us ? `${dy}-${pad(dm)}-20` : `${dy}-${pad(dm)}-${pad(lastDay(dy, dm))}`;
        const label = step === 12 ? (m === 1 ? String(y) : `${MONTHS[m - 1]} ${y} to ${MONTHS[em - 1]} ${ey}`)
            : step === 1 ? `${MONTHS[m - 1]} ${y}` : `${MONTHS[m - 1]} to ${MONTHS[em - 1]} ${ey}`;
        out.push({ id: `${start}~${end}`, label, start, end, due, open: today <= end });
        [y, m] = addMonths(y, m, -step);
    }
    return out;
}
/**
 * The returns past their due date that the shop hasn't marked filed (`saved` is the Tax centre's `salesTaxReturns`), oldest
 * first. Money isn't counted here, so a period with nothing to file is listed too: the control room calls these "not marked filed".
 */
function unfiledReturns(setup, saved, now, count = 12) {
    if (!setup?.registered)
        return [];
    const today = (0, shopTimeZone_1.shopCalendarDay)(now);
    const first = String(setup.periodStart || setup.doneAt || "").slice(0, 10);
    const out = [];
    for (const office of (0, salesTaxSetup_1.taxOffices)(setup)) {
        const us = office.id.startsWith("us-");
        const permit = us ? (setup.permits || []).find((p) => `us-${p.code}` === office.id) : null;
        const periods = returnPeriods(us ? permit?.frequency : setup.frequency, setup.periodStart, now, count, us);
        for (const p of periods) {
            const key = `${office.id}:${p.id}`;
            if ((first && p.end < first) || p.due >= today || saved?.[key]?.filedAt)
                continue;
            out.push({ key, office: office.name, label: p.label, due: p.due });
        }
    }
    return out.sort((a, b) => a.due.localeCompare(b.due));
}
