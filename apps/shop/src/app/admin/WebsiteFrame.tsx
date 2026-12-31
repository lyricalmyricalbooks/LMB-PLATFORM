// Unified Colophon browser window for every live website view across the admin: true 1280px desktop layout by default
// (never blows up a phone layout inside a narrow desktop column), centered 390px phone shell when switched, scrollable &
// clickable with internal Back / Start page controls, live path readout, and native <dialog> Expand modal.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Clock, Lock, Maximize2, Monitor, RotateCcw, Smartphone, X } from "lucide-react";
import {
  applyPreviewFrameStyle,
  cleanPreviewPath,
  formatPreviewAddress,
  keepWalkInFrame,
  type PreviewWalkHandle,
  type PreviewWalkState,
} from "./previewFrameWalk";
import { deliverPreviewState } from "./studio/studioWorkflow";
import "./websiteFrame.css";

export type PreviewDevice = "desktop" | "phone";

export const FRAME_DESK = 1280;
export const FRAME_PHONE = 390;

const previewUrl = () => `${window.location.origin}${(import.meta.env.BASE_URL || "/").replace(/\/$/, "")}/?preview=true`;

export type WebsiteFrameProps = {
  title: string;
  state: any;
  address?: string;
  path?: string;
  lookAt?: string;
  status?: string;
  locked?: boolean;
  device?: PreviewDevice;
  defaultDevice?: PreviewDevice;
  onDeviceChange?: (device: PreviewDevice) => void;
  showDeviceSwitch?: boolean;
  allowExpand?: boolean;
  onExpand?: () => void;
  onClose?: () => void;
  compact?: boolean;
  /** Only the shop, with no address bar around it (a card in the list of websites). */
  bare?: boolean;
  /** A `bare` shop that is walked around itself, not through the card over it: the keyboard reaches it. */
  walks?: boolean;
  containScroll?: boolean;
  /** Another address than this shop's own preview: Colophon's sample shop, which needs no `state` (setup, before there is a shop). */
  src?: string;
  poster?: string;
  placeholder?: ReactNode;
  overlay?: ReactNode;
  onDrawn?: () => void;
  /** Where to open when that isn't the start page (`path`), so a shop comes back where it was left. */
  openAt?: string;
  /** Follows the walk inside the shop. */
  onWalk?: (path: string) => void;
  /** The shop's own window, each time it is ready: two of them can be scrolled together (StarterTry.tsx). */
  onWindow?: (win: Window) => void;
  className?: string;
};

export function WebsiteFrame({
  title,
  state,
  address = "",
  path = "/",
  lookAt,
  status,
  locked = true,
  device: controlledDevice,
  defaultDevice,
  onDeviceChange,
  showDeviceSwitch = true,
  allowExpand = true,
  onExpand,
  onClose,
  compact = false,
  bare = false,
  walks = false,
  containScroll = false,
  src,
  poster,
  placeholder,
  overlay,
  onDrawn,
  openAt,
  onWalk,
  onWindow,
  className,
}: WebsiteFrameProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const walkRef = useRef<PreviewWalkHandle | null>(null);
  const drawnOnceRef = useRef(false);
  const onDrawnRef = useRef(onDrawn);
  onDrawnRef.current = onDrawn;
  const pathRef = useRef(path);
  pathRef.current = path;
  const openAtRef = useRef(openAt);
  const hears = useRef({ onWalk, onWindow });
  hears.current = { onWalk, onWindow };
  const lookKeyRef = useRef("");

  const [innerDevice, setInnerDevice] = useState<PreviewDevice>(
    () => defaultDevice ?? (typeof window !== "undefined" && window.innerWidth < 768 ? "phone" : "desktop"),
  );
  const activeDevice: PreviewDevice = controlledDevice ?? innerDevice;
  const setDevice = useCallback((next: PreviewDevice) => {
    if (controlledDevice === undefined) setInnerDevice(next);
    onDeviceChange?.(next);
  }, [controlledDevice, onDeviceChange]);

  const baseUrl = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
  const cleanStart = cleanPreviewPath(path, undefined, baseUrl);
  const [nav, setNav] = useState<PreviewWalkState>({ path: cleanStart, canBack: false, atStart: true });
  const [ready, setReady] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const [posterHidden, setPosterHidden] = useState(false);
  const [boxSize, setBoxSize] = useState({ w: 0, h: 0 });
  const [expanded, setExpanded] = useState(false);
  const [appearance, setAppearance] = useState<string>("light");
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Measure the screen box cleanly so desktop stays 1280px wide scaled to fit, and phone never scales above 1x.
  useEffect(() => {
    const el = screenRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) setBoxSize({ w, h });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const targetWidth = activeDevice === "phone" ? FRAME_PHONE : FRAME_DESK;
  const scale = boxSize.w > 0 ? Math.min(1, boxSize.w / targetWidth) : 0;
  const virtualHeight = scale > 0 ? Math.ceil(boxSize.h / scale) : 0;

  // Wire PREVIEW_READY handshake with the iframe.
  useEffect(() => {
    if (src) return undefined;
    const onMessage = (e: MessageEvent) => {
      const win = frameRef.current?.contentWindow;
      if (!win || e.source !== win || e.data?.type !== "PREVIEW_READY") return;
      walkRef.current = keepWalkInFrame(win, {
        startPath: pathRef.current,
        baseUrl,
        onNavigate: (nextNav) => { setNav(nextNav); if (drawnOnceRef.current) hears.current.onWalk?.(nextNav.path); },
      });
      hears.current.onWindow?.(win);
      setReady(true);
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      walkRef.current?.destroy();
      walkRef.current = null;
    };
  }, [baseUrl, src]);

  // Apply scrollbar + scroll containment + hero height cap whenever frame readiness or geometry changes.
  useEffect(() => {
    if (!ready) return;
    const win = frameRef.current?.contentWindow;
    if (!win) return;
    applyPreviewFrameStyle(win, {
      desktop: activeDevice === "desktop",
      virtualHeight,
      containScroll,
    });
  }, [ready, activeDevice, virtualHeight, containScroll]);

  // Initial draw & state updates: deliver state without resetting the user's scroll position or sub-route.
  useEffect(() => {
    const win = frameRef.current?.contentWindow;
    if (!ready || !win || !state) return;
    deliverPreviewState(win, state, window.location.origin);
    if (!drawnOnceRef.current) {
      const initialClean = cleanPreviewPath(openAtRef.current ?? pathRef.current, undefined, baseUrl);
      if (initialClean !== "/") {
        walkRef.current?.navigate(initialClean);
        if (openAtRef.current !== undefined) walkRef.current?.setStart(pathRef.current);
      }
      const timer = setTimeout(() => {
        setDrawn(true);
        if (!drawnOnceRef.current) {
          drawnOnceRef.current = true;
          onDrawnRef.current?.();
        }
      }, 220);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [ready, state, baseUrl]);

  // When the caller explicitly changes `path` (e.g. QuickFirstProduct "/" -> "/books/preview"), follow it.
  const prevPathRef = useRef(cleanStart);
  useEffect(() => {
    if (!ready || cleanStart === prevPathRef.current) return;
    prevPathRef.current = cleanStart;
    walkRef.current?.navigate(cleanStart);
  }, [ready, cleanStart]);

  // Optional initial scroll target (`lookAt`), fired once per (path, lookAt).
  useEffect(() => {
    if (!drawn || !lookAt) return;
    const key = `${cleanStart}::${lookAt}`;
    if (lookKeyRef.current === key) return;
    let tries = 0;
    const timer = setInterval(() => {
      try {
        const win = frameRef.current?.contentWindow;
        const at = win?.document?.querySelector("main")?.querySelector(lookAt) ?? win?.document?.querySelector(lookAt);
        if (win && at) {
          win.scrollTo(0, Math.max(0, win.scrollY + at.getBoundingClientRect().top - 150));
          lookKeyRef.current = key;
          clearInterval(timer);
          return;
        }
      } catch { /* frame replaced */ }
      if (++tries > 20) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [drawn, lookAt, cleanStart]);

  // Open the native <dialog> when expanded, inheriting day/night appearance from the closest .rp wrapper.
  const openExpanded = useCallback(() => {
    if (onExpand) {
      onExpand();
      return;
    }
    const host = rootRef.current?.closest(".rp");
    setAppearance(host?.getAttribute("data-rp-appearance") || "light");
    setExpanded(true);
  }, [onExpand]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!expanded || !dialog) return;
    if (!dialog.open && typeof dialog.showModal === "function") {
      dialog.showModal();
    }
    // Safari fallback for closedby="any" light dismiss.
    if (typeof HTMLDialogElement !== "undefined" && !("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      const onDown = (e: PointerEvent) => { pressedOutside = outside(e); };
      const onUp = (e: PointerEvent) => { if (pressedOutside && outside(e)) dialog.close(); };
      dialog.addEventListener("pointerdown", onDown);
      dialog.addEventListener("pointerup", onUp);
      return () => {
        dialog.removeEventListener("pointerdown", onDown);
        dialog.removeEventListener("pointerup", onUp);
      };
    }
    return undefined;
  }, [expanded]);

  const displayAddress = formatPreviewAddress(address || title, nav.path);
  const showDevices = showDeviceSwitch && !compact;
  const classes = `rp-wf${className ? ` ${className}` : ""}`;

  return (
    <div
      ref={rootRef}
      className={classes}
      data-website-frame=""
      data-device={activeDevice}
      data-compact={compact || undefined}
      data-bare={bare || undefined}
      data-drawn={drawn || undefined}
      data-ready={drawn || undefined}
      data-shop-picture=""
    >
      {!bare && <div className="rp-wf-bar">
        <div className="rp-wf-nav">
          <button
            type="button"
            className="rp-wf-icon"
            aria-label="Back"
            title="Back"
            disabled={!nav.canBack}
            onClick={() => walkRef.current?.goBack()}
          >
            <ArrowLeft size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="rp-wf-icon"
            aria-label="Start page"
            title="Start page"
            disabled={nav.atStart}
            data-at-start={nav.atStart || undefined}
            onClick={() => walkRef.current?.goHome()}
          >
            <RotateCcw size={13} aria-hidden="true" />
          </button>
        </div>

        <div className="rp-wf-url">
          {locked ? <Lock size={13} aria-hidden="true" /> : <Clock size={13} aria-hidden="true" />}
          <span title={displayAddress}>{displayAddress}</span>
          {status && <em>{status}</em>}
        </div>

        <div className="rp-wf-acts">
          {showDevices && (
            <div className="rp-wf-devices" role="group" aria-label="Screen size">
              <button
                type="button"
                aria-label="Computer"
                aria-pressed={activeDevice === "desktop"}
                onClick={() => setDevice("desktop")}
              >
                <Monitor size={14} aria-hidden="true" />
                <span>Computer</span>
              </button>
              <button
                type="button"
                aria-label="Phone"
                aria-pressed={activeDevice === "phone"}
                onClick={() => setDevice("phone")}
              >
                <Smartphone size={14} aria-hidden="true" />
                <span>Phone</span>
              </button>
            </div>
          )}
          {allowExpand && (
            <button
              type="button"
              className="rp-wf-icon"
              aria-label="Open larger preview"
              title="Open larger preview"
              onClick={openExpanded}
            >
              <Maximize2 size={14} aria-hidden="true" />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              className="rp-wf-icon"
              aria-label="Close preview"
              title="Close preview"
              onClick={onClose}
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>}

      <div className="rp-wf-body" data-device={activeDevice}>
        <div className="rp-wf-phone-shell">
          <div ref={screenRef} className="rp-wf-screen">
            {placeholder && <div className="rp-wf-placeholder">{placeholder}</div>}
            {poster && !posterHidden && (
              <img className="rp-wf-poster" src={poster} alt="" onError={() => setPosterHidden(true)} />
            )}
            {scale > 0 && (
              <iframe
                ref={frameRef}
                src={src ?? previewUrl()}
                onLoad={src ? () => {
                  const win = frameRef.current?.contentWindow;
                  if (!win) return;
                  keepWalkInFrame(win);
                  hears.current.onWindow?.(win);
                  setReady(true);
                  setDrawn(true);
                  onDrawnRef.current?.();
                } : undefined}
                title={title}
                tabIndex={bare && !walks ? -1 : undefined}
                style={{ width: targetWidth, height: virtualHeight, transform: `scale(${scale})` }}
              />
            )}
          </div>
        </div>
        {overlay && <div className="rp-wf-overlay">{overlay}</div>}
      </div>

      {expanded && !onExpand && typeof document !== "undefined" && createPortal(
        <dialog
          ref={dialogRef}
          className="rp rp-wf-dialog"
          data-rp-appearance={appearance}
          aria-label={`${title} preview`}
          onClose={() => setExpanded(false)}
          {...({ closedby: "any" } as any)}
        >
          <WebsiteFrame
            title={title}
            state={state}
            address={address}
            path={nav.path}
            status={status}
            locked={locked}
            device={activeDevice}
            onDeviceChange={setDevice}
            showDeviceSwitch={true}
            allowExpand={false}
            onClose={() => dialogRef.current?.close()}
            containScroll={true}
            poster={poster}
            placeholder={placeholder}
            className="rp-wf-dialog-frame"
          />
        </dialog>,
        document.body,
      )}
    </div>
  );
}
