// What Studio remembers between visits (per admin, this browser only): where you were and how
// the editor was laid out. Never design data. Every read is validated; bad values fall back.

export type Zoom = "fit" | 100 | 75 | 50;
export type StudioUiState = {
  leftTab?: string; templateId?: string; showGlobal?: boolean; globalGroup?: string;
  device?: "desktop" | "tablet" | "mobile";
  /** Desktop preview screen width (px): 1200, 1440, 1920 or 2560. */
  desktopWidth?: number; productSlug?: string; collectionSlug?: string;
  /** The Workbench under the preview: open or collapsed, which tab, and whether the phone preview was ever opened (Setup). */
  workbenchOpen?: boolean; workbenchTab?: "health" | "changes" | "setup"; phoneSeen?: boolean;
  /** Look was opened: the last thing on Make it yours is done. */
  lookSeen?: boolean;
  /** False once the phone beside the header and footer was hidden. */
  phoneBeside?: boolean;
  /** All pages opens as the whole website, side by side. */
  wholeSite?: boolean;
  /** The starter's sample products were hidden (standInProducts.ts). */
  samplesOff?: boolean;
  /** The one-time welcome of a new shop's website was answered (StudioWelcome.tsx). */
  welcomed?: boolean;
};

const TABS = new Set(["essentials", "sections", "style", "text", "menus", "pages", "media"]);
const DEVICES = new Set(["desktop", "tablet", "mobile"]);
const text = (v: any) => (typeof v === "string" && v.length < 200 ? v : undefined);

export function parseUiState(raw: string | null): StudioUiState {
  try {
    const v = JSON.parse(raw || "{}") || {};
    return {
      leftTab: TABS.has(v.leftTab) ? v.leftTab : v.leftTab === "shared" ? "sections" : undefined,
      templateId: text(v.templateId),
      showGlobal: v.showGlobal === true ? true : undefined,
      globalGroup: ["headerSections", "globalSections", "overlaySections"].includes(v.globalGroup) ? v.globalGroup : undefined,
      device: DEVICES.has(v.device) ? v.device : undefined,
      desktopWidth: [1200, 1440, 1920, 2560].includes(v.desktopWidth) ? v.desktopWidth : undefined,
      productSlug: text(v.productSlug),
      collectionSlug: text(v.collectionSlug),
      workbenchOpen: typeof v.workbenchOpen === "boolean" ? v.workbenchOpen : undefined,
      workbenchTab: ["health", "changes", "setup"].includes(v.workbenchTab) ? v.workbenchTab : undefined,
      phoneSeen: v.phoneSeen === true ? true : undefined,
      lookSeen: v.lookSeen === true ? true : undefined,
      phoneBeside: v.phoneBeside === false ? false : undefined,
      wholeSite: v.wholeSite === true ? true : undefined,
      samplesOff: v.samplesOff === true ? true : undefined,
      welcomed: v.welcomed === true ? true : undefined,
    };
  } catch { return {}; }
}

export function uiStateKey(base: string, uid: string) { return `studio-ui-v1:${base}:${uid}`; }

export function loadUiState(key: string): StudioUiState {
  try { return parseUiState(localStorage.getItem(key)); } catch { return {}; }
}

export function saveUiState(key: string, state: StudioUiState) {
  try { localStorage.setItem(key, JSON.stringify(state)); } catch { /* private window: Studio still works */ }
}

/** Scale that fits a device-width preview into the space available (never above 100%). */
export function fitScale(available: number, deviceWidth: number) {
  if (!(available > 0) || !(deviceWidth > 0)) return 1;
  return Math.max(0.25, Math.min(1, available / deviceWidth));
}
