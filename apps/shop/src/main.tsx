
  import { createRoot } from "react-dom/client";
  import App from "./app/App.tsx";
  import "./styles/index.css";
  import { rememberPreviewSnapshot, startPreviewTab } from "./app/features/site/previewTab";
  import { captureSharedDiscount } from "./app/features/site/sharedDiscount";
  import { installTranslateSafeDom } from "./app/lib/translateSafeDom";
  import { arrivedPrerendered, keepPrerenderedPage } from "./app/lib/prerenderedPage";
  import { preloadSiteData } from "./app/features/site/useSiteData";
  import { takeOwnerDeviceLink } from "./app/lib/ownerDevice";
  import { listenShopSignals } from "./app/lib/shopSignals";
  import { watchPageSpeed } from "./app/lib/pageSpeed";
  import { installErrorReporting } from "./app/lib/errorReport";
  import { installStaleBuildReload } from "./app/lib/staleBuild";
  import { registerStoreSw } from "./app/lib/pwaRegister";
  import { firstPageCode } from "./app/lib/firstPageCode";
  import { startLanguage } from "./app/features/site/siteLanguage";

  // A shopper's browser that hits an error tells the shop (Settings › General › Tools & records › Shop errors).
  installErrorReporting();
  // After an update, a page opened before it reloads once for the new code instead of failing (lib/staleBuild.ts).
  installStaleBuildReload();

  // Shoppers may translate the page with Google Translate: keep React from crashing on the translated text.
  installTranslateSafeDom();

  // Studio preview: keep the newest unsaved snapshot for pages that mount later (no-op for shoppers).
  rememberPreviewSnapshot();
  // Studio › "Preview in new tab": receive the unsaved draft (no-op for shoppers).
  startPreviewTab();
  // Settings › General › Your own visits: `?owner-device=on` leaves this browser out of the shop's numbers.
  takeOwnerDeviceLink();
  // Per-book bag and wishlist counts, and real page speed, for Overview › Dig deeper (lib/commerce.ts decides what counts).
  listenShopSignals();
  watchPageSpeed();
  // Admin › Discounts › Copy share link: remember ?discount=CODE for checkout and tidy the address.
  captureSharedDiscount();
  void registerStoreSw();

  // Landing on a server-rendered page: keep showing it while the app loads, and start reading the shop data now.
  keepPrerenderedPage(document.getElementById("root"));
  if (arrivedPrerendered()) preloadSiteData()?.catch(() => {});

  // A shop in more than one language: go to the one this shopper chose, or bring its words, before anything is drawn.
  void Promise.all([startLanguage(), firstPageCode()]).then(([staying]) => { if (staying) createRoot(document.getElementById("root")!).render(<App />); });
  
