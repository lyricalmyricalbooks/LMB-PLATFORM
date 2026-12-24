// The bag on its own page (/cart), between the shop's header and footer: Studio › Bag › Where the bag opens › "Its own page"
// (24 December 2026). The bag itself is CartDrawer, so its lines, totals and switches are the same ones.
import { CartDrawer } from "../../components/CartDrawer";
import { useSEO } from "../../lib/seo";
import { StoreChrome } from "./StoreChrome";
import { StorefrontThemeStyle } from "./StorefrontThemeStyle";
import { getCopy } from "./storeCopy";
import { useSiteData } from "./useSiteData";

export default function BagPage() {
  const { settings } = useSiteData();
  useSEO({ title: getCopy(settings?.design, "cartTitle"), noindex: true });
  return (
    <StoreChrome surface="bagPage">
      <main data-fm-store className="flex-1" style={{ color: "var(--text-color)", background: "var(--bg-color)" }}>
        <StorefrontThemeStyle design={settings?.design} />
        <CartDrawer page />
      </main>
    </StoreChrome>
  );
}
