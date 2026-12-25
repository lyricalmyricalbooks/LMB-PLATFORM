// "Put on link page" beside a product or a social post: it becomes the big card at the top of the page behind the link in
// the shop's bio, and what was there moves just below it (shared/linkPage.ts `putOnTop`). Offered only while the page is on.
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { featureOn } from "../../shared/featureSwitches";
import { cleanLinkPage, putOnTop } from "../../shared/linkPage";
import { productHref } from "../lib/productHref";
import { adminApi } from "./api";
import { SETTINGS_SAVED } from "./settingsDirty";

export function useLinkPageOn(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    void Promise.resolve(adminApi.getSettings()).then((s: any) => { if (live) setOn(s?.linkPage?.on === true && featureOn(s, "linkpage")); }, () => { /* not offered */ });
    return () => { live = false; };
  }, []);
  return on;
}

export async function putOnLinkPage(product: { slug: string; title: string }): Promise<void> {
  try {
    // Read again now, so a change made in another tab isn't lost.
    const page = cleanLinkPage(((await adminApi.getSettings()) as any)?.linkPage), next = putOnTop(page, productHref(product.slug));
    if (!page.on) { toast.error("Your link page is off. Turn it on at Marketing, Links."); return; }
    if (!next) { toast.error("Your link page is full. Take something off it first."); return; }
    await adminApi.saveLinkPage(next);
    window.dispatchEvent(new Event(SETTINGS_SAVED));
    toast.success(`${product.title} is now first on your link page`);
  } catch { toast.error("Your link page couldn't be changed. Check your connection, then try again."); }
}
