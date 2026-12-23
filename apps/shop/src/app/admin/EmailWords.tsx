import { forwardRef, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef } from "react";
import { tokenLabel } from "./emailMoments";

export type EmailWordsHandle = { insert: (name: string) => void };

/** Kept after a chip so the caret has somewhere to stand; never saved. */
const STAND = "\u200b";
const TOKEN = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g;

function chip(name: string, templateId: string): HTMLElement {
  const el = document.createElement("span");
  el.className = "es-chip-word";
  el.contentEditable = "false";
  el.dataset.token = name;
  if (name === "items_table") el.dataset.block = "";
  el.textContent = tokenLabel(name, templateId);
  return el;
}

/** The saved words as text and chips. A code this email doesn't know stays as typed, so the check under it makes sense. */
export function drawWords(root: HTMLElement, value: string, known: string[], templateId: string) {
  const parts: Node[] = [];
  let at = 0;
  for (const hit of value.matchAll(TOKEN)) {
    if (!known.includes(hit[1])) continue;
    if (hit.index > at) parts.push(document.createTextNode(value.slice(at, hit.index)));
    parts.push(chip(hit[1], templateId), document.createTextNode(STAND));
    at = hit.index + hit[0].length;
  }
  if (at < value.length) parts.push(document.createTextNode(value.slice(at)));
  root.replaceChildren(...parts);
}

/** The words back out, with each chip as its `{{code}}`. */
export function readWords(root: Node): string {
  let out = "";
  root.childNodes.forEach((n) => {
    if (n.nodeType === Node.TEXT_NODE) out += n.textContent || "";
    else if (n instanceof HTMLElement) {
      if (n.dataset.token) out += `{{${n.dataset.token}}}`;
      else if (n.tagName === "BR") out += "\n";
      else out += (n.tagName === "DIV" || n.tagName === "P") && out && !out.endsWith("\n") ? `\n${readWords(n)}` : readWords(n);
    }
  });
  return out.split(STAND).join("");
}

/**
 * A text box for an email's words where details such as the customer's name show as small labels, never as codes.
 * The browser owns what's typed; React only redraws when the words change from outside (another email, French, reset).
 */
export const EmailWords = forwardRef<EmailWordsHandle, {
  label: string; value: string; known: string[]; templateId: string; lines?: boolean; placeholder?: string; hint?: string;
  onChange: (value: string) => void; onFocus?: () => void;
}>(function EmailWords({ label, value, known, templateId, lines, placeholder, hint, onChange, onFocus }, ref) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const shown = useRef<string | null>(null);
  const caret = useRef<Range | null>(null);
  const names = known.join(",");

  useLayoutEffect(() => {
    if (!box.current || shown.current === `${templateId}|${value}`) return;
    shown.current = `${templateId}|${value}`;
    caret.current = null;
    drawWords(box.current, value, names.split(","), templateId);
  }, [value, templateId, names]);

  // Where the caret last was, so a label added from the row below lands there.
  useEffect(() => {
    const keep = () => {
      const s = document.getSelection();
      if (s?.rangeCount && box.current?.contains(s.anchorNode)) caret.current = s.getRangeAt(0).cloneRange();
    };
    document.addEventListener("selectionchange", keep);
    return () => document.removeEventListener("selectionchange", keep);
  }, []);

  const emit = () => {
    if (!box.current) return;
    let next = readWords(box.current).replace(/\u00a0/g, " ");
    // Browsers keep one line break of their own at the very end of the box.
    next = next.replace(/\n$/, "");
    if (!lines) next = next.replace(/\s*\n\s*/g, " ");
    shown.current = `${templateId}|${next}`;
    if (next !== value) onChange(next);
  };

  useImperativeHandle(ref, () => ({
    insert(name) {
      const root = box.current;
      if (!root) return;
      let range = caret.current;
      if (!range || !root.contains(range.startContainer)) { range = document.createRange(); range.selectNodeContents(root); range.collapse(false); }
      range.deleteContents();
      const before = range.cloneRange();
      before.selectNodeContents(root);
      before.setEnd(range.startContainer, range.startOffset);
      const lead = before.toString().split(STAND).join("");
      const after = document.createTextNode(STAND);
      const nodes = document.createDocumentFragment();
      if (name === "items_table" ? lead && !lead.endsWith("\n") : lead && !/\s$/.test(lead)) nodes.append(name === "items_table" ? "\n\n" : " ");
      nodes.append(chip(name, templateId), after);
      range.insertNode(nodes);
      root.focus();
      const s = document.getSelection();
      const end = document.createRange();
      end.setStart(after, 1); end.collapse(true);
      s?.removeAllRanges(); s?.addRange(end);
      caret.current = end.cloneRange();
      emit();
    },
  }));

  return (
    <div className="es-words">
      <span className="es-words-label" id={`${id}-l`}>{label}</span>
      <div ref={box} className="es-words-box" role="textbox" tabIndex={0} aria-labelledby={`${id}-l`} aria-multiline={lines || undefined} aria-describedby={hint ? `${id}-h` : undefined}
        contentEditable suppressContentEditableWarning spellCheck data-lines={lines || undefined} data-empty={value ? undefined : placeholder || ""}
        onInput={emit} onFocus={onFocus}
        onBlur={() => { if (box.current && new RegExp(TOKEN.source).test(box.current.textContent || "")) drawWords(box.current, readWords(box.current), known, templateId); }}
        onKeyDown={(e) => {
          if (e.key === "Backspace") {
            // Step over the invisible stand, so one press takes the label away.
            const { anchorNode: n, anchorOffset: at = 0, isCollapsed } = document.getSelection() || {};
            if (isCollapsed && n instanceof Text && n.data[at - 1] === STAND) n.deleteData(at - 1, 1);
          }
          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
          e.preventDefault();
          if (lines) document.execCommand("insertLineBreak");
        }}
        onPaste={(e) => {
          e.preventDefault();
          const text = e.clipboardData.getData("text/plain").replace(/\r/g, "");
          document.execCommand("insertText", false, lines ? text : text.replace(/\s*\n\s*/g, " "));
        }}
        onDrop={(e) => e.preventDefault()} />
      {hint && <span className="es-hint" id={`${id}-h`}>{hint}</span>}
    </div>
  );
});
