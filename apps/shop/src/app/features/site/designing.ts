// Whether the page is being designed: not a picture of it, not View website, and not while the owner sees it as a shopper.
import { useSyncExternalStore } from "react";

export const inStudioPreview = () => new URLSearchParams(window.location.search).get("preview") === "true";
const onDesignMode = (told: () => void) => { window.addEventListener("studio:mode", told); return () => window.removeEventListener("studio:mode", told); };
export const designingNow = () => typeof window !== "undefined" && inStudioPreview() && !(window as any).__studioPreviewOnly && document.documentElement.dataset.studioMode !== "browse";
export const useDesigning = () => useSyncExternalStore(onDesignMode, designingNow, designingNow);
