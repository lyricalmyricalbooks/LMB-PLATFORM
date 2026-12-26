// What shops ask for (control room, 26 December 2026). A question that is really a wish ("can shoppers pick a colour?")
// is counted under one idea, so the most wanted thing is plain to see, and when it is ready everyone who asked hears.
// The desk is Inbox › Ideas (ui/ideasPage.js); a question is counted from its own menu.
//
//   GET  /api/control/ideas          { items: [...] }  most wanted first
//   POST /api/control/ideas/save     { id?, title, note?, ticketId?, shopId? } -> { id }
//   POST /api/control/ideas/ask      { id, ticketId? | shopId? }    one more who wants it
//   POST /api/control/ideas/unask    { id, who }                    counted by mistake
//   POST /api/control/ideas/state    { id, state }                  thinking, next, here or no
//   POST /api/control/ideas/tell     { id, words, wordsFr? } -> { told, failed }   writes to each shop not told yet
//   POST /api/control/ideas/remove   { id }
//
// A row (`shopIdeas/<id>`, never readable from a browser):
//   { id, title, note, state, at, by, stateAt, asks: [{ who, shopId | null, ticketId | null, at, toldAt | null }] }
// `who` is the shop's id, or "ticket:<id>" for somebody without a shop yet, so one shop asking twice counts once.
//
// `store`: get, list, create, update, remove (clients/platformStores.js firestoreShopIdeas, lettersFakes.js)
// `ticketOf(id)`: the question. `inbox`: answer and write (services/support/inbox.js), so what you say lands in the
// conversation they started, and they can answer it.
import { createHash, randomBytes } from "node:crypto";
import { ControlError, adminOf } from "./controlRoom.js";
import { activityEntry } from "./activity.js";

export const IDEA_STATES = Object.freeze(["thinking", "next", "here", "no"]);
const MOST_IDEAS = 500;
const MOST_ASKS = 1000;
const line = (value, most) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, most) : "");
const text = (value, most) => (typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim().slice(0, most) : "");

export function createIdeas({ admins, registry, store, ticketOf, inbox, activity = null, now = () => new Date(), newId = () => randomBytes(9).toString("hex") }) {
  const at = () => now().toISOString();
  const mine = (claims) => adminOf(claims, admins, now().getTime());
  const need = async (id) => (typeof id === "string" && id ? await store.get(id) : null) ?? (() => { throw new ControlError(404, "That idea isn't there any more."); })();
  const record = (by, what, detail, shopId) => activity?.record(activityEntry({ at: at(), by, what, ...(shopId ? { shopId } : {}), detail }));

  /** Who is asking: the question's shop, a shop picked by hand, or nobody (an idea of your own). */
  async function asker({ ticketId, shopId }) {
    if (ticketId) {
      const ticket = typeof ticketId === "string" ? await ticketOf(ticketId) : null;
      if (!ticket) throw new ControlError(404, "That question isn't there any more.");
      return { who: ticket.shopId ?? `ticket:${ticket.id}`, shopId: ticket.shopId ?? null, ticketId: ticket.id, at: ticket.openedAt ?? at(), toldAt: null };
    }
    if (!shopId) return null;
    const shop = typeof shopId === "string" ? await registry.getShop(shopId) : null;
    if (!shop) throw new ControlError(404, "Pick one of your shops.");
    return { who: shop.shopId, shopId: shop.shopId, ticketId: null, at: at(), toldAt: null };
  }
  const counted = (asks, one) => (!one || asks.some((a) => a.who === one.who) || asks.length >= MOST_ASKS ? asks : [...asks, one]);

  return {
    async read(claims) {
      mine(claims);
      const [all, shops] = await Promise.all([store.list(), registry.listShops()]);
      const byId = new Map(shops.filter((row) => row.status !== "deleted").map((row) => [row.shopId, row]));
      const items = all.map((idea) => {
        const asks = (idea.asks ?? []).map((a) => {
          const shop = byId.get(a.shopId);
          return { ...a, name: shop?.pressName ?? (a.shopId ? "A shop that has left" : "Somebody setting up"), website: shop?.website ?? null, gone: Boolean(a.shopId && !shop), test: shop?.testShop === true, french: (shop?.mailLanguage ?? shop?.language) === "fr" };
        });
        return { ...idea, asks, toTell: asks.filter((a) => !a.toldAt && !a.gone && !a.test).length };
      }).sort((a, b) => b.asks.length - a.asks.length || b.at.localeCompare(a.at));
      return { items, shops: [...byId.values()].filter((row) => row.testShop !== true).map((row) => ({ shopId: row.shopId, name: row.pressName ?? row.shopId })).sort((a, b) => a.name.localeCompare(b.name)) };
    },

    async save(claims, { id = null, title, note = "", ticketId = null, shopId = null } = {}) {
      const by = mine(claims);
      const words = line(title, 120);
      if (words.length < 3) throw new ControlError(400, "Say what they want in a few words.");
      const one = await asker({ ticketId, shopId });
      if (id) {
        await need(id);
        await store.update(id, (was) => ({ ...was, title: words, note: text(note, 1000), asks: counted(was.asks ?? [], one) }));
        return { id };
      }
      const all = await store.list();
      // The same words again are the same idea: a double press never makes two.
      const same = all.find((idea) => idea.title.toLowerCase() === words.toLowerCase());
      if (same) {
        await store.update(same.id, (was) => ({ ...was, asks: counted(was.asks ?? [], one) }));
        return { id: same.id };
      }
      if (all.length >= MOST_IDEAS) throw new ControlError(409, `${MOST_IDEAS} ideas is the most. Take off some you no longer need.`);
      const made = newId();
      await store.create(made, { id: made, title: words, note: text(note, 1000), state: "thinking", at: at(), by, stateAt: at(), asks: counted([], one) });
      await record(by, "idea-kept", { title: words }, one?.shopId);
      return { id: made };
    },

    async ask(claims, { id, ticketId = null, shopId = null } = {}) {
      mine(claims);
      await need(id);
      const one = await asker({ ticketId, shopId });
      if (!one) throw new ControlError(400, "Pick who asked.");
      const next = await store.update(id, (was) => ({ ...was, asks: counted(was.asks ?? [], one) }));
      return { id, count: next.asks.length };
    },

    async unask(claims, { id, who } = {}) {
      mine(claims);
      await need(id);
      const next = await store.update(id, (was) => ({ ...was, asks: (was.asks ?? []).filter((a) => a.who !== who) }));
      return { id, count: next.asks.length };
    },

    async setState(claims, { id, state } = {}) {
      const by = mine(claims);
      const idea = await need(id);
      if (!IDEA_STATES.includes(state)) throw new ControlError(400, "Pick where the idea is.");
      if (idea.state !== state) {
        await store.update(id, (was) => ({ ...was, state, stateAt: at() }));
        await record(by, "idea-moved", { title: idea.title, state });
      }
      return { id, state };
    },

    /** Tells every shop that asked and hasn't heard. Each is marked as it goes, so sending again reaches only the rest. */
    async tell(claims, { id, words, wordsFr = "" } = {}) {
      const by = mine(claims);
      const idea = await need(id);
      const [english, french] = [text(words, 3000), text(wordsFr, 3000)];
      if (english.length < 10) throw new ControlError(400, "Write a line for the shops that asked.");
      let told = 0;
      const failed = [];
      for (const one of idea.asks ?? []) {
        if (one.toldAt) continue;
        const shop = one.shopId ? await registry.getShop(one.shopId) : null;
        if (one.shopId && (!shop || shop.status === "deleted" || shop.testShop === true)) continue;
        const inFrench = Boolean(french) && (shop?.mailLanguage ?? shop?.language) === "fr";
        const requestId = `idea-${createHash("sha256").update(`${id} ${one.who}`).digest("hex").slice(0, 24)}`;
        const body = inFrench ? french : english;
        try {
          if (one.ticketId && (await ticketOf(one.ticketId))) await inbox.answer(claims, { id: one.ticketId, body, requestId });
          else await inbox.write(claims, { shopId: one.shopId, subject: inFrench ? `Vous l’aviez demandé : ${idea.title}` : `You asked for this: ${idea.title}`, body, requestId });
          await store.update(id, (was) => ({ ...was, asks: was.asks.map((a) => (a.who === one.who ? { ...a, toldAt: at() } : a)) }));
          told += 1;
        } catch (failure) { failed.push({ name: shop?.pressName ?? "Somebody setting up", error: failure?.message ?? "It wasn’t sent." }); }
      }
      if (told) await record(by, "idea-told", { title: idea.title, shops: told });
      return { told, failed };
    },

    async remove(claims, { id } = {}) {
      const by = mine(claims);
      const idea = await need(id);
      await store.remove(id);
      await record(by, "idea-removed", { title: idea.title });
      return { id };
    },
  };
}

const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
export const ideaRoutes = (ideas) => ({
  "GET /api/control/ideas": (claims) => ideas.read(claims),
  ...Object.fromEntries([["save", "save"], ["ask", "ask"], ["unask", "unask"], ["state", "setState"], ["tell", "tell"], ["remove", "remove"]]
    .map(([path, name]) => [`POST /api/control/ideas/${path}`, (claims, request) => ideas[name](claims, body(request))])),
});
