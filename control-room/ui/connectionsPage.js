// Behind the scenes › Set up › Connections (control-room/connections.js): every outside company Colophon is signed up
// with, whether it's connected, how many shops use it, and what is left to connect one. Read only: keys go into Google's
// secret store, never into this page. Pure DOM through the `el` the page passes in.
import { board, facts, rows } from "./rows.js";
import { chips } from "./tiles.js";
import { DEPLOY_STEP, SETTINGS_PAGE, secretsPageOf } from "../launch.js";

/** name; what it gives, in one line; `site`, where its keys come from; `go`, the page of the room that sets it up. */
export const WORDS = Object.freeze({
  "stripe-test": { name: "Stripe, for tests", gives: "Practice payments, and the check before every update.", site: "https://dashboard.stripe.com/test/apikeys", go: "launch" },
  "stripe-live": { name: "Stripe, for real money", gives: "Shops take cards, and their plans are paid.", site: "https://dashboard.stripe.com/apikeys", go: "launch" },
  gmail: { name: "Google Workspace", gives: "Every email Colophon sends.", go: "email-setup" },
  github: { name: "GitHub", gives: "Updates start the moment you press.", site: "https://github.com/settings/personal-access-tokens/new", go: "launch" },
  "open-shops": { name: "Opening a shop’s admin", gives: "You look inside a shop to help.", go: "launch" },
  google: { name: "Google", gives: "Search, Analytics, Ads, Drive and Calendar.", site: "https://console.cloud.google.com/apis/credentials", go: "launch" },
  quickbooks: { name: "QuickBooks", gives: "Sales go to a shop’s books each night.", site: "https://developer.intuit.com" },
  shippo: { name: "Shippo", gives: "Live shipping prices and labels.", site: "https://goshippo.com" },
  meta: { name: "Facebook and Instagram", gives: "Posts, and products for sale there.", site: "https://developers.facebook.com/apps" },
  pinterest: { name: "Pinterest", gives: "Pins, and products for sale there.", site: "https://developers.pinterest.com/apps" },
  tiktok: { name: "TikTok", gives: "Posts from the shop’s admin.", site: "https://developers.tiktok.com/apps" },
  "tiktok-ads": { name: "TikTok product list", gives: "Products for ads on TikTok.", site: "https://business-api.tiktok.com/portal" },
  snapchat: { name: "Snapchat", gives: "Products for ads on Snapchat.", site: "https://business.snapchat.com" },
  reddit: { name: "Reddit", gives: "Products for ads on Reddit.", site: "https://www.reddit.com/prefs/apps" },
  ebay: { name: "eBay", gives: "Products sold on eBay, with one stock count.", site: "https://developer.ebay.com/my/keys" },
  amazon: { name: "Amazon", gives: "Products sold on Amazon, with one stock count.", site: "https://solutionproviderportal.amazon.com" },
  klaviyo: { name: "Klaviyo", gives: "A shop signs in, instead of pasting a code.", site: "https://www.klaviyo.com/manage-apps" },
  mailchimp: { name: "Mailchimp", gives: "A shop signs in, instead of pasting a code.", site: "https://admin.mailchimp.com/account/oauth2/" },
  slack: { name: "Slack", gives: "Order news in a shop’s own channel.", site: "https://api.slack.com/apps" },
  discord: { name: "Discord", gives: "Order news in a shop’s own channel.", site: "https://discord.com/developers/applications" },
  plaid: { name: "Plaid", gives: "The bank feed, an extra on a shop’s plan.", site: "https://dashboard.plaid.com/developers/keys", go: "launch" },
  "google-wallet": { name: "Google Wallet", gives: "Shop cards on customers’ Android phones.", site: "https://pay.google.com/business/console", go: "launch" },
  twilio: { name: "Twilio", gives: "Booking reminders by text, paid by each shop.", site: "https://console.twilio.com/", go: "launch" },
});
const GROUPS = {
  colophon: { title: "Colophon runs on these" },
  shops: { title: "Shops can connect these", lead: "Until one is connected, shops see “Opening soon”, or paste a code instead." },
  extras: { title: "Extras for shops" },
};
/** Whose logo stands for one (shared/brand-logos); a company the kit has no logo for keeps the plain mark. */
const LOGO = Object.freeze({ "stripe-test": "stripe", "stripe-live": "stripe", "tiktok-ads": "tiktok", meta: "facebook" });
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** How one stands, as [level, words]. */
export function standsAs(item) {
  if (item.stopped) return ["bad", `Stopped in ${plural(item.stopped, "shop")}`];
  if (item.state === "on" && item.stopped === null) return ["warn", "Couldn’t be checked"];
  if (item.state === "on") return ["good", item.shops ? plural(item.shops, "shop") : "Connected"];
  return item.state === "part" ? ["warn", "Half done"] : ["none", "Not connected"];
}

export function createConnectionsPage({ el, api, host, unread, waiting, say, openDrawer, closeDrawer, logo = () => null }) {
  let view = null;
  const press = (words, tone, onPress) => { const b = el("button", { type: "button", className: `rp-btn rp-btn-${tone}`, textContent: words }); b.addEventListener("click", () => onPress(b)); return b; };
  const out = (words, href) => el("a", { className: "rp-btn rp-btn-secondary", href, target: "_blank", rel: "noopener noreferrer", textContent: words });
  const go = (hash) => { closeDrawer(); location.hash = hash; };

  async function open(id = null) {
    if (!view) host.replaceChildren(waiting());
    try {
      view = await api("GET", "/control/connections");
      draw();
      const one = id && view.groups.flatMap((group) => group.items).find((item) => item.id === id);
      if (one) detail(one);
    } catch (failure) { unread(host, "Connections couldn’t be read", failure, () => open(id)); }
  }

  function draw() {
    const rank = (item) => (item.stopped ? 0 : item.state === "part" ? 1 : item.state === "on" ? 2 : 3);
    host.replaceChildren(...view.groups.map((group) => {
      const on = group.items.filter((item) => item.state === "on").length;
      return board({ el }, { title: GROUPS[group.id].title, lead: GROUPS[group.id].lead ?? null, aside: `${on} of ${group.items.length} connected` },
        rows({ el }, [...group.items].sort((a, b) => rank(a) - rank(b)).map((item) => {
          const [level, words] = standsAs(item);
          const picture = logo(LOGO[item.id] ?? item.id);
          return { ...(picture ? { picture } : { mark: "link", tint: { good: "mint", warn: "apricot", bad: "alert" }[level] ?? "paper" }), title: WORDS[item.id].name, open: () => detail(item), sub: WORDS[item.id].gives, level, words };
        }), { label: GROUPS[group.id].title }));
    }));
  }

  function copyLine(words) {
    const b = press("Copy", "ghost", async () => { try { await navigator.clipboard.writeText(words); b.textContent = "Copied"; setTimeout(() => { b.textContent = "Copy"; }, 2000); } catch { say("Your browser didn’t let that be copied."); } });
    b.setAttribute("aria-label", `Copy ${words}`);
    return el("span", { className: "cr-copy" }, el("code", { textContent: words }), b);
  }

  function detail(item) {
    const words = WORDS[item.id];
    const [level, state] = standsAs(item);
    const left = item.needs.filter((need) => !need.there);
    const keys = left.filter((need) => need.kind === "key");
    const settings = left.filter((need) => need.kind === "setting");
    const steps = item.state === "on" || !item.needs.length ? null : el("div", { className: "cr-fix-what" }, el("h3", { textContent: "To connect it" }),
      el("ol", { className: "cr-how" },
        keys.length ? el("li", {}, `Sign in to ${words.name.split(",")[0]} and make Colophon’s app there. It gives you its keys.`) : null,
        keys.length ? el("li", {}, `In Google’s secret store, save ${keys.length === 1 ? "it" : "each"} under ${keys.length === 1 ? "this name" : "one of these names"}.`, ...keys.map((need) => copyLine(need.name))) : null,
        settings.length ? el("li", {}, "In GitHub, add to the server settings.", ...settings.map((need) => copyLine(need.name.includes("=") ? need.name : `${need.name}=`))) : null,
        el("li", {}, "Run Deploy the platform. It takes about five minutes, then this page says Connected.")),
      el("div", { className: "cr-card-actions" }, words.site && (keys.length || settings.some((need) => !need.name.includes("="))) ? out(`Open ${words.name.split(",")[0]}`, words.site) : null, keys.length ? out("Secret store", secretsPageOf(view.project)) : null, settings.length ? out("Server settings", SETTINGS_PAGE) : null, out("Deploy", DEPLOY_STEP.href)));
    openDrawer(words.name, null, [
      chips({ el }, [{ words: state, tint: level === "good" ? "mint" : level === "bad" ? "alert" : level === "warn" ? "apricot" : "sky" }]),
      facts({ el }, [["What it gives", words.gives.replace(/\.$/, "")], item.shops === null ? null : ["Shops using it", item.shops ? String(item.shops) : "None yet"], item.needs.length ? ["Keys and settings", `${item.needs.filter((need) => need.there).length} of ${item.needs.length} there`] : null]),
      item.stopped ? el("p", { className: "cr-board-lead", textContent: "A shop connects it again from its own admin. Shops lists which ones." }) : null, steps,
      el("div", { className: "cr-card-actions" }, item.stopped ? press("See the shops", "primary", () => go("shops")) : null, words.go && item.state !== "on" ? press(words.go === "launch" ? "Launch has the steps" : "Set it up", "primary", () => go(words.go)) : null),
    ].filter(Boolean)).classList.add("cr-fix");
  }
  return { open };
}
