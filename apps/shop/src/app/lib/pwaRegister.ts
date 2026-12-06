export function shouldRegisterStoreSw(input: {
  hostname: string;
  search?: string;
  inIframe?: boolean;
  hasServiceWorker?: boolean;
}): boolean {
  if (!input.hasServiceWorker) return false;
  if (input.inIframe) return false;
  const host = String(input.hostname || "").toLowerCase();
  if (!host || host === "localhost" || host === "127.0.0.1" || host.endsWith(".local")) return false;
  const search = String(input.search || "");
  if (search.includes("preview=true") || search.includes("designPreview=")) return false;
  return true;
}

export async function registerStoreSw(): Promise<boolean> {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  const eligible = shouldRegisterStoreSw({
    hostname: window.location.hostname,
    search: window.location.search,
    inIframe: window.self !== window.top,
    hasServiceWorker: "serviceWorker" in navigator,
  });
  if (!eligible) return false;
  try {
    await navigator.serviceWorker.register("/store-sw.js", { scope: "/" });
    return true;
  } catch {
    return false;
  }
}
