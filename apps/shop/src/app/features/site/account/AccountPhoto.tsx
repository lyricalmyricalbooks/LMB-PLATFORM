import { placeholderImage } from "../constants";
import { framingStyle } from "../photoFraming";
import { photoSrcSet, smallPhotoUrl } from "../photoSources";
import { PhotoToneDefs } from "../PhotoToneDefs";

/** One product photo in the shape the shop's own cards use: today's photo, else the one saved on the order. */
export function AccountPhoto({ design, book, fallback, sizes }: { design: any; book?: any; fallback?: string; sizes: string }) {
  const photo = book?.photos?.[0];
  return (
    <span className="fm-acct-photo">
      <img loading="lazy" decoding="async" alt="" src={(photo && smallPhotoUrl(photo, 900)) || fallback || placeholderImage(design, book)} {...photoSrcSet(photo, sizes)} style={framingStyle(photo)} />
      <PhotoToneDefs photo={photo} />
    </span>
  );
}
