import { createContext, lazy, Suspense, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { IconButton } from "../riso/components";
import { thumbUrl } from "../websiteChoice";
import { useOpenerShop } from "./openerShop";
import { startersForKind } from "../websiteChoice";
import type { LiveShopView } from "./LiveShop";
import "./stages.css";

// The live shop carries the starters and their sample products, so it loads beside the page, never with Home.
const LiveShop = lazy(() => import("./LiveShop").then((m) => ({ default: m.LiveShop })));

/** The right half of a setup page: its preview goes here (`StageFrame`). Null outside a setup page. */
export const WizardSideSlot = createContext<HTMLElement | null>(null);
/** The top of a setup page, over both halves: its heading goes here. */
export const SetupTitleSlot = createContext<HTMLElement | null>(null);

export type StagePreview = {
  /** The colour behind the picture before previews were all one grey; nothing reads it any more. */
  tone?: string;
  /** The line above the picture, on a computer. */
  caption?: string;
  body: ReactNode;
  /** The phone's strip: what the preview is, and one line on it. */
  strip: { title: string; note: string; image?: string };
  /** Nothing to see yet (an empty shelf): the strip has no View. */
  empty?: boolean;
};

/**
 * One setup page (new path to creating a shop, 23 December 2026): a heading, the fields in a white card, and the owner's
 * own shop beside them. A phone shows the preview as a strip that opens full screen. `SetupPage` is the page around it.
 */
export function StageFrame({ title, sub, preview, children }: { title: string; sub?: ReactNode; preview?: StagePreview | null; children?: ReactNode }) {
  const slot = useContext(WizardSideSlot), titleSlot = useContext(SetupTitleSlot);
  const [open, setOpen] = useState(false);
  const back = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // A new page starts at its top, and a screen reader hears its heading. Done here, not in SetupPage: a page's code can
  // arrive after the page has opened.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const page = heading.current?.closest<HTMLElement>(".rp-setup-page");
    // Inside Settings the page has a heading of its own above this one: it stays in view until the owner scrolls past it.
    if (!page || (!titleSlot && page.getBoundingClientRect().top >= 0)) return;
    page.scrollIntoView?.({ block: "start" });
    heading.current?.focus({ preventScroll: true });
    // Once, when this page opens.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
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
  const Heading = titleSlot ? "h1" : "h3";
  const head = <>
    <Heading ref={heading} className="rp-stage-title" tabIndex={-1} data-stage-title="">{title}</Heading>
    {sub && <p className="rp-stage-sub">{sub}</p>}
  </>;
  return (
    <div className="rp-stage-page">
      {titleSlot ? createPortal(head, titleSlot) : head}
      {slot && preview && (
        <div className="rp-stage-strip">
          {preview.strip.image && <img src={preview.strip.image} alt="" onError={(e) => { e.currentTarget.hidden = true; }} />}
          <span>{preview.strip.title}<small>{preview.strip.note}</small></span>
          {!preview.empty && <button ref={back} type="button" onClick={() => setOpen(true)}>View</button>}
        </div>
      )}
      {children}
      {slot && preview && createPortal(
        <div ref={panel} className="rp-stage-panel" data-open={open || undefined}>
          <div className="rp-stage-panel-close"><IconButton label="Close the preview" onClick={() => setOpen(false)}><X size={20} aria-hidden /></IconButton></div>
          {preview.caption && <p className="rp-stage-caption">{preview.caption}</p>}
          {preview.body}
        </div>, slot)}
    </div>
  );
}

/** The owner's shop in a browser window, drawn by the shop itself. */
export function ShopWindow({ starter, style, path = "/", address, ...view }: { starter?: string | null; style?: string | null; path?: string; /** Shown over the shop in place of its own address. */ address?: string } & Omit<LiveShopView, "starter" | "style" | "path" | "shop">) {
  const shop = useOpenerShop();
  if (!shop) return null;
  // No website chosen yet: the first one offered stands in, never the plain starting design.
  const id = starter ?? shop.look?.theme ?? (shop.settings?.design?.themeBase?.id ? null : startersForKind(shop.kind, shop.starters)[0] ?? null);
  return (
    <div className="rp-stage-window">
      <p className="rp-stage-address">{address || shop.address || shop.name}</p>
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
