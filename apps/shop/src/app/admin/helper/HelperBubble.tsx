import { useEffect, useState } from "react";
import { Maximize2, X } from "lucide-react";
import { HelperChat } from "./HelperChat";
import { HelperLogo } from "./HelperLogo";
import type { ProductCard } from "./chat";
import "./helperChat.css";

/** The pop-up chat in the corner of every admin page but the Helper tab itself. */
export function HelperBubble({ onFull, onOpenDraft, onOpenTab }: { onFull: () => void; onOpenDraft: (card: ProductCard) => void; onOpenTab: (tab: string) => void }) {
  const [open, setOpen] = useState(false);
  const [hello, setHello] = useState(() => !sessionStorage.getItem("colophon-helper-hello"));
  const dismissHello = () => { sessionStorage.setItem("colophon-helper-hello", "1"); setHello(false); };
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <div className="hp-float" data-open={open || undefined}>
      {open && (
        <section className="hp-pop" role="dialog" aria-label="Colophon helper">
          <header>
            <HelperLogo size={34} />
            <div><strong>Colophon helper</strong><span>Here to help with your shop</span></div>
            <button type="button" className="hp-round" aria-label="Open in the Helper tab" onClick={() => { setOpen(false); onFull(); }}><Maximize2 size={17} aria-hidden /></button>
            <button type="button" className="hp-round" aria-label="Close the helper" onClick={() => setOpen(false)}><X size={19} aria-hidden /></button>
          </header>
          <HelperChat compact onOpenDraft={(card) => { setOpen(false); onOpenDraft(card); }} onOpenTab={(tab) => { setOpen(false); onOpenTab(tab); }} />
        </section>
      )}
      {!open && hello && (
        <div className="hp-hello">
          <button type="button" onClick={() => { dismissHello(); setOpen(true); }}><strong>Hi!</strong> Ask me anything about your shop.</button>
          <button type="button" className="hp-hello-x" aria-label="Dismiss" onClick={dismissHello}><X size={14} aria-hidden /></button>
        </div>
      )}
      {!open && <button type="button" className="hp-launch" aria-label="Open the Colophon helper" onClick={() => { dismissHello(); setOpen(true); }}><HelperLogo size={46} /></button>}
    </div>
  );
}
