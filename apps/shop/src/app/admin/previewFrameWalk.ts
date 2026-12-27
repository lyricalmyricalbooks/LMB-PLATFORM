// Keeps a walk inside a live website preview frame: every same-origin step preserves ?preview=true (so the shop never
// drops back to reading its own live products), never pushes onto the parent browser's Back stack, tracks an internal
// trail for Back / Start page buttons, opens external links in a new tab, blocks /admin inside a preview, and applies
// thin scrollbars + sane hero height capping on tall narrow desktop frames.

export type PreviewWalkState = {
  path: string;
  canBack: boolean;
  atStart: boolean;
};

export type PreviewWalkHandle = {
  goBack: () => void;
  goHome: () => void;
  navigate: (path: string) => void;
  setStart: (path: string) => void;
  destroy: () => void;
};

export type KeepWalkOptions = {
  startPath?: string;
  baseUrl?: string;
  onNavigate?: (state: PreviewWalkState) => void;
};

const MAX_TRAIL = 50;
const DUMMY_ORIGIN = "https://shop.local";

function normalizeBase(baseUrl?: string): string {
  const b = (baseUrl || "").trim().replace(/\/+$/, "");
  if (!b || b === "/") return "";
  return b.startsWith("/") ? b : `/${b}`;
}

/** Strips baseUrl prefix and `?preview=...`, keeps other query params & hash, normalizes empty path to "/". */
export function cleanPreviewPath(urlOrPathname: string, search?: string, baseUrl?: string): string {
  const base = normalizeBase(baseUrl);
  const raw = String(urlOrPathname || "/");
  let url: URL;
  try {
    url = new URL(raw, DUMMY_ORIGIN);
    if (search && !raw.includes("?")) {
      url.search = search;
    }
  } catch {
    return "/";
  }
  let pathname = url.pathname || "/";
  if (base && (pathname === base || pathname.startsWith(`${base}/`))) {
    pathname = pathname.slice(base.length) || "/";
  }
  if (!pathname.startsWith("/")) pathname = `/${pathname}`;
  url.searchParams.delete("preview");
  const query = url.searchParams.toString();
  const hash = url.hash || "";
  return `${pathname}${query ? `?${query}` : ""}${hash}`;
}

/** Formats a host and preview path for the browser bar (e.g. `shop.example` or `shop.example/books/mug`). */
export function formatPreviewAddress(host: string, path: string): string {
  const cleanHost = String(host || "").trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  const cleanPath = String(path || "/").trim();
  if (!cleanHost) return cleanPath || "/";
  if (!cleanPath || cleanPath === "/") return cleanHost;
  return `${cleanHost}${cleanPath.startsWith("/") ? cleanPath : `/${cleanPath}`}`;
}

function withPreviewParam(urlOrPath: string, hrefBase: string, baseUrl?: string): { relative: string; cleaned: string; sameOrigin: boolean; origin: string } {
  const baseUrlObj = new URL(hrefBase || `${DUMMY_ORIGIN}/`);
  const target = new URL(String(urlOrPath), baseUrlObj.href);
  const sameOrigin = target.origin === baseUrlObj.origin;
  if (!sameOrigin) {
    return { relative: target.href, cleaned: cleanPreviewPath(target.pathname, target.search, baseUrl), sameOrigin: false, origin: baseUrlObj.origin };
  }
  target.searchParams.set("preview", "true");
  const base = normalizeBase(baseUrl);
  const fullPath = `${target.pathname}${target.search}${target.hash}`;
  const cleaned = cleanPreviewPath(target.pathname + target.search + target.hash, undefined, base);
  return { relative: fullPath, cleaned, sameOrigin: true, origin: baseUrlObj.origin };
}

function isAdminPath(pathname: string, baseUrl?: string): boolean {
  const cleaned = cleanPreviewPath(pathname, undefined, baseUrl).split(/[?#]/)[0];
  return cleaned === "/admin" || cleaned.startsWith("/admin/");
}

type WalkController = {
  start: string;
  baseUrl: string;
  trail: string[];
  onNavigate?: (state: PreviewWalkState) => void;
  rawReplace: (data: any, unused: string, url?: string | URL | null) => any;
  rawPush: (data: any, unused: string, url?: string | URL | null) => any;
  onClick: ((e: MouseEvent) => void) | null;
  destroyed: boolean;
  emit: (path?: string) => void;
  applyNav: (cleanedPath: string) => void;
  handle: PreviewWalkHandle;
};

/**
 * Keeps browsing inside a preview iframe. Idempotent on the same `win`: calling again updates `onNavigate` /
 * `startPath` without double-wrapping `history` or listeners.
 */
export function keepWalkInFrame(win: any, opts: KeepWalkOptions = {}): PreviewWalkHandle | null {
  if (!win || !win.history || !win.location) return null;

  const existing: WalkController | undefined = win.__previewWalkCtrl;
  if (existing && !existing.destroyed) {
    if (opts.baseUrl !== undefined) existing.baseUrl = normalizeBase(opts.baseUrl);
    if (opts.startPath !== undefined) existing.start = cleanPreviewPath(opts.startPath, undefined, existing.baseUrl);
    if (opts.onNavigate !== undefined) existing.onNavigate = opts.onNavigate;
    return existing.handle;
  }

  const baseUrl = normalizeBase(opts.baseUrl);
  const initialLocation = cleanPreviewPath(
    `${win.location.pathname || "/"}${win.location.search || ""}${win.location.hash || ""}`,
    undefined,
    baseUrl,
  );
  const start = opts.startPath !== undefined ? cleanPreviewPath(opts.startPath, undefined, baseUrl) : initialLocation;

  const rawReplace = win.history.replaceState.bind(win.history);
  const rawPush = win.history.pushState.bind(win.history);

  const ctrl: WalkController = {
    start,
    baseUrl,
    trail: [start],
    onNavigate: opts.onNavigate,
    rawReplace,
    rawPush,
    onClick: null,
    destroyed: false,
    emit(current?: string) {
      const top = current ?? ctrl.trail[ctrl.trail.length - 1] ?? ctrl.start;
      ctrl.onNavigate?.({
        path: top,
        canBack: ctrl.trail.length > 1,
        atStart: top === ctrl.start,
      });
    },
    applyNav(cleanedPath: string) {
      const prefixed = `${ctrl.baseUrl}${cleanedPath === "/" ? "/" : cleanedPath}`;
      const target = withPreviewParam(prefixed, win.location.href || `${DUMMY_ORIGIN}/`, ctrl.baseUrl);
      rawReplace(null, "", target.relative);
      try {
        if (typeof win.dispatchEvent === "function" && typeof PopStateEvent === "function") {
          win.dispatchEvent(new PopStateEvent("popstate"));
        }
      } catch { /* synthetic/test window without PopStateEvent */ }
      try {
        win.scrollTo?.(0, 0);
      } catch { /* ignore scroll failure */ }
    },
    handle: {
      goBack() {
        if (ctrl.trail.length <= 1) return;
        ctrl.trail.pop();
        const prev = ctrl.trail[ctrl.trail.length - 1];
        ctrl.applyNav(prev);
        ctrl.emit(prev);
      },
      goHome() {
        ctrl.trail = [ctrl.start];
        ctrl.applyNav(ctrl.start);
        ctrl.emit(ctrl.start);
      },
      navigate(nextPath: string) {
        const cleaned = cleanPreviewPath(nextPath, undefined, ctrl.baseUrl);
        ctrl.start = cleaned;
        ctrl.trail = [cleaned];
        const cur = cleanPreviewPath(
          `${win.location.pathname || "/"}${win.location.search || ""}${win.location.hash || ""}`,
          undefined,
          ctrl.baseUrl,
        );
        if (cur !== cleaned) ctrl.applyNav(cleaned);
        ctrl.emit(cleaned);
      },
      setStart(nextStart: string) {
        ctrl.start = cleanPreviewPath(nextStart, undefined, ctrl.baseUrl);
        ctrl.emit();
      },
      destroy() {
        if (ctrl.destroyed) return;
        ctrl.destroyed = true;
        try {
          win.history.pushState = rawPush;
          win.history.replaceState = rawReplace;
        } catch { /* iframe navigated away */ }
        try {
          if (ctrl.onClick && win.document?.removeEventListener) {
            win.document.removeEventListener("click", ctrl.onClick, true);
          }
        } catch { /* iframe navigated away */ }
        try {
          delete win.__previewWalkCtrl;
          delete win.__websitePageWalk;
        } catch { /* ignore */ }
      },
    },
  };

  const rewrite = (kind: "push" | "replace") => (data: any, unused: string, url?: string | URL | null) => {
    let next = url;
    if (url != null) {
      const origin = win.location.origin || DUMMY_ORIGIN;
      const hrefBase = win.location.href || `${origin}/`;
      const info = withPreviewParam(String(url), hrefBase, ctrl.baseUrl);
      if (info.sameOrigin) {
        next = info.relative;
        const result = rawReplace(data, unused, next);
        if (kind === "push") {
          if (ctrl.trail[ctrl.trail.length - 1] !== info.cleaned) {
            ctrl.trail.push(info.cleaned);
            if (ctrl.trail.length > MAX_TRAIL) ctrl.trail.splice(0, ctrl.trail.length - MAX_TRAIL);
          }
        } else {
          if (ctrl.trail.length === 0) ctrl.trail.push(info.cleaned);
          else ctrl.trail[ctrl.trail.length - 1] = info.cleaned;
        }
        ctrl.emit(info.cleaned);
        return result;
      }
    }
    return rawReplace(data, unused, next);
  };

  win.history.pushState = rewrite("push");
  win.history.replaceState = rewrite("replace");

  if (win.document && typeof win.document.addEventListener === "function") {
    ctrl.onClick = (e: MouseEvent) => {
      const rawTarget = e.target as Element | null;
      const anchor = rawTarget && typeof rawTarget.closest === "function" ? rawTarget.closest<HTMLAnchorElement>("a[href]") : null;
      if (!anchor) return;
      const rawHref = (anchor.getAttribute("href") || "").trim();
      if (!rawHref || rawHref.startsWith("#") || /^mailto:|^tel:/i.test(rawHref)) return;

      let to: URL;
      try {
        to = new URL(rawHref, win.location.href || `${DUMMY_ORIGIN}/`);
      } catch {
        return;
      }
      const isHttp = to.protocol === "http:" || to.protocol === "https:";
      const sameOrigin = to.origin === (win.location.origin || to.origin);
      const targetAttr = (anchor.getAttribute("target") || "").toLowerCase();

      if ((isHttp && !sameOrigin) || targetAttr === "_blank") {
        e.preventDefault();
        try {
          (typeof window !== "undefined" ? window : win).open?.(to.href, "_blank", "noopener,noreferrer");
        } catch { /* ignore blocked popup */ }
        return;
      }
      if (sameOrigin && isAdminPath(to.pathname, ctrl.baseUrl)) {
        e.preventDefault();
        return;
      }
      if (sameOrigin && (targetAttr === "_top" || targetAttr === "_parent")) {
        anchor.setAttribute("target", "_self");
      }
    };
    win.document.addEventListener("click", ctrl.onClick, true);
  }

  win.__websitePageWalk = true;
  win.__previewWalkCtrl = ctrl;
  return ctrl.handle;
}

/**
 * Applies thin visible scrollbars, scroll containment, and hero min-height capping inside a preview iframe.
 * Never sets `overflow: hidden`.
 */
export function applyPreviewFrameStyle(
  win: any,
  opts: { desktop: boolean; virtualHeight: number; containScroll: boolean },
): void {
  try {
    const doc = win?.document;
    if (!doc?.head) return;
    if (doc.documentElement?.style?.scrollbarWidth === "none") {
      doc.documentElement.style.scrollbarWidth = "";
    }
    let style = doc.getElementById("preview-frame-polish") as HTMLStyleElement | null;
    if (!style) {
      const el: HTMLStyleElement = doc.createElement("style");
      el.id = "preview-frame-polish";
      doc.head.appendChild(el);
      style = el;
    }
    const heroCap = opts.desktop && opts.virtualHeight > 950
      ? ".fm-po{min-height:min(680px,100vh)!important}.fm-split{min-height:min(640px,100vh)!important}"
      : "";
    const contain = opts.containScroll ? "contain" : "auto";
    style.textContent = [
      `html{scrollbar-width:thin;scrollbar-color:rgba(128,128,128,0.45) transparent;overscroll-behavior-y:${contain};}`,
      `@supports not (scrollbar-color:auto){html{scrollbar-width:auto;}html::-webkit-scrollbar{width:8px;height:8px;}html::-webkit-scrollbar-thumb{background:rgba(128,128,128,0.45);border-radius:999px;}html::-webkit-scrollbar-track{background:transparent;}}`,
      heroCap,
    ].join("");
  } catch { /* iframe cross-origin or being replaced */ }
}
