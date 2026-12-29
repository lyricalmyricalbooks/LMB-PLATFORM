import { sellerPlace } from "../../features/site/sellerLine";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { sampleShopBooks } from "../../../designFirst/beforeShop";
import { shopNameFromSettings } from "../../../shared/shopIdentity";
import { wordsFor } from "../../../shared/shopSells";
import { withOwnBanner, withStarterWords } from "../sells";
import { menuFromShop } from "../studio/shopMenu";
import { starterSampleBooks, starterSampleCollections } from "../studio/presetContent";
import { applyStarter, starterForShop, type LeadSide, type StarterKind } from "../studio/starterDesign";
import { starterPhotos } from "../studio/starterPhotos";
import { sampleShipping, starterBookingSamples, starterSamplePages, starterShelves } from "../studio/starterWalkthrough";
import { buildPreviewState } from "../studio/studioWorkflow";
import { getSectionMeta } from "../ThemeEditorExtensions";
import { starterTheme, thumbUrl } from "../websiteChoice";
import { WebsiteFrame, type PreviewDevice } from "../WebsiteFrame";
import type { OpenerShop } from "./openerShop";

export type LiveShopView = {
  shop: OpenerShop;
  starter: string | null;
  style: string | null;
  path: string;
  /** What the shop is shown as; its own kind when left out. */
  kind?: StarterKind;
  lead?: LeadSide;
  sells?: string | null;
  /** The owner's products to show; the starter's samples when left out. */
  books?: any[];
  /** The owner's services to show; the starter's samples when left out. */
  services?: any[];
  /** The design to draw as it is (Make it yours), with the starter's samples standing in for products. */
  design?: any;
  /** Draws the phone's or the computer's layout whatever the room; defaults cleanly to desktop on desktop viewports. */
  device?: PreviewDevice;
  /** Something on the page to open the picture at, such as its first product; its top when left out. */
  lookAt?: string;
  /** Optional browser bar overrides and frame behaviour. */
  address?: string;
  status?: string;
  locked?: boolean;
  showDeviceSwitch?: boolean;
  allowExpand?: boolean;
  onExpand?: () => void;
  compact?: boolean;
  containScroll?: boolean;
  placeholder?: ReactNode;
  overlay?: ReactNode;
  className?: string;
};

/**
 * What the shop's own pages are handed to draw this design with the owner's name (pure). With no products of the owner's
 * it is the starter's finished sample shop; with them it is what Use this would make.
 */
export function liveShopState({ shop, starter, style, kind = shop.kind, lead = shop.lead, sells = shop.sells, books, services, design: asIs }: Omit<LiveShopView, "path" | "device">) {
  const theme = starter ? starterTheme(starter, style) : null;
  const settings = shop.settings || {};
  const name = shop.name || shopNameFromSettings(settings);
  const info = { ...(settings.info || {}), name };
  const sellsProducts = kind !== "services", bookingsLive = kind !== "products";
  const w = wordsFor(sells);
  const shaped = theme ? starterForShop(theme, kind, lead) : null;
  const own = !!books;
  const samples = theme && sellsProducts ? starterSampleBooks(theme) : [];
  const shown = !sellsProducts ? [] : books ?? (samples.length ? samples : sampleShopBooks("other"));
  let design: any = asIs ? asIs : shaped ? applyStarter(settings.design || {}, shaped, getSectionMeta, w, starterPhotos(sells), own ? { place: sellerPlace(settings) } : { sample: true }) : settings.design || {};
  if (shaped && !asIs) design = withStarterWords(design, sells);
  if (shaped && own && !asIs) design = menuFromShop(withOwnBanner(design, shaped, sells), shown);
  design = { ...design, copy: { ...(design.copy || {}), siteName: name }, showUnderConstruction: false, ...(own ? {} : { categories: starterShelves(shown) }) };
  const bookings = !bookingsLive ? { starterServices: [], starterTeam: [] } : theme ? starterBookingSamples(theme) : {};
  const pages = shaped ? starterSamplePages(shaped) : [];
  return {
    ...buildPreviewState({ ...settings, info, sellsProducts, bookingsLive, ...(own ? {} : { collections: starterSampleCollections(shown) }) }, design, pages, shown),
    ...bookings,
    ...(services ? { starterServices: services, starterTeam: [] } : {}),
    shippingProfiles: own ? [] : sampleShipping(shown, [design, pages]),
  };
}

/** The shop itself, inside the unified scrollable and clickable Colophon browser window. */
export function LiveShop({
  path,
  device,
  lookAt,
  address,
  status,
  locked,
  showDeviceSwitch,
  allowExpand,
  onExpand,
  compact,
  containScroll,
  placeholder,
  overlay,
  className,
  ...view
}: LiveShopView) {
  const key = JSON.stringify([view.starter, view.style, view.kind, view.lead, view.sells, view.books, view.services, view.design, view.shop.name]);
  const [settled, setSettled] = useState(key);
  // Typing settles first, so the shop isn't redrawn on every letter.
  useEffect(() => { const t = setTimeout(() => setSettled(key), 250); return () => clearTimeout(t); }, [key]);
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const state = useMemo(() => liveShopState(view), [settled, view.shop.settings]);
  const poster = view.starter && path === "/" ? thumbUrl(view.starter, view.style) : undefined;

  return (
    <WebsiteFrame
      title={`${view.shop.name}, as shoppers will see it`}
      state={state}
      path={path}
      lookAt={lookAt}
      device={device}
      address={address || view.shop.address || view.shop.name}
      status={status}
      locked={locked}
      showDeviceSwitch={showDeviceSwitch}
      allowExpand={allowExpand}
      onExpand={onExpand}
      compact={compact}
      containScroll={containScroll}
      poster={poster}
      placeholder={placeholder}
      overlay={overlay}
      className={className}
    />
  );
}
