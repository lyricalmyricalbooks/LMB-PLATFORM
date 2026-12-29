// Every other platform page: sign-up, joining, a press's account and billing, help, terms, status, the platform's own
// emails and the public website, on the walkthrough's pretend platform.
import { LOOK, serveWalkthrough } from "../platform.mjs";

// Pages a person signs in to or fills in; the public website's addresses are read from the code that draws it.
const OWN = ["signup/", "join/", "account/", "account/billing?shop=moth-press", "account/billing?shop=paper-wasp", "account/billing?shop=fieldnote", "see-your-shop/", "help/", "terms/", "trust/", "status/", "inbox"];
const STATES = ["account/?as=newcomer@example.com", "signup/?as=owner@example.com"];
const site = async (load) => Object.keys((await load("site/pages/index.js")).publicPages()).map((p) => p.replace(/^\//, "").replace(/index\.html$/, "")).map((p) => p || "waitlist/");

export default {
  name: "platform", title: "Colophon public and account pages", ...LOOK,
  papers: { mail: ["services", "signup", "accounts"] },
  dirs: ["signup", "join", "accounts", "see-your-shop", "help", "terms", "trust", "status", "waitlist", "site/pages"],
  skipFiles: ["site/pages/index.js"],
  pages: async ({ root }) => [...new Set([...OWN, ...(await site(async (f) => import(`file://${root}/${f}`)))])],
  ready: "h1:visible, h2:visible, main:visible",
  serve(one, open) { return serveWalkthrough(this, one, open); },
  address: (s) => s.page,
  async starts(load) {
    return [...new Set([...OWN, ...(await site(load))])].map((page) => ({ page })).concat(STATES.map((page) => ({ page, shallow: true })));
  },
};
