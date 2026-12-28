import { PageBeside } from "./PagePhoto";
import { pagePhoto } from "./pageLook";
import { ResponsiveImage } from "../../components/ResponsiveImage";
import { useSEO } from "../../lib/seo";
import { regionProps } from "./storefrontRegions";
import { Link } from "react-router";
import { getCopy } from "./storeCopy";
import { useSiteData } from "./useSiteData";
import { StorefrontThemeStyle } from "./StorefrontThemeStyle";
import { GlobalSections, TemplateSections } from "../../components/sectionRender";
import { resolveSurfaceDesign } from "./surfaceDesign";
import { StoreChrome } from "./StoreChrome";
import { useMissingRedirect } from "./useMissingRedirect";
import { useEffect } from "react";
import { drawingIn, ShopDrawing } from "./shopDrawing";
import { ga4PageNotFound } from "../../lib/ga4";
import { useUnderHeader } from "./headerOffset";
import { useWideScreen } from "./useWideScreen";
import { NotFoundPicks } from "./extras/not-found-picks/NotFoundPicks";

export function NotFoundContent({ design, books = [] }: { design: any; books?: any[] }) {
  design = resolveSurfaceDesign(design, "/studio-missing-page");
  const behind = pagePhoto(design)?.place === "behind" ? pagePhoto(design) : null;
  // A see-through header lies over the photo, as it does on the home page; on phones the photo comes after the words.
  const wide = useWideScreen();
  const under = useUnderHeader(!!behind && design?.transparentHeader === true && wide);
  // The message, back link and picks sit centred in their own padded column; the page's sections and the every-page
  // sections below run the full width (inside the centred column they grew past a phone screen).
  return <main {...regionProps("notFoundPanel")} data-fm-store className="fm-page min-h-screen flex flex-col" style={{ color: "var(--text-color)", background: "var(--bg-color)", ...(under ? { marginTop: under } : {}) }}>
    <StorefrontThemeStyle design={design} />
    <PageBeside design={design}>{design?.notFoundDesign === "large" || behind ? (
      <div className="fm-lost" data-photo={behind ? "" : undefined}>
        {behind && <div className="fm-lost-photo" data-studio-target="style:colors" data-studio-label="Photo on this page"><ResponsiveImage src={behind.url} media={behind.media} alt={behind.alt} sizes="100vw" style={{ objectPosition: behind.position }} decoding="async" /></div>}
        {!behind && drawingIn(design, "notFoundDrawing") && <ShopDrawing design={design} eager className="fm-lost-drawing" />}
        {design?.showNotFoundMessage !== false && <><h1 {...regionProps("notFoundHeading")} className="fm-half-title">{getCopy(design, "notFoundTitle")}</h1>
          <p>{getCopy(design, "notFoundBody")}</p></>}
        {design?.showNotFoundBack !== false && <Link to="/collections/all" className="fm-page-btn">{getCopy(design, "notFoundShop")}</Link>}
        <NotFoundPicks design={design} books={books} />
      </div>
    ) : <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-16">
      {design?.showNotFoundMessage !== false && <><p {...regionProps("notFoundCode")} className="text-7xl font-bold opacity-60">{getCopy(design, "notFoundCode")}</p><h1 {...regionProps("notFoundHeading")}>{getCopy(design, "notFoundTitle")}</h1></>}
      {design?.showNotFoundBack !== false && <Link to="/" className="min-h-11 px-6 py-3 underline">{getCopy(design, "notFoundBack")}</Link>}
      <NotFoundPicks design={design} books={books} />
    </div>}</PageBeside>
    <div className="w-full min-w-0">
      <TemplateSections design={design} templateId="page404" books={books} />
      <GlobalSections design={design} books={books} />
    </div>
  </main>;
}
export default function NotFoundPage() {
  const { settings, books } = useSiteData();
  useSEO({ title: getCopy(settings?.design, "notFoundTitle"), noindex: true });
  useMissingRedirect(true);
  // An address no route knows: missing whatever the shop data says, so it counts at once.
  useEffect(() => { ga4PageNotFound(); }, []);
  return <StoreChrome surface="page404"><NotFoundContent design={settings?.design} books={books} /></StoreChrome>;
}
