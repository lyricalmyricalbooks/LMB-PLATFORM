// The answers to a question in a message (letters.js): the page a press in the email opens, and the count. Mail filters
// open every link by themselves, so an answer only counts once the person presses Send on that page. They can change it
// later, and add a few words.
import { personal } from "./letterWords.js";

const MOST_WORDS = 500;
const wordsOf = (value) => String(value ?? "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, MOST_WORDS);
const button = "font:inherit;font-weight:600;min-height:48px;padding:0 24px;border:0;border-radius:999px;background:#111;color:#fff;cursor:pointer";

/** Its questions, and the ones it asked before it was changed (letters.js freezeSent): an old email still answers its own. */
const asksOf = (letter) => [...letter.blocks, ...(letter.pastBlocks ?? [])].filter((b) => b.kind === "ask");
const sameAsk = (a, b) => a.text === b.text && a.answers.join("\n") === b.answers.join("\n");

/** One question's count and what people added: [{ id, text, answers: [{ words, count }], said: [{ name, answer, words, at }] }]. */
export function answersOf(letter, nameOf) {
  const asks = asksOf(letter);
  // A question kept as it was reads as one, however often the message was switched off and on.
  return asks.filter((b, i) => asks.findIndex((other) => sameAsk(other, b)) === i).map((b) => {
    const ids = asks.filter((other) => sameAsk(other, b)).map((other) => other.id);
    const given = Object.entries(letter.answers ?? {}).flatMap(([shopId, one]) => { const id = ids.find((x) => one[x]); return id ? [{ shopId, ...one[id] }] : []; });
    return {
      id: b.id, text: personal(b.text, { name: null, shop: null }),
      answers: b.answers.map((words, i) => ({ words, count: given.filter((g) => g.i === i).length })).filter((a) => a.words),
      said: given.filter((g) => g.words).sort((x, y) => String(y.at).localeCompare(String(x.at))).map((g) => ({ name: nameOf(g.shopId), answer: b.answers[g.i], words: g.words, at: g.at })),
    };
  }).filter((q, i) => i < letter.blocks.filter((b) => b.kind === "ask").length || q.answers.some((a) => a.count));
}

/** What one reader answered, in the words they pressed; the first question they answered when there are more. */
export function answerOf(letter, shopId) {
  const block = asksOf(letter).find((b) => letter.answers?.[shopId]?.[b.id]);
  return block ? block.answers[letter.answers[shopId][block.id].i] ?? null : null;
}

export function answerPages({ page, escape, keyOf, readerOf, store, pressedBy, at }) {
  async function asked(query) {
    if (query.k === "test") return { test: true };
    const { letter, shopId } = await keyOf(query);
    const block = letter && asksOf(letter).find((b) => b.id === query.b);
    const i = /^[0-3]$/.test(String(query.a ?? "")) ? Number(query.a) : null;
    if (!shopId || !block || i === null || !block.answers[i]) return null;
    // In the words they read: their shop's name in it, and in French when that is how the email came.
    const reader = await readerOf(shopId);
    const fr = letter.fr?.subject && reader.french ? (block.fr ?? letter.fr.blocks?.[block.id]) : null;
    return { letter, shopId, block, i, question: personal(fr?.text || block.text, reader), words: fr?.answers?.[i] || block.answers[i] };
  }
  const gone = () => page("This link has run out", "<p style=\"margin:0\">Reply to the email instead and tell us in your own words.</p>");
  const test = () => page("This is a test", "<p style=\"margin:0\">A real reader would send their answer from here. Nothing is counted.</p>");
  return {
    async answerPage(query) {
      const found = await asked(query);
      if (!found) return gone();
      if (found.test) return test();
      const here = `/n/answer?l=${query.l}&k=${query.k}&b=${found.block.id}&a=${found.i}`;
      return page(found.question, `<p style="margin:0">Your answer: <b>${escape(found.words)}</b></p><form method="post" action="${escape(here)}" style="margin:18px 0 0"><label style="display:block;margin:0 0 6px;font-size:15px" for="words">Anything to add? You can leave this empty.</label><textarea id="words" name="words" maxlength="${MOST_WORDS}" rows="4" style="font:inherit;width:100%;box-sizing:border-box;border:1px solid #d9d5cc;border-radius:16px;padding:12px 14px;margin:0 0 16px"></textarea><button style="${button}">Send my answer</button></form>`);
    },
    async answer(query, words) {
      const found = await asked(query);
      if (!found) return gone();
      if (found.test) return test();
      const { letter, shopId, block, i } = found;
      await store.update(letter.id, (row) => (row ? { ...row, answers: { ...row.answers, [shopId]: { ...row.answers?.[shopId], [block.id]: { i, words: wordsOf(words), at: at() } } } } : null));
      await pressedBy(letter, shopId);
      return page("Thank you", `<p style="margin:0">We have your answer: <b>${escape(found.words)}</b>. Press another one in the email to change it.</p>`);
    },
  };
}
