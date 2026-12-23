// The helper and downloads (step 10 of "the Helper does everything", 23 December 2026): any list or report as a
// spreadsheet. This only says which one and for when. The owner's browser makes the file with the page's own code
// (admin/helper/downloads.ts), so no customer and no figure comes back to the AI.
"use strict";
const { shopDate } = require("../shared/preorder");
const { refuse, text } = require("./common");
const { lower } = require("./people");

// name: [title, the page it lives on, that page's button, whose yes it needs, when: "" (as it is now), "any" (a year,
// quarter or month, else everything) or "year"].
const FILES = {
  orders: ["Your orders", "orders", "Open Orders", "customer", "any"], sales: ["Your sales", "sales", "Open All sales", "money", "any"],
  customers: ["Your customers", "customers", "Open Customers", "customer", ""], products: ["Your products", "catalog", "Open Products", "", ""],
  stock: ["Your stock", "inventory", "Open Inventory", "", ""], reorder: ["What to reorder", "inventory", "Open Inventory", "", ""],
  codes: ["Your discount codes", "discounts", "Open Discounts", "", ""], gift_cards: ["Your gift cards", "giftCards", "Open Gift cards", "customer", ""],
  product_profit: ["Profit by product", "analytics", "Open Analytics", "money", ""], came_back: ["Who came back", "analytics", "Open Analytics", "money", ""],
  profit: ["Profit and loss", "stockroom/bkreports", "Open Reports", "money", "year"], ledger: ["Every sale and cost", "stockroom/bkreports", "Open Reports", "money", "year"],
  costs: ["Costs by kind", "stockroom/bkreports", "Open Reports", "money", "year"], drives: ["Your drives", "stockroom/bkreports", "Open Reports", "money", "year"],
  tax_returns: ["Your sales tax returns", "stockroom/bkreports", "Open Reports", "money", ""], balance: ["What you own and owe", "stockroom/bkreports", "Open Reports", "money", ""],
  cash_ahead: ["The next 90 days", "stockroom/bkreports", "Open Reports", "money", ""], stock_value: ["What your stock is worth", "stockroom/bkreports", "Open Reports", "money", ""],
  tax_pack: ["Your tax pack", "stockroom/bkreports", "Open Reports", "money", "year"],
};
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const said = (period) => { const [year, part] = period.split("-"); return !part ? year : part.startsWith("Q") ? `${part} ${year}` : `${MONTHS[Number(part) - 1]} ${year}`; };

function download(ctx, request) {
  const what = lower(request.what).replace(/ /g, "_"), [title, tab, button, kind, when] = Object.hasOwn(FILES, what) ? FILES[what] : refuse("Say which list or report to download.");
  const thisYear = shopDate(ctx.now).slice(0, 4), raw = text(request.period, 10).toUpperCase(), dated = /^Q[1-4]$/.test(raw) ? `${thisYear}-${raw}` : raw;
  if (dated && !/^20\d{2}(-(Q[1-4]|0[1-9]|1[0-2]))?$/.test(dated)) refuse("Give a year, a quarter like 2026-Q3, or a month like 2026-11.");
  const period = when === "year" ? (dated || thisYear).slice(0, 4) : when === "any" ? dated : "";
  return { tab, title: `Download ${title.replace(/^./, (c) => c.toLowerCase())}${period ? `, ${said(period)}` : ""}`, button, prefill: {}, rows: [], finish: { run: "downloadFile", args: { what, period }, ...(kind ? { also: [kind] } : {}) } };
}

module.exports = {
  opens: {
    "file.download": { ai: `what (one of: ${Object.keys(FILES).join(", ")}; tax_pack = everything for the year's taxes with receipts; sales = every sale, online and by hand), period? (2026, 2026-Q3 or 2026-11): give the owner a spreadsheet of it. For any "download", "export" or "send me the list"`, plan: download },
  },
  FILES,
};
