// App blocks on the website (plan "Studio to Shopify/Squarespace level", phase 4.5, 2 December 2026). An app added in
// Settings › Apps may offer one block: a page of its own (reviews, a size finder) the owner places in Studio like any
// section. Which blocks the shop may show come only from `settings/website.appBlocks`, written by the platform after
// each install, removal and approval (LMB-PLATFORM services/apps/websiteBlocks.js); `updateSettings` never writes it.
// A section whose app is no longer listed shows nothing to shoppers.
//
// The block is a closed-off frame: no same-origin, so the app's page can't read the shop's page, its sign-in or its
// bag; it gets only the shop's id and, on a product page, the product's address name.
import { useSyncExternalStore } from "react";

export type AppBlock = { appId: string; appName: string; name: string; address: string; height: number };

export const APP_BLOCK_HEIGHT = { min: 80, max: 1200, fallback: 320 } as const;
const APP_ID = /^app_[a-f0-9]{12,32}$/;

function httpsAddress(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

/** The shop's app blocks as the settings hold them, checked again (never trust a stored address blindly). */
export function cleanAppBlocks(value: unknown): AppBlock[] {
  if (!Array.isArray(value)) return [];
  const out: AppBlock[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const appId = String((raw as any).appId ?? "");
    const address = httpsAddress((raw as any).address);
    const name = String((raw as any).name ?? "").trim().slice(0, 40);
    if (!APP_ID.test(appId) || !address || !name || out.some((b) => b.appId === appId)) continue;
    const height = Math.round(Number((raw as any).height));
    out.push({
      appId, address, name, appName: String((raw as any).appName ?? "").trim().slice(0, 60) || name,
      height: Number.isFinite(height) ? Math.min(APP_BLOCK_HEIGHT.max, Math.max(APP_BLOCK_HEIGHT.min, height)) : APP_BLOCK_HEIGHT.fallback,
    });
  }
  return out;
}

/** The frame's address: the app's page with the shop and, on a product page, the product. */
export function appBlockSrc(block: AppBlock, shopId: string, productSlug?: string | null): string {
  const url = new URL(block.address);
  url.searchParams.set("shop", shopId);
  if (productSlug) url.searchParams.set("product", productSlug);
  return url.href;
}

// The open page's blocks, shared like the custom pages (sitePages.ts): useSiteData hands each fresh settings here.
let current: AppBlock[] = [];
let currentRaw: unknown = undefined;
const listeners = new Set<() => void>();

export function shareAppBlocks(value: unknown) {
  if (value === currentRaw) return;
  currentRaw = value;
  current = cleanAppBlocks(value);
  listeners.forEach((fn) => fn());
}

const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
const read = () => current;

export function useAppBlocks(): AppBlock[] {
  return useSyncExternalStore(subscribe, read, read);
}
