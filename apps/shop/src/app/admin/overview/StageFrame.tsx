import { createContext, lazy, Suspense, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { IconButton } from "../riso/components";
import { thumbUrl } from "../websiteChoice";
import { useOpenerShop } from "./openerShop";
import type { LiveShopView } from "./LiveShop";
import "./onboardingWizard.css";

// The live shop carries the starters and their sample products, so it loads beside the page, never with Home.
const LiveShop = lazy(() => import("./LiveShop").then((m) => ({ default: m.LiveShop })));

/** The right half of the opener: a page puts its preview here (`StageFrame`). Null outside the opener. */
export const WizardSideSlot = createContext<HTMLElement | null>(null);

export type StageTone = "mint" | "apricot" | "sky";
export type StagePreview = {
  tone: StageTone;
  /** The line above the picture, on a computer. */
  caption?: string;
  body: ReactNode;
  /** The phone's strip: what the preview is, and one line on it. */
  strip: { title: string; note: string; image?: string };
  /** Nothing to see yet (an empty shelf): the strip has no View. */
  empty?: boolean;
};

/**
 * One page of the opener (setup pages redesign, 22 December 2026): one question, the fields, and the owner's own shop
 * beside them. A phone shows the preview as a coloured strip that opens full screen.
 */
export function StageFrame({ title, sub, preview, children }: { title: string; sub?: ReactNode; preview?: StagePreview | null; children?: ReactNode }) {
  const slot = useContext(WizardSideSlot);
  const [open, setOpen] = useState(false);
  const back = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // A new page starts at its top, and a screen reader hears its question. Done here, not in the wizard: a page's code can
  // arrive after the step has changed. When the opener itself opens, its own name is read instead.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const wizard = heading.current?.closest(".rp-wizard"), stage = heading.current?.closest(".rp-wizard-stage");
    if (!wizard || !stage) return;
    stage.scrollTop = 0;
    if (document.activeElement === document.body || wizard.contains(document.activeElement)) heading.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!open) return;
    const opener = back.current;
    panel.current?.querySelector<HTMLButtonElement>(".rp-stage-panel-close button")?.focus();
    // Escape closes the picture, not the whole setup.
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); setOpen(false); } };
    window.addEventListener("keydown", onKey, true);
    return () => { window.removeEventListener("keydown", onKey, true); opener?.focus(); };
  }, [open]);
  return (
    <div className="rp-stage-page">
      <h3 ref={heading} className="rp-stage-title" tabIndex={-1} data-stage-title="">{title}</h3>
      {sub && <p className="rp-stage-sub">{sub}</p>}
      {slot && preview && (
        <div className="rp-stage-strip" data-tone={preview.tone}>
          {preview.strip.image && <img src={preview.strip.image} alt="" onError={(e) => { e.currentTarget.hidden = true; }} />}
          <span>{preview.strip.title}<small>{preview.strip.note}</small></span>
          {!preview.empty && <button ref={back} type="button" onClick={() => setOpen(true)}>View</button>}
        </div>
      )}
      {children}
      {slot && preview && createPortal(
        <div ref={panel} className="rp-stage-panel" data-tone={preview.tone} data-open={open || undefined}>
          <div className="rp-stage-panel-close"><IconButton label="Close the preview" onClick={() => setOpen(false)}><X size={20} aria-hidden /></IconButton></div>
          {preview.caption && <p className="rp-stage-caption">{preview.caption}</p>}
          {preview.body}
        </div>, slot)}
    </div>
  );
}

/** The owner's shop in a browser window, drawn by the shop itself. */
export function ShopWindow({ starter, style, path = "/", ...view }: { starter?: string | null; style?: string | null; path?: string } & Omit<LiveShopView, "starter" | "style" | "path" | "shop">) {
  const shop = useOpenerShop();
  if (!shop) return null;
  const id = starter ?? shop.look?.theme ?? null;
  return (
    <div className="rp-stage-window">
      <p className="rp-stage-address">{shop.address || shop.name}</p>
      <div className="rp-stage-screen">
        <Suspense fallback={null}>
          <LiveShop shop={shop} starter={id} style={starter ? style ?? null : shop.look?.style ?? null} path={path} {...view} />
        </Suspense>
      </div>
    </div>
  );
}

/** A picture of a starter for the phone's strip; none for a design of the owner's own. */
export function useLookImage(starter?: string | null, style?: string | null): string | undefined {
  const shop = useOpenerShop();
  const id = starter ?? shop?.look?.theme;
  return id && /^(aurel-editorial|juniper-|starter-)/.test(id) ? thumbUrl(id, starter ? style : shop?.look?.style) : undefined;
}

/** A receipt, a checkout or a payout on white paper, for the pages with no website to show. */
export function StagePaper({ title, lines, total, children, after }: { title: string; lines: [string, string][]; total?: [string, string]; children?: ReactNode; after?: ReactNode }) {
  return (
    <div className="rp-stage-paper">
      <h4>{title}</h4>
      {children}
      <dl>
        {lines.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        {total && <div data-total=""><dt>{total[0]}</dt><dd>{total[1]}</dd></div>}
      </dl>
      {after}
    </div>
  );
}
