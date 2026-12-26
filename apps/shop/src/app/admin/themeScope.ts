import { isSurfaceKey } from "../features/site/designModel";

/**
 * The shop's own switches, never part of a look: whether the shop is private, the way into the admin from the private
 * page, and the cookie notice. No theme or fallback look changes one the shop has saved. Until 23 December 2026 the Riso
 * Noir look did, so a private shop showed as open to everyone.
 */
export const SHOP_SWITCHES = ["showUnderConstruction", "showUnderConstructionAdmin", "showCookieBanner"];

/**
 * Apply visual theme keys to the whole site (presets, Riso Noir default): the keys are set on the
 * root and any page overrides of those keys are cleared, so every page shows them. Page-local
 * content such as section stacks is untouched. `surfaceIds` is kept for callers.
 */
export function applyThemeKeysToSurfaces(
  design: Record<string, any>,
  keys: Record<string, any>,
  _surfaceIds?: string[],
) {
  const next: Record<string, any> = { ...design, ...keys };
  for (const key of SHOP_SWITCHES) if (typeof design?.[key] === "boolean") next[key] = design[key];
  for (const id of Object.keys(next)) {
    if (!isSurfaceKey(id) || !next[id] || typeof next[id] !== "object") continue;
    const surface = { ...next[id] };
    for (const key of Object.keys(keys)) delete surface[key];
    next[id] = surface;
  }
  return next;
}
