import { useEffect, useState } from "react";
import { lite } from "../../../lib/lite";
import { shopBreakState, shopPauseOf, type ShopBreak, type ShopPause } from "./shopBreak";

const isPreviewUrl = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("preview") === "true";

/**
 * Whether the shop is on its plan's fixed break page (shopBreak.ts): read once per page load from the public
 * platform/status document. Null while reading, when open, or when it can't be read (the server still refuses orders on
 * a paused plan). Studio's own preview never shows it.
 */
export function useShopBreak(): { state: ShopBreak; pause: ShopPause | null } | null {
  const [found, setFound] = useState<{ state: ShopBreak; pause: ShopPause | null } | null>(null);
  useEffect(() => {
    if (isPreviewUrl()) return;
    let alive = true;
    lite()
      .then(async ({ doc, getDoc, liteDb }) => {
        const snap = await getDoc(doc(liteDb, "platform", "status"));
        const status = snap.exists() ? snap.data() : null, state = shopBreakState(status);
        if (alive) setFound(state ? { state, pause: shopPauseOf(status) } : null);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  return found;
}
