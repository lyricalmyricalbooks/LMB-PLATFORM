// The photo beside or above a built-in page's words (pageLook.ts). CSS: styles/page-parts.css › .fm-beside, .fm-page-top.
import type { ReactNode } from "react";
import { useLocation } from "react-router";
import { ResponsiveImage } from "../../components/ResponsiveImage";
import { pagePhoto, showsTopPhoto } from "./pageLook";

/** Wraps the words of a short page. The wrapper is always there, so choosing a photo never restarts a half-filled form. */
export function PageBeside({ design, children }: { design: any; children: ReactNode }) {
  const photo = pagePhoto(design), beside = photo && (photo.place === "left" || photo.place === "right") ? photo : null;
  return <div className={beside ? "fm-beside" : "contents"} data-side={beside?.place} data-inset={beside && design?.pagePhotoInside === true ? "" : undefined}>
    <div data-page-words className={beside ? "fm-beside-words" : "contents"}>{children}</div>
    {beside && <div className="fm-beside-photo" data-studio-target="style:colors" data-studio-label="Photo on this page"><ResponsiveImage src={beside.url} media={beside.media} alt={beside.alt} sizes="(min-width: 900px) 50vw, 100vw" style={{ objectPosition: beside.position }} decoding="async" /></div>}
  </div>;
}

export function PageTopPhoto({ design, ownPage = false }: { design: any; /** A page the owner wrote, /page/<slug>. */ ownPage?: boolean }) {
  const { pathname, search } = useLocation(), photo = pagePhoto(design);
  // "/book/massage" is one service; "/book" is the list.
  if (photo?.place !== "top" || (!ownPage && pathname.split("/").filter(Boolean).length > 1) || !showsTopPhoto(search)) return null;
  return <div className="fm-page-top" data-studio-target="style:colors" data-studio-label="Photo on this page"><ResponsiveImage src={photo.url} media={photo.media} alt={photo.alt} style={{ objectPosition: photo.position }} loading="eager" decoding="async" fetchPriority="high" /></div>;
}
