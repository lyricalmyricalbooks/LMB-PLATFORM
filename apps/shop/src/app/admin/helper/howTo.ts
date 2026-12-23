// How-to questions asked in the chat are answered from the platform's own help articles (help/articles.js): no AI, no
// cost. Anything about the shop's own numbers, or a plain instruction, still goes to the helper's server.
import { helpList, queryStems, scoreAnswer, type HelpEntry } from "../helpAnswers";

const ASKING = /^\s*(how (do|can|would|should) (i|we|you)|how to|where (do|can|is|are)|can (i|we|my|customers|buyers)|what (happens|is|are|if|do i)|why|help)\b/i;
/** Questions about where this shop stands: what is left before opening, one order. A help article can't know. */
const MY_SHOP = /\b(still|left) (to|have|need|missing)\b|\bbefore (i|we) (can )?(open|sell|launch|go live)\b|\border #?\d+/i;
/** Questions about this shop's own figures, which only the shop's records can answer. */
const FIGURES = /\bhow (many|much)\b|\b(today|yesterday|tonight|(this|last) (week|month|year)|so far|sold|best.?sell\w*|revenue|takings)\b/i;

/** The article that answers `words`, or null. `loose` skips the question test: the server had nothing to say. */
export function howTo(list: readonly HelpEntry[], words: string, loose = false): HelpEntry | null {
  if (!loose && (!ASKING.test(words) || FIGURES.test(words) || MY_SHOP.test(words))) return null;
  const best = helpList(list, { text: words, topic: "All" }).items[0];
  const stems = queryStems(words);
  // Only a confident match: mostly words from the article's question, not a stray one deep in its text.
  return best && scoreAnswer(best, stems) >= Math.max(5, 3 * stems.length) ? best : null;
}
