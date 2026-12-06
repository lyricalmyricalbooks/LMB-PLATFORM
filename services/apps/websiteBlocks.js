// App blocks on a press's website (plan "Studio to Shopify/Squarespace level", phase 4.5, 2 December 2026). An app may
// offer one block: a page of its own (reviews, a size finder) that the press places in Studio like any section. The
// shop's website reads which blocks it may show from `settings/website.appBlocks`, which only this file writes, after
// every install, removal and approval of an app with a block. A removed app's block disappears from the website at once
// (the section stays in the design and shows nothing), so nothing a press stopped trusting keeps running on their pages.
//
//   createWebsiteBlocks({ installs, apps, shopData, log })
//
// Clients passed in:
//   installs  listByShop(shopId); listByApp(appId)
//   apps      get(appId)
//   shopData  get(shopId, path); set(shopId, path, data, { merge: true })
import { blockOf } from "./makers.js";

const SETTINGS = "settings/website";

/** The blocks of a shop's active installs, by app name: [{ appId, appName, name, address, height }]. */
export async function blocksFor(installs, apps, shopId) {
  const active = (await installs.listByShop(shopId)).filter((install) => install.status === "active");
  const rows = [];
  for (const install of active) {
    const app = await apps.get(install.appId);
    const details = (install.testing ? app?.draft : app?.listing?.details) ?? null;
    const block = blockOf(details);
    if (block) rows.push({ appId: install.appId, appName: String(details.name ?? install.appName ?? ""), ...block });
  }
  return rows.sort((a, b) => a.appName.localeCompare(b.appName) || a.appId.localeCompare(b.appId));
}

export function createWebsiteBlocks({ installs, apps, shopData, log = () => {} }) {
  async function refresh(shopId) {
    try {
      const blocks = await blocksFor(installs, apps, shopId);
      const current = (await shopData.get(shopId, SETTINGS))?.appBlocks ?? [];
      if (JSON.stringify(current) === JSON.stringify(blocks)) return { changed: false, blocks };
      await shopData.set(shopId, SETTINGS, { appBlocks: blocks }, { merge: true });
      return { changed: true, blocks };
    } catch (failure) {
      log(`App blocks for ${shopId} weren't updated: ${failure?.message ?? failure}`);
      return { changed: false, failed: true };
    }
  }

  return {
    refresh,
    /** Every shop with the app installed (after its listing changed). */
    async refreshApp(appId) {
      const shops = [...new Set((await installs.listByApp(appId)).filter((i) => i.status === "active").map((i) => i.shopId))];
      for (const shopId of shops) await refresh(shopId);
      return { shops: shops.length };
    },
  };
}
