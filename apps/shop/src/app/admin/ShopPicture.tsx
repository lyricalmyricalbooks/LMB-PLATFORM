// A picture of a website that can never be wrong: the real storefront, handed a design the way Studio hands it a draft,
// drawn small. Nothing in it can be pressed, saved or published. Online store's Live and Draft cards and Mix your own use it.
import { useEffect, useRef, useState, type RefObject } from "react";
import { deliverPreviewState } from "./studio/studioWorkflow";

export const DESK = 1280, PHONE = 390;

/** The storefront's own address inside a frame, waiting for the design it is handed. */
export const storefrontFrame = () => `${window.location.origin}${(import.meta.env.BASE_URL || "/").replace(/\/$/, "")}/?preview=true`;

/** How to draw a screen `fixed` wide inside a box of any size: its scale, and how tall it is at that scale. */
export function useFit(box: RefObject<HTMLElement | null>, fixed?: number) {
  const [size, setSize] = useState({ scale: 0, height: 0, width: fixed ?? DESK });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const width = fixed ?? (window.innerWidth < 768 ? PHONE : DESK);
      const scale = el.clientWidth / width;
      if (scale > 0) setSize({ scale, width, height: Math.ceil(el.clientHeight / scale) });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [box, fixed]);
  return size;
}

type Props = {
  /** What the storefront shows (`buildPreviewState`); null while it is being made. */
  state: any;
  name: string;
  className: string;
  /** How wide the shop thinks its screen is; by default a computer, or a phone when the admin is on one. */
  width?: number;
  /** Called once the shop is drawn, so a second picture can wait its turn. */
  onDrawn?: () => void;
};

export function ShopPicture({ state, name, className, width: fixed, onDrawn }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const size = useFit(box, fixed);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.data?.type !== "PREVIEW_READY") return;
      // The picture can be taller than a screen, so an opening that fills the screen would fill all of it.
      try {
        const doc = frame.current!.contentDocument!;
        if (!doc.getElementById("shop-picture")) {
          const style = doc.createElement("style");
          style.id = "shop-picture";
          const desk = frame.current!.clientWidth > 767;
          style.textContent = `${desk ? ".fm-po{min-height:680px!important}.fm-split{min-height:640px!important}" : ""}html{overflow:hidden!important}`;
          doc.head.append(style);
        }
      } catch { /* the picture still shows, with a taller opening */ }
      setReady(true);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  const drawn = ready && !!state;
  useEffect(() => { if (drawn) onDrawn?.(); }, [drawn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ready && state) deliverPreviewState(frame.current?.contentWindow, state, window.location.origin); }, [ready, state]);
  return (
    <div ref={box} className={className} aria-hidden="true" data-shop-picture="" data-ready={drawn || undefined}>
      {size.scale > 0 && <iframe ref={frame} src={storefrontFrame()} title={`${name}, a picture`} tabIndex={-1} inert
        style={{ width: size.width, height: size.height, transform: `scale(${size.scale})` }} />}
    </div>
  );
}
