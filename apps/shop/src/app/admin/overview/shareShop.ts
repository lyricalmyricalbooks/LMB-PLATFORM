import { useEffect, useRef, useState } from "react";
import { posterHtml, printPage, publicLink } from "./sharePoster";

/** Copying, sharing and printing the shop's link, with what to say about it. */
export function useShareShop(address: string, name: string) {
  const url = publicLink(address);
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);
  const copy = async (words = url) => {
    try { await navigator.clipboard.writeText(words); setSaid("Copied"); return true; }
    catch { setSaid("Copy it from the address"); return false; }
  };
  const share = async () => {
    try { await navigator.share({ title: name, url }); }
    catch (e) { if ((e as Error)?.name !== "AbortError") await copy(); }
  };
  const poster = async () => {
    setBusy(true);
    try { printPage(await posterHtml(url, name, "Scan to visit")); }
    catch { setSaid("The poster couldn't be made"); }
    finally { setBusy(false); }
  };
  return { url, shown: url.replace(/^https?:\/\//, "").replace(/\/$/, ""), said, busy, copy, share, poster, canShare: typeof navigator !== "undefined" && !!navigator.share };
}

/** A heading a screen reader hears when its page opens, once. */
export function useFocusOnce() {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  return ref;
}
