// The website picked while a shop is set up goes live straight away (new path to creating a shop, 23 December 2026): the
// shop is still private, so nobody sees it but the owner, and opening the shop then shows the website they chose and not
// the plain starting design. A change of the draft is published with it in one write.
import { adminApi } from "../api";
import { openWorkspace, publishDesign, ThemeConflictError } from "../themeStore";
import { normalizeDesign } from "../studio/studioModel";

/** Publishes Studio's draft, after `change`, once more when another tab saved in between. Never opens the shop. `whileClosed`: only while it is closed (ShopOpenError). */
export async function publishWebsite(settings: any, change: (design: any) => any = (d) => d, whileClosed = false): Promise<any> {
  for (let attempt = 0; ; attempt++) {
    const ws = await openWorkspace(settings);
    const wall = settings?.design?.showUnderConstruction;
    const design = { ...normalizeDesign(change(ws.draft || {}), adminApi.getDefaultSettings().design), ...(wall === undefined ? {} : { showUnderConstruction: wall }) };
    try {
      await publishDesign(ws, design, ws.rev, whileClosed);
      return design;
    } catch (error) {
      if (!(error instanceof ThemeConflictError) || attempt >= 1) throw error;
    }
  }
}

/** Before opening: a website chosen earlier that only reached Studio's draft goes live first. Nothing to do otherwise. */
export async function publishChosenWebsite(settings: any): Promise<void> {
  if (settings?.design?.themeBase?.id) return;
  const ws = await openWorkspace(settings);
  if (ws.draft?.themeBase?.id) await publishWebsite(settings);
}
