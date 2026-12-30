// The live camera way of "See it on your wall". Only loaded on a phone that can (liveCamera.ts), when the shopper opens
// "My own wall": it makes the picture as a small 3D file here, and Google's open-source viewer hands it to the phone.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { facePart, FACE_PIXELS, pictureModel } from "./model";
import type { Crop, Frame } from "./wall";

type Art = { crop: Crop; w: number; h: number; frame: Frame };

/** The marked part of the photo as a JPEG. Read with the shop's permission to copy pixels, so a photo kept elsewhere may refuse. */
async function faceOf(src: string, art: Art): Promise<Uint8Array> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = src;
  await img.decode();
  const part = facePart(art.crop, { w: img.naturalWidth, h: img.naturalHeight }, art.w, art.h);
  const by = Math.min(1, FACE_PIXELS / Math.max(part.w, part.h)), canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(part.w * by));
  canvas.height = Math.max(1, Math.round(part.h * by));
  canvas.getContext("2d")!.drawImage(img, part.x, part.y, part.w, part.h, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/jpeg", 0.88));
  return new Uint8Array(await blob.arrayBuffer());
}

export default function LiveCamera({ src, art, onFail, children }: { src: string; art: Art; onFail: () => void; children: (ready: boolean, open: () => void) => ReactNode }) {
  const [url, setUrl] = useState(""), [ready, setReady] = useState(false), view = useRef<any>(null);
  const fail = useRef(onFail);
  fail.current = onFail;
  const { w, h, frame } = art, { x, y, w: cw, h: ch } = art.crop;
  useEffect(() => {
    let gone = false, made = "";
    setReady(false);
    void (async () => {
      try {
        const [jpeg] = await Promise.all([faceOf(src, { crop: { x, y, w: cw, h: ch }, w, h, frame }), import("@google/model-viewer")]);
        if (gone) return;
        made = URL.createObjectURL(new Blob([pictureModel({ w, h, frame, jpeg }) as BlobPart], { type: "model/gltf-binary" }));
        setUrl(made);
      } catch { if (!gone) fail.current(); }
    })();
    return () => { gone = true; if (made) URL.revokeObjectURL(made); };
  }, [src, x, y, cw, ch, w, h, frame]);
  useEffect(() => {
    const el = view.current;
    if (!el || !url) return;
    const loaded = () => { if (el.canActivateAR) setReady(true); else fail.current(); };
    const lost = () => fail.current(), status = (e: any) => { if (e.detail?.status === "failed") fail.current(); };
    el.addEventListener("load", loaded);
    el.addEventListener("error", lost);
    el.addEventListener("ar-status", status);
    return () => { el.removeEventListener("load", loaded); el.removeEventListener("error", lost); el.removeEventListener("ar-status", status); };
  }, [url]);
  const Viewer = "model-viewer" as any;
  return <>
    {url && <Viewer key={url} ref={view} src={url} ar ar-modes="webxr quick-look" ar-placement="wall" ar-scale="fixed" loading="eager" class="wv-live" aria-hidden="true" />}
    {children(ready, () => { Promise.resolve(view.current?.activateAR?.()).catch(() => fail.current()); })}
  </>;
}
