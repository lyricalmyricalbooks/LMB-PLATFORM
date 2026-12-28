// Messages › Sends by itself, and Messages › Who hears from you (control-room/letters.js): the emails that go out as each
// shop's day comes, each with its switch, and who asked for news, who stopped it and who is waiting for a place. Both read
// /control/letters, as the Write page does. Pure DOM through the `el` the page passes in.
import { MOMENTS } from "../letterWords.js";
import { autoWords, letterButton as button, nameOfLetter, plural } from "./lettersUi.js";
import { board, nothing, pair, picks, rows } from "./rows.js";
import { face, figureTile, noteTile } from "./tiles.js";
import { offerSwitch } from "./offerUi.js";

const MARKS = { joined: ["shops", "mint"], notopen: ["clock", "apricot"], opened: ["shop", "sky"], nosale: ["search", "lilac"], sale: ["tag", "mint"], quiet: ["bell", "apricot"], waiting: ["people", "sky"] };
const EXAMPLES = {
  joined: "A hello from you, and where to begin.", notopen: "Offer a hand to someone who got stuck.", opened: "Ask how the first weeks went.", nosale: "Three ideas for a first sale.",
  sale: "Congratulate them, in your own words.", quiet: "Ask what would help.", waiting: "Say thank you, and what happens next.",
};
const day = (iso) => new Date(iso).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" });

export function createMessagesDesk({ el, api, say, askYes, unread, autosHost, readersHost, begin, openShop }) {
  const post = (what, body) => api("POST", `/control/letters/${what}`, body);
  const read = () => api("GET", "/control/letters");
  const stopped = (view) => (view.paused ? noteTile({ el }, { mark: "alert", tint: "apricot", title: "Every message is stopped", words: "Nothing below goes out until you let messages go again.", action: el("a", { className: "rp-btn rp-btn-secondary", href: "#messages", textContent: "Go to Write" }) }) : null);

  async function openAutos() {
    try {
      const view = await read();
      const mine = view.letters.filter((l) => l.auto);
      const flip = (letter) => offerSwitch({ el }, letter.state === "auto", `${nameOfLetter(letter)}, sends by itself`, async (on) => {
        const words = on ? `Turn on “${nameOfLetter(letter)}”? It goes ${autoWords(letter.auto).toLowerCase()}, once each, from today on. Nobody hears about anything from before.` : `Turn off “${nameOfLetter(letter)}”? Nobody else gets it.`;
        if (!(await askYes(words, { yes: on ? "Turn it on" : "Turn it off" }))) return;
        try { await post("auto", { id: letter.id, on }); say(on ? "It’s on." : "It’s off."); } catch (failure) { say(failure.message); }
        await openAutos();
      });
      const list = mine.length ? rows({ el }, mine.map((l) => ({
        mark: MARKS[l.auto.when]?.[0] ?? "mail", tint: MARKS[l.auto.when]?.[1] ?? "sky", title: nameOfLetter(l), open: () => { location.hash = `messages/${l.id}`; },
        sub: `${autoWords(l.auto)}${l.got ? `. ${plural(l.got, "email")} sent` : ". Nobody yet"}`, level: l.state === "auto" ? "good" : "none", words: l.state === "auto" ? "On" : "Off", action: flip(l),
      })), { label: "Yours" }) : nothing({ el }, "None yet", "Pick a moment below, write it once, and turn it on when you’re happy with it.");
      const moments = el("div", { className: "cr-moments" }, ...MOMENTS.map((m) => {
        const b = el("button", { type: "button", className: "cr-moment" }, el("b", { textContent: m.words }), el("span", { textContent: EXAMPLES[m.id] }));
        b.addEventListener("click", () => begin("new", b, null, { auto: m.id }));
        return b;
      }));
      autosHost.replaceChildren(...[stopped(view), board({ el }, { title: "Yours", lead: "Each goes once to a shop, in the daytime where it is. News goes only to owners who asked for it." }, list),
        board({ el }, { title: "Add one", lead: "What should it follow?" }, moments),
        noteTile({ el }, { mark: "mail", tint: "sky", title: "Colophon already sends some by itself", words: "Tips in the free trial, tips for a first sale, the monthly check-up, a check-in on quiet shops. See them, change your mind about them, and pause them.", action: el("a", { className: "rp-btn rp-btn-secondary", href: "#emails", textContent: "See them" }) })].filter(Boolean));
    } catch (failure) { unread(autosHost, "These couldn’t be read", failure, openAutos); }
  }

  async function openReaders() {
    try {
      const view = await read();
      const shops = view.shops.filter((s) => !s.test);
      const of = { asked: shops.filter((s) => s.asked && !s.stopped), none: shops.filter((s) => !s.asked && !s.stopped), stopped: shops.filter((s) => s.stopped) };
      const { people } = view;
      const waiting = people.filter((p) => !p.stopped);
      const list = el("div");
      const show = (id) => list.replaceChildren(of[id].length ? rows({ el }, of[id].map((s) => ({
        shop: { name: s.name, website: s.website }, title: s.name, open: () => openShop(s.shopId), sub: id === "asked" ? `Said yes on ${day(s.askedAt)}` : id === "stopped" ? `Stopped it on ${day(s.stopped)}` : s.email ? null : "No email address",
        level: id === "asked" ? "good" : id === "stopped" ? "bad" : "none", words: id === "asked" ? "Gets news" : id === "stopped" ? "Stopped" : "Hasn’t said",
      })), { label: "Shops", shown: 12 }) : nothing({ el }, { asked: "Nobody yet", none: "Everyone has said yes or no", stopped: "Nobody has stopped it" }[id], id === "asked" ? "Ask them on their Home. They say yes with one press." : ""));
      const first = of.none.length ? "none" : "asked";
      show(first);
      const ask = button({ el }, "Ask them on their Home", "ink", () => begin("new", ask, null, { ready: "asknews" }));

      const most = el("select", { className: "rp-select", ariaLabel: "News emails a week to one owner" }, ...[1, 2, 3, 5, 7].map((n) => el("option", { value: n, textContent: `At most ${plural(n, "email")}`, selected: n === view.weekMost })));
      most.addEventListener("change", async () => { most.disabled = true; try { await post("pace", { most: Number(most.value) }); say("Saved."); } catch (failure) { say(failure.message); most.value = String(view.weekMost); } most.disabled = false; });

      readersHost.replaceChildren(...[
        el("div", { className: "cr-readers-three" },
          figureTile({ el }, { title: "Get news by email", figure: String(of.asked.length), lead: `of ${plural(shops.length, "shop")}`, tint: "mint" }),
          figureTile({ el }, { title: "Haven’t said", figure: String(of.none.length), lead: "They see news on their Home", tint: "sky" }),
          figureTile({ el }, { title: "On the waiting list", figure: view.peopleUnread ? "?" : String(waiting.length), lead: view.peopleUnread ? "The list couldn’t be read" : people.length > waiting.length ? `${people.length - waiting.length} stopped the emails` : "You can write to them", tint: "lilac" })),
        board({ el }, { title: "Shops", aside: of.none.length ? ask : null, lead: "The terms promise news only to those who ask. Bills and messages about their shop always go." },
          picks({ el }, [{ id: "none", words: "Haven’t said", n: of.none.length }, { id: "asked", words: "Get news", n: of.asked.length }, { id: "stopped", words: "Stopped", n: of.stopped.length }], first, show, "Which shops"), list),
        pair({ el }, "even",
          board({ el }, { title: "How often", lead: "News to one owner in seven days. The rest waits its turn." }, most),
          board({ el }, { title: "The waiting list", lead: "Asked for a place, and not invited yet." }, people.length ? rows({ el }, people.map((p) => ({ picture: face({ el }, p.name), title: p.name, sub: `Joined ${day(p.joinedAt)}`, level: p.stopped ? "bad" : "good", words: p.stopped ? "Stopped" : "Gets emails" })), { label: "The waiting list", shown: 6 }) : nothing({ el }, view.peopleUnread ? "The list couldn’t be read" : "Nobody is waiting", view.peopleUnread ? "Press refresh at the top to try again." : ""))),
      ].filter(Boolean));
    } catch (failure) { unread(readersHost, "Who hears from you couldn’t be read", failure, openReaders); }
  }

  return { openAutos, openReaders };
}
