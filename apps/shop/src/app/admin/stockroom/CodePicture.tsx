// A QR code as a picture, drawn in the browser.
import { useEffect, useState } from "react";
import { qrPicture } from "./qrCodesStore";

export function CodePicture({ url, size }: { url: string; size: number }) {
  const [src, setSrc] = useState("");
  useEffect(() => { let alive = true; qrPicture(url).then((s) => { if (alive) setSrc(s); }).catch(() => { if (alive) setSrc(""); }); return () => { alive = false; }; }, [url]);
  return src ? <img src={src} alt="" width={size} height={size} className="rp-qr-picture" /> : <span className="rp-qr-picture" style={{ width: size, height: size }} aria-hidden />;
}
