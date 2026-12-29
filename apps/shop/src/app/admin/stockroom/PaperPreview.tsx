// The real invoice paper, drawn small beside the form while it is typed. It is kept in its own shadow tree, so the
// paper's print styles and the admin's never touch each other, and a key press changes only the words (no page reload
// as an iframe would do). Nothing in it can be pressed.
import { useEffect, useRef, useState } from "react";
import { documentCss } from "../../../shared/documentKit";

/** The paper is laid out this wide, then shrunk to the space there is. */
const PAPER = 770, EDGE = 20;

export function PaperPreview({ html, label }: { html: string; label: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.64);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const root = el.shadowRoot || el.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${documentCss().replace("body{", ":host{")}:host{display:block}</style>${html}`;
  }, [html]);
  useEffect(() => {
    const box = host.current?.parentElement;
    if (!box || typeof ResizeObserver === "undefined") return;
    const see = new ResizeObserver(([e]) => { if (e.contentRect.width) setScale(Math.min(1, e.contentRect.width / PAPER)); });
    see.observe(box);
    return () => see.disconnect();
  }, []);
  return <div className="rp-iv-paper" role="img" aria-label={label}><div ref={host} inert style={{ width: PAPER, padding: EDGE, boxSizing: "border-box", zoom: scale }} /></div>;
}
