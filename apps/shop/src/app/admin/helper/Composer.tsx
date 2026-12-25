import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { CornerDownLeft, PencilLine } from "lucide-react";
import { helperData } from "./data";
import { suggest, type Suggestion } from "./suggest";
import type { Page } from "./goTo";
import { useShopWords } from "../shopWords";

// The shop's product names and what is switched off, read once when somebody first types here.
let known: Promise<{ names: string[]; off: string[] }> | null = null;
export const forgetNames = () => { known = null; };
const read = () => (known ||= Promise.all([helperData.products().then((all) => all.filter((b) => b.status !== "archived" && b.title).map((b) => String(b.title)), () => []), helperData.off().catch(() => [])]).then(([names, off]) => ({ names, off })));

/** What the owner may be about to ask, over the box: arrows to pick, Enter takes it, Escape puts it away. */
export function useSuggestions({ words, on, bookings, box, setWords, send, pages }: { /** The menu, so a page can be offered by name. */ pages?: Page[]; words: string; on: boolean; bookings: boolean; box: RefObject<HTMLInputElement | null>; setWords: (words: string) => void; send: (words: string) => void }): { list: ReactNode; open: boolean; /** Offers for words put in the box by a button. */ show: () => void; props: Record<string, unknown> } {
  const id = useId(), w = useShopWords();
  const [facts, setFacts] = useState<{ names: string[]; off: string[] } | null>(null);
  const [at, setAt] = useState(-1);
  const [away, setAway] = useState(true);
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const typing = on && !away && words.trim().length > 1;
  useEffect(() => { if (typing && !facts) void read().then((f) => { if (live.current) setFacts(f); }); }, [typing, facts]);
  // The jobs wait for what is switched off, so none is offered and then taken away.
  const found = useMemo(() => (typing && facts ? suggest(words, facts.names, { off: facts.off as never, bookings, pages }) : []), [typing, words, facts, bookings, pages]);
  const open = found.length > 0;
  const take = (s: Suggestion) => {
    setAway(true); setAt(-1);
    if (s.ends) { setWords(""); send(w(s.text)); return; }
    setWords(w(s.text));
    requestAnimationFrame(() => { const el = box.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); el.scrollLeft = el.scrollWidth; } });
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (!open || e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const step = e.key === "ArrowDown" ? 1 : -1, size = found.length + 1; setAt((n) => ((n + 1 + step + size) % size) - 1); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setAway(true); setAt(-1); }
    else if (e.key === "Enter" && at >= 0 && found[at]) { e.preventDefault(); take(found[at]); }
  };
  return {
    open, show: () => setAway(false),
    props: {
      onKeyDown, onInput: () => { setAway(false); setAt(-1); }, onBlur: () => setAway(true), autoComplete: "off",
      ...(on ? { role: "combobox", "aria-autocomplete": "list", "aria-expanded": open, "aria-controls": open ? id : undefined, "aria-activedescendant": open && at >= 0 ? `${id}-${at}` : undefined } : {}),
    },
    list: open ? (
      <ul className="hp-suggest" id={id} role="listbox" aria-label="Things you can ask">
        {found.map((s, i) => (
          // Pressed, not clicked: the box would lose its focus first and take the list away.
          <li key={s.text} id={`${id}-${i}`} role="option" aria-selected={i === at} data-at={i === at || undefined} onPointerDown={(e) => e.preventDefault()} onClick={() => take(s)}>
            {s.ends ? <CornerDownLeft size={15} aria-hidden /> : <PencilLine size={15} aria-hidden />}
            <span>{w(s.text.trim())}{!s.ends && "…"}</span>{s.quick && <em>Instant</em>}
          </li>
        ))}
      </ul>
    ) : null,
  };
}
