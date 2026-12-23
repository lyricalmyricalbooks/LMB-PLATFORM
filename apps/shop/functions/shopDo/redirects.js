// The helper and old web addresses (step 4 of "the Helper does everything", 23 December 2026): where someone lands who
// follows a link to a page that moved. The list lives in numbered pages the admin writes in one go
// (site/redirects.ts), so the owner's press saves it there (admin/helper/finishCatalog.ts), and Undo takes it out again.
"use strict";
const { refuse, text } = require("./common");

const path = (value) => { const s = text(value, 500).replace(/^https?:\/\/[^/]+/i, ""); return s && !s.startsWith("/") ? `/${s}` : s; };
const page = (plan) => ({ tab: "settings/general", button: "Open Your shop", prefill: {}, ...plan });

async function add(ctx, request) {
  const from = path(request.from) || refuse("Say which old address, like /old-page.");
  const to = /^https:\/\//i.test(text(request.to, 500)) ? text(request.to, 500) : path(request.to) || refuse("Say where it should lead.");
  return page({ title: "Send an old address to a new page", finish: { run: "addRedirect", args: { from, to } }, rows: [["Old address", from], ["Leads to", to]] });
}
async function remove(ctx, request) {
  const from = path(request.from) || refuse("Say which old address.");
  return page({ title: "Stop sending an old address on", finish: { run: "dropRedirect", args: { from } }, rows: [["Old address", from]] });
}

module.exports = {
  actions: {},
  opens: {
    "address.forward": { kind: "setting", ai: "from (the old address, like /old-page), to (the page it should lead to, like /books/mug): when a page moved, send people who follow the old link to the new one", plan: add },
    "address.forward_stop": { kind: "setting", ai: "from (the old address): stop sending an old address on", plan: remove },
  },
};
